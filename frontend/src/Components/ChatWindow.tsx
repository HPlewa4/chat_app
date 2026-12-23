import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from "react-i18next";
import './ChatWindow.css';
import Message from './Chat/Message';
import ChatInput from './Chat/ChatInput';
import ConversationBar from './Chat/ConversationBar';
import ChatSettings from './Chat/ChatSettings';
import AddMember from './Chat/AddMember';
import {User} from "../types/user"
import { MessageType } from "../types/message";
import { ActiveChat } from "../types/session";


interface ChatWindowProps {
  currentUser: User | null;
  setCurrentUser: (user: User | null) => void;
  activeChat: ActiveChat | null;
  onChatUpdated: (chat: ActiveChat) => void;
  onLeftChat: () => void;
  messages: MessageType[];
  onSendMessage: (text: string) => Promise<void>;
}

const ChatWindow: React.FC<ChatWindowProps> = ({ 
  currentUser, 
  setCurrentUser, 
  activeChat,
  onChatUpdated,
  onLeftChat,
  messages, 
  onSendMessage,
}) => {
  const activeSessionId = activeChat?.id ?? null;

  const [showSettings, setShowSettings] = useState(false);
  const [showAddMember, setShowAddMember] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const messagesContainerRef = useRef<HTMLDivElement | null>(null);
  const isScrolledUp = useRef(false);
  const { t } = useTranslation();
  
  const toggleSettings = () => {
    setShowSettings(prev => !prev);
  };

  const handleScroll = () => {
    if (!messagesContainerRef.current) return;
    const { scrollTop, scrollHeight, clientHeight } = messagesContainerRef.current;
    
    isScrolledUp.current = scrollHeight - scrollTop - clientHeight > 50;
  };

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    if (!isScrolledUp.current) {
      scrollToBottom();
    }
  }, [messages]);

  useEffect(() => {
    isScrolledUp.current = false;
  }, [activeSessionId]);

  if (!activeChat || !activeSessionId) {
    return (
      <div className="chat-window no-session" style={{ padding: '20px', textAlign: 'center' }}>
        <h3>{t("chatWindow.selectConversation")}</h3>
      </div>
    );
  }

  return (
    <div className="chat-window">
      <div className="chat-main-content">
        <ConversationBar 
          currentUser={currentUser} 
          setCurrentUser={setCurrentUser} 
          title={activeChat.title}
          isGroup={activeChat.isGroup}
          memberCount={activeChat.participants.length}
          onToggleSettings={toggleSettings}
          settingsOpen={showSettings}
          profilePic={activeChat.profilePic}
        />
        
        <div className="messages" ref={messagesContainerRef} onScroll={handleScroll}>
          {messages.map((m, i) => (
            <Message 
              key={m.id || i} 
              user={m.user} 
              text={m.text} 
              currentUser={currentUser?.username || ''}
              profilePic={activeChat.participantPics[m.user]}
              isFirstInGroup={i === 0 || messages[i - 1].user !== m.user}
              isLastInGroup={i === messages.length - 1 || messages[i + 1].user !== m.user}
              showSenderName={activeChat.isGroup && (i === 0 || messages[i - 1].user !== m.user)}
            />
          ))}
          <div ref={messagesEndRef} />
        </div>

        <ChatInput onSend={async (text) => {
          isScrolledUp.current = false; 
          await onSendMessage(text);
          scrollToBottom();
        }} />
      </div>

      {showAddMember && currentUser && activeChat.isGroup && (
        <AddMember
          currentUser={currentUser}
          chat={activeChat}
          onClose={() => setShowAddMember(false)}
          onAdded={(chat) => {
            onChatUpdated(chat);
            setShowAddMember(false);
          }}
        />
      )}

      <div className={`settings-sidebar ${showSettings ? 'open' : ''}`}>
        <ChatSettings
          activeSessionId={activeSessionId}
          activeChat={activeChat}
          currentUser={currentUser}
          onChatUpdated={onChatUpdated}
          onAddMember={() => setShowAddMember(true)}
          onLeftChat={() => {
            setShowSettings(false);
            onLeftChat();
          }}
        />
      </div>
    </div>
  );
};

export default ChatWindow;
