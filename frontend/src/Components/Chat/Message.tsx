import React from 'react';
import { User as UserIcon } from 'lucide-react';
import './Message.css';
import { API_BASE_URL } from '../../api';

interface MessageProps {
  user: string;
  text: string;
  currentUser: string;
  profilePic?: string;
  isFirstInGroup: boolean;
  isLastInGroup: boolean;
  showSenderName?: boolean;
}

const Message = ({ user, text, currentUser, profilePic, isFirstInGroup, isLastInGroup, showSenderName }: MessageProps) => {
  const isMine = user === currentUser;

  return (
    <div className={`msg-row ${isMine ? 'mine' : 'theirs'} ${isFirstInGroup ? 'group-start' : 'grouped'}`}>
      {!isMine && (
        <div className="msg-avatar">
          {isLastInGroup && (
            profilePic ? (
              <img src={`${API_BASE_URL}/uploads/${profilePic}`} alt={user} />
            ) : (
              <UserIcon size={14} color="white" />
            )
          )}
        </div>
      )}
      <div className="msg-body">
        {showSenderName && !isMine && (
          <span className="msg-sender">{user}</span>
        )}
        <div className={`msg ${isMine ? 'user-message' : 'other-message'}`}>
          {text}
        </div>
      </div>
    </div>
  );
};

export default Message;
