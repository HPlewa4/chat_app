import React, { useEffect, useState } from 'react';
import { useTranslation } from "react-i18next";
import { Upload, Users as UsersIcon, User as UserIcon, UserPlus, X, LogOut } from 'lucide-react';
import API, { API_BASE_URL } from "../../api";
import { User } from "../../types/user";
import { ActiveChat, applyGroupResponse } from "../../types/session";
import { toast } from "../Toast/toast";
import ConfirmDialog from "../ConfirmDialog";

interface GroupSettingsProps {
  chat: ActiveChat;
  currentUser: User;
  onChatUpdated: (chat: ActiveChat) => void;
  onLeftChat: () => void;
  onAddMember: () => void;
}

const GroupSettings: React.FC<GroupSettingsProps> = ({ chat, currentUser, onChatUpdated, onLeftChat, onAddMember }) => {
  const { t } = useTranslation();
  const [name, setName] = useState(chat.title);
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<{ message: string; confirmLabel: string; action: () => void } | null>(null);

  const isAdmin = chat.admin === currentUser.username;

  useEffect(() => {
    setName(chat.title);
  }, [chat.id, chat.title]);

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    try {
      await action();
    } catch (err: any) {
      console.error(err);
      toast.error(err.response?.data?.detail || t("group.actionFailed"));
    } finally {
      setBusy(false);
    }
  };

  const saveName = () => run(async () => {
    const res = await API.patch(`/chat/group/${chat.id}`, {
      by: currentUser.username,
      name: name.trim(),
    });
    onChatUpdated(applyGroupResponse(chat, res.data));
  });

  const uploadPhoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    run(async () => {
      const formData = new FormData();
      formData.append("file", file);
      const res = await API.post(`/chat/group/${chat.id}/photo`, formData, {
        params: { by: currentUser.username },
        headers: { "Content-Type": "multipart/form-data" },
      });
      onChatUpdated(applyGroupResponse(chat, res.data));
    });
  };

  const kick = (username: string) => setPending({
    message: t("group.kickConfirm", { name: username }),
    confirmLabel: t("group.kick"),
    action: () => run(async () => {
      const res = await API.delete(`/chat/group/${chat.id}/members/${encodeURIComponent(username)}`);
      onChatUpdated(applyGroupResponse(chat, res.data));
      toast.success(t("group.kickSuccess", { name: username }));
    }),
  });

  const leave = () => setPending({
    message: t("group.leaveConfirm", { name: chat.title }),
    confirmLabel: t("group.leave"),
    action: () => run(async () => {
      await API.delete(`/chat/group/${chat.id}/members/${encodeURIComponent(currentUser.username)}`);
      onLeftChat();
      toast.success(t("group.leftSuccess", { name: chat.title }));
    }),
  });

  const nameChanged = name.trim().length > 0 && name.trim() !== chat.title;

  return (
    <div className="group-settings">
      <div className="group-photo-row">
        <div className="group-photo">
          {chat.profilePic ? (
            <img src={`${API_BASE_URL}/uploads/${chat.profilePic}`} alt={chat.title} />
          ) : (
            <UsersIcon size={28} color="white" />
          )}
        </div>
        {isAdmin && (
          <>
            <label htmlFor="group-photo-input" className="upload-button" title={t("group.changePhoto")}>
              <Upload size={16} />
            </label>
            <input
              id="group-photo-input"
              type="file"
              accept="image/*"
              hidden
              onChange={uploadPhoto}
              disabled={busy}
            />
          </>
        )}
      </div>

      {isAdmin && (
        <div className="group-name-row">
          <input
            type="text"
            value={name}
            onChange={e => setName(e.target.value)}
            onKeyDown={e => { if (e.key === "Enter" && nameChanged) saveName(); }}
            placeholder={t("group.namePlaceholder")}
          />
          <button onClick={saveName} disabled={!nameChanged || busy}>
            {t("group.saveName")}
          </button>
        </div>
      )}

      <h4 className="settings-heading">
        {t("group.members")} · {chat.participants.length}
      </h4>
      <div className="member-list">
        <button className="member-row add-member-row" onClick={onAddMember} disabled={busy}>
          <div className="member-avatar add-member-icon">
            <UserPlus size={14} />
          </div>
          <span className="member-name">{t("group.addMember")}</span>
        </button>
        {chat.participants.map(member => {
          const pic = chat.participantPics[member];
          const isMe = member === currentUser.username;

          return (
            <div key={member} className="member-row">
              <div className="member-avatar">
                {pic ? (
                  <img src={`${API_BASE_URL}/uploads/${pic}`} alt={member} />
                ) : (
                  <UserIcon size={14} color="white" />
                )}
              </div>
              <span className="member-name">
                {member}{isMe && ` ${t("group.you")}`}
              </span>
              {member === chat.admin && (
                <span className="admin-badge">{t("group.admin")}</span>
              )}
              {isAdmin && !isMe && (
                <button
                  className="kick-button"
                  onClick={() => kick(member)}
                  title={t("group.kick")}
                  disabled={busy}
                >
                  <X size={14} />
                </button>
              )}
            </div>
          );
        })}
      </div>

      <button className="leave-button" onClick={leave} disabled={busy}>
        <LogOut size={14} />
        {t("group.leave")}
      </button>

      {pending && (
        <ConfirmDialog
          message={pending.message}
          confirmLabel={pending.confirmLabel}
          onCancel={() => setPending(null)}
          onConfirm={() => {
            pending.action();
            setPending(null);
          }}
        />
      )}
    </div>
  );
};

export default GroupSettings;
