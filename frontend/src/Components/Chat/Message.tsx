import React from 'react';
import { User as UserIcon } from 'lucide-react';
import './Message.css';
import { API_BASE_URL } from '../../api';
import { Attachment } from '../../types/message';
import ImageAttachment from './ImageAttachment';
import FileAttachment from './FileAttachment';

interface MessageProps {
  user: string;
  text: string;
  currentUser: string;
  profilePic?: string;
  isFirstInGroup: boolean;
  isLastInGroup: boolean;
  showSenderName?: boolean;
  attachment?: Attachment | null;
  onImageLoad?: () => void;
}

const Message = ({ user, text, currentUser, profilePic, isFirstInGroup, isLastInGroup, showSenderName, attachment, onImageLoad }: MessageProps) => {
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
        {attachment && (attachment.is_image
          ? <ImageAttachment attachment={attachment} sender={user} onLoad={onImageLoad} />
          : <FileAttachment attachment={attachment} />
        )}
        {text && (
          <div className={`msg ${isMine ? 'user-message' : 'other-message'}`}>
            {text}
          </div>
        )}
      </div>
    </div>
  );
};

export default Message;
