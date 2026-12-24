import React, { useEffect, useState, useCallback } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import AllChats from './Components/AllChats';
import ChatWindow from './Components/ChatWindow';
import Login from './Components/Login';
import API, { TOKEN_KEY } from './api';
import './App.css';
import {User} from "./types/user"
import { MessageType } from "./types/message";
import { ActiveChat } from "./types/session";

const POLL_INTERVAL_MS = 15_000;

function App() {
  const [currentUser, setCurrentUser] = useState<User | null>(() => {
    const savedUser = localStorage.getItem('chat_user');
    if (!savedUser || !localStorage.getItem(TOKEN_KEY)) return null;
    return JSON.parse(savedUser);
  });

  const [activeChat, setActiveChat] = useState<ActiveChat | null>(null);
  const activeSessionId = activeChat?.id ?? null;
  const [messages, setMessages] = useState<MessageType[]>([]);
  const [refreshTrigger, setRefreshTrigger] = useState<number>(0);


  const fetchMessages = useCallback(async () => {
    try {
      const res = await API.get<MessageType[]>('/chat/messages', {
        params: { session_id: activeSessionId }
      });
      setMessages(res.data);
    } catch (err) {
      console.error("Failed to fetch messages", err);
    }
  }, [activeSessionId]);

  const sendMessage = async (text: string) => {
    if (!activeSessionId || !currentUser) return;

    const newMsg = { 
      user: currentUser.username, 
      text,
      session_id: activeSessionId 
    };
    
    setMessages(prev => [...prev, newMsg]);

    try {
      await API.post('/chat/message', newMsg);
      await fetchMessages();

      setRefreshTrigger(prev => prev + 1);
    } catch (err) {
      console.error("Failed to send message", err);
    }
  };

  const sendFile = async (file: File, text: string) => {
    if (!activeSessionId || !currentUser) return;

    const form = new FormData();
    form.append('user', currentUser.username);
    form.append('text', text);
    form.append('file', file);

    await API.post(`/chat/session/${activeSessionId}/attachments`, form);
    await fetchMessages();
    setRefreshTrigger(prev => prev + 1);
  };

  useEffect(() => {
    if (currentUser) {
      localStorage.setItem('chat_user', JSON.stringify(currentUser));
    } else {
      localStorage.removeItem('chat_user');
      localStorage.removeItem(TOKEN_KEY);
    }
  }, [currentUser]);

  useEffect(() => {
    if (!activeSessionId) {
      setMessages([]);
      return;
    }

    fetchMessages();

    const intervalId = setInterval(() => {
      fetchMessages();
    }, POLL_INTERVAL_MS);

    return () => clearInterval(intervalId);
  }, [activeSessionId, fetchMessages]);

  useEffect(() => {
    if (!currentUser) return;

    const sidebarInterval = setInterval(() => {
      setRefreshTrigger(prev => prev + 1);
    }, POLL_INTERVAL_MS);

    return () => clearInterval(sidebarInterval);
  }, [currentUser]);

  return (
    <Router>
      <div className="App">
        <Routes>
          <Route 
            path="/" 
            element={
              currentUser ? (
                <div style={{ display: 'flex' }} className="App">
                  <AllChats 
                    currentUser={currentUser} 
                    setCurrentUser={setCurrentUser} 
                    setActiveChat={setActiveChat}
                    refreshTrigger={refreshTrigger}
                    activeSessionId={activeSessionId}
                  />
                  <ChatWindow
                    currentUser={currentUser}
                    setCurrentUser={setCurrentUser}
                    activeChat={activeChat}
                    onChatUpdated={(chat) => {
                      setActiveChat(chat);
                      setRefreshTrigger(prev => prev + 1);
                    }}
                    onLeftChat={() => {
                      setActiveChat(null);
                      setRefreshTrigger(prev => prev + 1);
                    }}
                    messages={messages}
                    onSendMessage={sendMessage}
                    onSendFile={sendFile}
                  />
                </div>
              ) : (
                <Navigate to="/login" replace />
              )
            } 
          />
          <Route 
            path="/login" 
            element={!currentUser ? <Login setCurrentUser={setCurrentUser} /> : <Navigate to="/" replace />} 
          />
        </Routes>
      </div>
    </Router>
  );
}

export default App;
