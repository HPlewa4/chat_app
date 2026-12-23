import React from 'react';
import { User as UserIcon, Settings } from 'lucide-react';
import { useTranslation } from "react-i18next";
import './UserBar.css';
import SettingsComponent from './Settings';
import { User } from '../../types/user';
import { API_BASE_URL } from '../../api';


interface UserBarProps {
  currentUser: User | null;
  setCurrentUser: (user: User | null) => void;
}

const UserBar: React.FC<UserBarProps> = ({ currentUser, setCurrentUser }) => {
  const [openSettings, setOpenSettings] = React.useState(false);
  const { t } = useTranslation();


  const handleOpenSettings = (e: React.MouseEvent) => {
    e.preventDefault();
    setOpenSettings(!openSettings);
  };
  return (
    <>
      <div className="main-bar">
        <div className="user-section">
          <div className="user-icon-container">
              {currentUser?.profile_pic ? (
                <img
                  src={`${API_BASE_URL}/uploads/${currentUser.profile_pic}`}
                  alt={currentUser.username}
                  className="profile-picture"
                />
              ) : (
                <UserIcon size={18} color="white" />
              )}
          </div>

          <div className="user-info">
            <span className="username">
              {currentUser ? currentUser.username : t("userBar.guest")}
            </span>
          </div>
        </div>

          {!openSettings && (
            <button
              onClick={handleOpenSettings}
              className="logout-button"
              title={t("settings.settings")}
            >
              <Settings size={16} />
            </button>
          )}

      </div>
      {openSettings && 
        <SettingsComponent setCurrentUser={setCurrentUser} currentUser={currentUser} openSettings={openSettings} setOpenSettings={setOpenSettings} />
      }
    </>
  );
};

export default UserBar;
