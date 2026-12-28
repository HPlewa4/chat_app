import React, { useEffect, useState, useCallback, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import AllChats from './Components/AllChats';
import ChatWindow from './Components/ChatWindow';
import Login from './Components/Login';
import API, { API_BASE_URL, TOKEN_KEY } from './api';
import { toast } from './Components/Toast/toast';
import { connectRealtime, disconnectRealtime, onRealtime } from './realtime';
import './App.css';
import {User} from "./types/user"
import { MessageType } from "./types/message";
import { ActiveChat } from "./types/session";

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
  const [botReply, setBotReply] = useState<{ sessionId: string; text: string } | null>(null);
  const botReplyAbort = useRef<AbortController | null>(null);
  const botReplyRef = useRef(botReply);
  botReplyRef.current = botReply;
  const activeSessionIdRef = useRef(activeSessionId);
  activeSessionIdRef.current = activeSessionId;
  const { t } = useTranslation();


  const loadMessages = useCallback(async (sessionId: string) => {
    try {
      const res = await API.get<MessageType[]>('/chat/messages', {
        params: { session_id: sessionId }
      });
      if (activeSessionIdRef.current === sessionId) setMessages(res.data);
    } catch (err) {
      console.error("Failed to fetch messages", err);
    }
  }, []);

  const fetchMessages = useCallback(async () => {
    if (activeSessionId) await loadMessages(activeSessionId);
  }, [activeSessionId, loadMessages]);

  const streamBotReply = async (sessionId: string) => {
    botReplyAbort.current?.abort();
    const controller = new AbortController();
    botReplyAbort.current = controller;
    setBotReply({ sessionId, text: "" });

    try {
      const res = await fetch(`${API_BASE_URL}/chat/session/${sessionId}/bot-reply`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${localStorage.getItem(TOKEN_KEY)}` },
        signal: controller.signal,
      });
      if (!res.ok || !res.body) throw new Error(`Bot reply failed (${res.status})`);

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const chunk = decoder.decode(value, { stream: true });
        setBotReply(prev => (prev && prev.sessionId === sessionId ? { ...prev, text: prev.text + chunk } : prev));
      }
    } catch (err) {
      if (controller.signal.aborted) return;
      console.error(err);
      toast.error(t("bot.replyFailed"));
    }

    if (botReplyAbort.current !== controller) return;
    botReplyAbort.current = null;
    await loadMessages(sessionId);
    setBotReply(null);
    setRefreshTrigger(prev => prev + 1);
  };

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
      if (activeChat?.isBotChat) streamBotReply(activeSessionId);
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
  }, [activeSessionId, fetchMessages]);

  const username = currentUser?.username;
  useEffect(() => {
    if (!username) return;

    const unsubscribe = onRealtime((event) => {
      const openId = activeSessionIdRef.current;

      if (event.type === "message") {
        setRefreshTrigger(prev => prev + 1); 
        const streamingHere = botReplyRef.current?.sessionId === event.session_id;
        if (event.session_id === openId && !streamingHere) loadMessages(event.session_id);
      } else if (event.type === "sessions") {
        setRefreshTrigger(prev => prev + 1);
      } else if (event.type === "connected") {
        setRefreshTrigger(prev => prev + 1);
        if (openId) loadMessages(openId);
      }
    });
    connectRealtime();

    return () => {
      unsubscribe();
      disconnectRealtime();
    };
  }, [username, loadMessages]);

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
                    botReply={botReply && botReply.sessionId === activeSessionId ? botReply.text : null}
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
