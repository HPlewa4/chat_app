import React from 'react'
import './User.css'
import './UserBar.css'
import { UserIcon, Users as UsersIcon } from 'lucide-react';
import { API_BASE_URL } from '../../api';

interface UserProps {
  name: string;
  profilePic?: string;
  last_message?: string;
  searching?: boolean;
  active?: boolean;
  isGroup?: boolean;
  onClick?: () => void;
}

const User = ({ name, last_message, searching, active, isGroup, onClick, profilePic }: UserProps) => {
  return (
    <div className={`search-result ${active ? 'active' : ''}`} onClick={onClick}>
      <div className="main-bar">
        <div className="user-section">
          <div className="user-icon-container">
              {profilePic ? (
                <img
                  src={`${API_BASE_URL}/uploads/${profilePic}`}
                  alt={name}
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
              {name}
            </span>
            {last_message && (
              <div className="last-message">
                {last_message}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

export default User
