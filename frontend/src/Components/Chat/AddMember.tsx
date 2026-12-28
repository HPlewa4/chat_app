import React, { useEffect, useState } from 'react';
import { useTranslation } from "react-i18next";
import { X } from 'lucide-react';
import '../Sessions/NewGroup.css';
import API from "../../api";
import UserComponent from '../Sessions/User';
import { User, SearchUser } from '../../types/user';
import { ActiveChat, applyGroupResponse } from '../../types/session';
import { toast } from "../Toast/toast";

interface AddMemberProps {
  currentUser: User;
  chat: ActiveChat;
  onClose: () => void;
  onAdded: (chat: ActiveChat) => void;
}

const DEBOUNCE_MS = 300;

const AddMember: React.FC<AddMemberProps> = ({ currentUser, chat, onClose, onAdded }) => {
  const { t } = useTranslation();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchUser[]>([]);
  const [adding, setAdding] = useState<string | null>(null);

  useEffect(() => {
    if (!query.trim()) {
      setResults([]);
      return;
    }

    const timeoutId = setTimeout(async () => {
      try {
        const res = await API.get<SearchUser[]>("/users/search", {
          params: { q: query, current_email: currentUser.email },
        });
        setResults(res.data);
      } catch (err) {
        console.error(err);
      }
    }, DEBOUNCE_MS);

    return () => clearTimeout(timeoutId);
  }, [query, currentUser.email]);

  const handleAdd = async (user: SearchUser) => {
    if (adding) return;
    setAdding(user.username);

    try {
      const res = await API.post(`/chat/group/${chat.id}/members`, {
        added_by: currentUser.username,
        username: user.username,
      });

      onAdded(applyGroupResponse(chat, res.data));
    } catch (err: any) {
      console.error(err);
      toast.error(err.response?.data?.detail || t("group.addFailed"));
    } finally {
      setAdding(null);
    }
  };

  const visibleResults = results.filter(r => !chat.participants.includes(r.username));

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-card" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <h3>{t("group.addMemberTitle", { name: chat.title })}</h3>
          <button className="modal-close" onClick={onClose} title={t("group.cancel")}>
            <X size={16} />
          </button>
        </div>

        <input
          type="text"
          value={query}
          onChange={e => setQuery(e.target.value)}
          placeholder={t("group.searchPlaceholder")}
          autoFocus
        />

        <div className="modal-results scrollable-element">
          {visibleResults.map(u => (
            <UserComponent
              key={u.username}
              name={u.username}
              profilePic={u.profile_pic}
              last_message={adding === u.username ? t("group.adding") : undefined}
              searching={true}
              onClick={() => handleAdd(u)}
            />
          ))}
        </div>

        <p className="modal-hint">
          {t("group.memberCount", { count: chat.participants.length })}: {chat.participants.join(", ")}
        </p>
      </div>
    </div>
  );
};

export default AddMember;
