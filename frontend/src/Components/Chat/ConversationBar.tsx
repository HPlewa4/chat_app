import React from 'react';
import { Link } from 'react-router-dom';
import { User as UserIcon, Users as UsersIcon, Ellipsis, X } from 'lucide-react';
import { useTranslation } from "react-i18next";
import './ConversationBar.css';
import {User} from "../../types/user"
import { API_BASE_URL } from '../../api';


interface ConversationBarProps {
  currentUser: User | null;
  setCurrentUser: (user: User | null) => void;
  title: string;
  isGroup: boolean;
  memberCount: number;
  profilePic?: string;
  onToggleSettings?: () => void;
  settingsOpen?: boolean;
}

const ConversationBar: React.FC<ConversationBarProps> = ({
  currentUser,
  title,
  isGroup,
  memberCount,
  onToggleSettings,
  settingsOpen,
  profilePic
}) => {
  const { t } = useTranslation();

  return (
    <div className="main-bar">
      <div className="user-section">
        <div className="user-icon-container">
            {profilePic ? (
              <img
                src={`${API_BASE_URL}/uploads/${profilePic}`}
                alt={title}
                className="profile-picture"
              />
            ) : isGroup ? (
              <UsersIcon size={18} color="white" />
            ) : (
              <UserIcon size={18} color="white" />
            )}
        </div>

        <div className="user-info">
          <span className="username">
            {title}
          </span>
          {isGroup && (
            <span className="last-message">
              {t("group.memberCount", { count: memberCount })}
            </span>
          )}
        </div>
      </div>

      {currentUser ? (
        <button
          onClick={onToggleSettings}
          className="conversation-button"
          title={settingsOpen ? t("settings.close") : t("chatSettings.title")}
        >
          {settingsOpen ? <X size={16} /> : <Ellipsis size={16} />}
        </button>
      ) : (
        <Link to="/login" className="login-link">
          {t("logging.login")}
        </Link> 
      )}
    </div>
  );
};

export default ConversationBar;
