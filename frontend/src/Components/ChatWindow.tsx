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
import { ImagePlus } from 'lucide-react';


interface ChatWindowProps {
  currentUser: User | null;
  setCurrentUser: (user: User | null) => void;
  activeChat: ActiveChat | null;
  onChatUpdated: (chat: ActiveChat) => void;
  onLeftChat: () => void;
  messages: MessageType[];
  botReply: string | null;
  onSendMessage: (text: string) => Promise<void>;
  onSendFile: (file: File, text: string) => Promise<void>;
}

const ChatWindow: React.FC<ChatWindowProps> = ({ 
  currentUser, 
  setCurrentUser, 
  activeChat,
  onChatUpdated,
  onLeftChat,
  messages, 
  botReply,
  onSendMessage,
  onSendFile,
}) => {
  const activeSessionId = activeChat?.id ?? null;

  const [showSettings, setShowSettings] = useState(false);
  const [showAddMember, setShowAddMember] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const messagesContainerRef = useRef<HTMLDivElement | null>(null);
  const isScrolledUp = useRef(false);
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [dragging, setDragging] = useState(false);
  const dragDepth = useRef(0);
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
  }, [messages, botReply]);

  useEffect(() => {
    isScrolledUp.current = false;
    setPendingFile(null);
  }, [activeSessionId]);

  const allowFiles = !activeChat?.isBotChat;
  const hasFiles = (e: React.DragEvent) => allowFiles && e.dataTransfer.types.includes('Files');

  const handleDragEnter = (e: React.DragEvent) => {
    if (!hasFiles(e)) return;
    e.preventDefault();
    dragDepth.current += 1;
    setDragging(true);
  };

  const handleDragOver = (e: React.DragEvent) => {
    if (!hasFiles(e)) return;
    e.preventDefault();
  };

  const handleDragLeave = (e: React.DragEvent) => {
    if (!hasFiles(e)) return;
    dragDepth.current -= 1;
    if (dragDepth.current <= 0) {
      dragDepth.current = 0;
      setDragging(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    if (!hasFiles(e)) return;
    e.preventDefault();
    dragDepth.current = 0;
    setDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) setPendingFile(file);
  };

  if (!activeChat || !activeSessionId) {
    return (
      <div className="chat-window no-session" style={{ padding: '20px', textAlign: 'center' }}>
        <h3>{t("chatWindow.selectConversation")}</h3>
      </div>
    );
  }

  return (
    <div className="chat-window">
      <div
        className="chat-main-content"
        onDragEnter={handleDragEnter}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
      >
        {dragging && (
          <div className="drop-overlay">
            <ImagePlus size={40} />
            <span>{t("attachment.dropHere")}</span>
          </div>
        )}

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
              attachment={m.attachment}
              onImageLoad={() => {
                if (!isScrolledUp.current) scrollToBottom();
              }}
              currentUser={currentUser?.username || ''}
              profilePic={activeChat.participantPics[m.user]}
              isFirstInGroup={i === 0 || messages[i - 1].user !== m.user}
              isLastInGroup={i === messages.length - 1 || messages[i + 1].user !== m.user}
              showSenderName={activeChat.isGroup && (i === 0 || messages[i - 1].user !== m.user)}
            />
          ))}
          {botReply !== null && (() => {
            const botName = activeChat.participants.find(p => p !== currentUser?.username) || '';
            const last = messages[messages.length - 1];
            return (
              <Message
                user={botName}
                text={botReply || '…'}
                currentUser={currentUser?.username || ''}
                profilePic={activeChat.participantPics[botName]}
                isFirstInGroup={!last || last.user !== botName}
                isLastInGroup
              />
            );
          })()}
          <div ref={messagesEndRef} />
        </div>

        <ChatInput
          onSend={async (text) => {
            isScrolledUp.current = false; 
            await onSendMessage(text);
            scrollToBottom();
          }}
          onSendFile={async (file, text) => {
            isScrolledUp.current = false;
            await onSendFile(file, text);
            scrollToBottom();
          }}
          file={pendingFile}
          setFile={setPendingFile}
          allowFiles={allowFiles}
        />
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
