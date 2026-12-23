import React, { useEffect, useState } from 'react';
import { useTranslation } from "react-i18next";
import { X } from 'lucide-react';
import './NewGroup.css';
import API from "../../api";
import UserComponent from './User';
import { User, SearchUser } from '../../types/user';
import { ChatSession } from '../../types/session';
import { toast } from "../Toast/toast";

interface NewGroupProps {
  currentUser: User;
  onClose: () => void;
  onCreated: (session: ChatSession) => void;
}

const MIN_OTHER_MEMBERS = 2;
const DEBOUNCE_MS = 300;

const NewGroup: React.FC<NewGroupProps> = ({ currentUser, onClose, onCreated }) => {
  const { t } = useTranslation();
  const [name, setName] = useState("");
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchUser[]>([]);
  const [selected, setSelected] = useState<SearchUser[]>([]);
  const [creating, setCreating] = useState(false);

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

  const addMember = (user: SearchUser) => {
    if (!selected.some(u => u.username === user.username)) {
      setSelected(prev => [...prev, user]);
    }
    setQuery("");
    setResults([]);
  };

  const removeMember = (username: string) => {
    setSelected(prev => prev.filter(u => u.username !== username));
  };

  const canCreate = name.trim().length > 0 && selected.length >= MIN_OTHER_MEMBERS && !creating;

  const handleCreate = async () => {
    if (!canCreate) return;
    setCreating(true);

    try {
      const res = await API.post("/chat/group", {
        creator: currentUser.username,
        name: name.trim(),
        members: selected.map(u => u.username),
      });

      onCreated({
        id: res.data.id,
        username: res.data.name,
        last_message: t("allChats.noMessages"),
        updated_at: res.data.updated_at,
        is_group: true,
        participants: res.data.participants,
        participant_pics: res.data.participant_pics || {},
        admin: res.data.admin,
      });
    } catch (err: any) {
      console.error(err);
      toast.error(err.response?.data?.detail || t("group.createFailed"));
    } finally {
      setCreating(false);
    }
  };

  const visibleResults = results.filter(
    r => !selected.some(s => s.username === r.username)
  );

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-card" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <h3>{t("group.title")}</h3>
          <button className="modal-close" onClick={onClose} title={t("group.cancel")}>
            <X size={16} />
          </button>
        </div>

        <input
          type="text"
          value={name}
          onChange={e => setName(e.target.value)}
          placeholder={t("group.namePlaceholder")}
          autoFocus
        />

        {selected.length > 0 && (
          <div className="member-chips">
            {selected.map(u => (
              <span key={u.username} className="member-chip">
                {u.username}
                <button onClick={() => removeMember(u.username)} title={t("group.remove")}>
                  <X size={12} />
                </button>
              </span>
            ))}
          </div>
        )}

        <input
          type="text"
          value={query}
          onChange={e => setQuery(e.target.value)}
          placeholder={t("group.searchPlaceholder")}
        />

        <div className="modal-results scrollable-element">
          {visibleResults.map(u => (
            <UserComponent
              key={u.username}
              name={u.username}
              profilePic={u.profile_pic}
              searching={true}
              onClick={() => addMember(u)}
            />
          ))}
        </div>

        {selected.length < MIN_OTHER_MEMBERS && (
          <p className="modal-hint">{t("group.pickAtLeast", { count: MIN_OTHER_MEMBERS })}</p>
        )}

        <button className="modal-create" onClick={handleCreate} disabled={!canCreate}>
          {creating ? t("group.creating") : t("group.create")}
        </button>
      </div>
    </div>
  );
};

export default NewGroup;
