import React, { useState, useEffect, useRef } from 'react'
import { useTranslation } from "react-i18next";
import './AllChats.css';
import UserBar from './Sessions/UserBar';
import Search from './Sessions/Search';
import API from "../api";
import UserComponent from './Sessions/User';
import NewGroup from './Sessions/NewGroup';
import { Plus } from 'lucide-react';
import { User, SearchUser} from '../types/user';
import { ActiveChat, ChatSession, toActiveChat } from '../types/session';


interface AllChatsProps {
  currentUser: User | null;
  setCurrentUser: (user: any) => void;
  setActiveChat: (chat: ActiveChat | null) => void;
  refreshTrigger: number;
  activeSessionId: string | null;
}

const AllChats: React.FC<AllChatsProps> = ({ 
  currentUser, 
  setCurrentUser, 
  setActiveChat,
  refreshTrigger,
  activeSessionId
}) => {
  const [users, setUsers] = useState<SearchUser[]>([]);
  const [activeSessions, setActiveSessions] = useState<ChatSession[]>([]);
  const [showNewGroup, setShowNewGroup] = useState(false);
  const [searchKey, setSearchKey] = useState(0);
  const activeSessionIdRef = useRef(activeSessionId);
  activeSessionIdRef.current = activeSessionId;
  const { t } = useTranslation();

  const searchSeq = useRef(0);

  const clearSearch = () => {
    searchSeq.current += 1;
    setUsers([]);
    setSearchKey(k => k + 1);
  };

  useEffect(() => {
    clearSearch();
  }, [activeSessionId]);

  const searchUsers = async (query: string) => {
    const seq = ++searchSeq.current;
    if (!query.trim() || !currentUser?.email) {
      setUsers([]);
      return;
    }

    try {
      const res = await API.get<SearchUser[]>("/users/search", {
        params: {
          q: query,
          current_email: currentUser.email,
        },
      });

      if (seq === searchSeq.current) setUsers(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  const handleSelectUser = async (targetUser: SearchUser) => {
    try {
      const res = await API.post("/chat/session", {
        current_user: currentUser?.username,
        target_user: targetUser.username
      });

      const sessionId = res.data.id;

      const session: ChatSession = {
        id: sessionId,
        username: targetUser.username,
        last_message: res.data.last_message || t("allChats.noMessages"),
        updated_at: new Date().toISOString(),
        profile_pic: targetUser.profile_pic,
        is_group: false,
        participants: res.data.participants,
        participant_pics: {
          [targetUser.username]: targetUser.profile_pic,
          ...(currentUser ? { [currentUser.username]: currentUser.profile_pic } : {}),
        },
      };

      setActiveChat(toActiveChat(session));

      const alreadyActive = activeSessions.some(s => s.id === sessionId);
      if (!alreadyActive) {
        setActiveSessions(prev => [session, ...prev]);
      }

      clearSearch();
    } catch (err) {
      console.error("Failed to start session:", err);
    }
  };

  const handleGroupCreated = (session: ChatSession) => {
    setActiveSessions(prev => [session, ...prev]);
    setActiveChat(toActiveChat(session));
    setShowNewGroup(false);
  };

  useEffect(() => {
    if (!currentUser?.username) return;

    const fetchSessions = async () => {
      try {
        const res = await API.get('/chat/sessions', {
          params: { username: currentUser.username }
        });

        const formattedSessions: ChatSession[] = res.data.map((session: any) => {
          const otherUser = session.participants.find((p: string) => p !== currentUser.username);

          return {
            id: session.id,
            username: session.is_group
              ? session.name
              : otherUser || t("allChats.unknownUser"),
            last_message: session.last_message,
            updated_at: session.updated_at || new Date(0).toISOString(),
            profile_pic: session.profile_pic ?? undefined,
            is_group: session.is_group,
            participants: session.participants,
            participant_pics: session.participant_pics || {},
            admin: session.admin ?? undefined,
            is_bot_chat: session.is_bot_chat ?? false,
          };
        });

        formattedSessions.sort((a, b) => {
          return (
            new Date(b.updated_at).getTime() -
            new Date(a.updated_at).getTime()
          );
        });
        
        setActiveSessions(formattedSessions);

        const openId = activeSessionIdRef.current;
        if (openId) {
          const open = formattedSessions.find(s => s.id === openId);
          setActiveChat(open ? toActiveChat(open) : null);
        }

      } catch (err) {
        console.error("Failed to fetch sessions:", err);
      }
    };

    fetchSessions();

  }, [currentUser?.username, refreshTrigger, t, setActiveChat]);

  return (
    <div className="all-chats">
      <Search key={searchKey} onSearch={searchUsers} />
      <div className="scrollable-element search-results-list">
        {users.map((user) => (
          <UserComponent 
            key={`search-${user.username}`} 
            name={user.username} 
            profilePic={user.profile_pic}
            searching={true}
            onClick={() => handleSelectUser(user)}
          />
        ))}
      </div>
      <div className={`active-chats-list ${users.length > 0 ? 'has-search-results' : ''}`}>
        <div className="active-chats-header">
          <h3 className="active-chats-title">{t("allChats.recentChats")}</h3>
          <button className="new-group-button" onClick={() => setShowNewGroup(true)}>
            <Plus size={14} />
            {t("group.newGroup")}
          </button>
        </div>
        <div className="scrollable-element active-sessions">
          {activeSessions.map((session) => (
            <UserComponent
              key={`session-${session.id}`}
              name={session.username} 
              last_message={session.last_message}
              searching={false}
              active={session.id === activeSessionId}
              isGroup={session.is_group}
              profilePic={session.profile_pic}
              onClick={() => setActiveChat(toActiveChat(session))}
            />
          ))}
        </div>  
      </div>
      <UserBar currentUser={currentUser} setCurrentUser={setCurrentUser} />
      {showNewGroup && currentUser && (
        <NewGroup
          currentUser={currentUser}
          onClose={() => setShowNewGroup(false)}
          onCreated={handleGroupCreated}
        />
      )}
    </div>
  )
}

export default AllChats;
