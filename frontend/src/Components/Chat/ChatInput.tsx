import React, { useEffect, useMemo, useRef, useState, KeyboardEvent, ClipboardEvent } from 'react';
import { useTranslation } from "react-i18next";
import './ChatInput.css';
import { Loader2, Paperclip, Send, X } from 'lucide-react';
import { formatSize } from './FileAttachment';

export const MAX_FILE_SIZE = 10 * 1024 * 1024;

type ChatInputProps = {
  onSend: (text: string) => void;
  onSendFile: (file: File, text: string) => Promise<void>;
  file: File | null;
  setFile: (file: File | null) => void;
  allowFiles?: boolean;
};

const ChatInput: React.FC<ChatInputProps> = ({ onSend, onSendFile, file, setFile, allowFiles = true }) => {
  const [text, setText] = useState<string>("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const { t } = useTranslation();

  const previewUrl = useMemo(
    () => (file && file.type.startsWith('image/') ? URL.createObjectURL(file) : null),
    [file]
  );
  useEffect(() => () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  useEffect(() => {
    setError(file && file.size > MAX_FILE_SIZE ? t("attachment.tooBig") : null);
  }, [file, t]);

  const handleSend = async () => {
    if (sending) return;

    if (file) {
      if (file.size > MAX_FILE_SIZE) return;
      setSending(true);
      try {
        await onSendFile(file, text.trim());
        setFile(null);
        setText("");
      } catch (err) {
        console.error("Failed to send file", err);
        setError(t("attachment.failed"));
      } finally {
        setSending(false);
      }
      return;
    }

    if (!text.trim()) return;
    onSend(text);
    setText("");
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      handleSend();
    }
  };

  const handlePaste = (e: ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData.files[0];
    if (pasted && allowFiles) {
      e.preventDefault();
      setFile(pasted);
    }
  };

  return (
    <div className="chat-input-wrapper">
      {file && (
        <div className="attachment-preview">
          {previewUrl ? (
            <img src={previewUrl} alt={file.name} />
          ) : (
            <span className="attachment-preview-name">{file.name}</span>
          )}
          <span className="attachment-preview-size">
            {sending ? t("attachment.sending") : formatSize(file.size)}
          </span>
          {error && <span className="attachment-preview-error">{error}</span>}
          <button
            className="attachment-preview-remove"
            onClick={() => setFile(null)}
            title={t("attachment.remove")}
            disabled={sending}
          >
            <X size={16} />
          </button>
        </div>
      )}

      <div className="chat-input">
        {allowFiles && (
          <>
            <input
              ref={fileInputRef}
              type="file"
              hidden
              onChange={(e) => {
                setFile(e.target.files?.[0] ?? null);
                e.target.value = "";
              }}
            />
            <button
              className="attach"
              onClick={() => fileInputRef.current?.click()}
              title={t("attachment.attach")}
              disabled={sending}
            >
              <Paperclip />
            </button>
          </>
        )}

        <input
          type="text"
          className="text-input"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={handleKeyDown}
          onPaste={handlePaste}
          placeholder={file ? t("attachment.captionPlaceholder") : t("chatInput.placeholder")}
        />

        <button
          className={`send ${sending ? 'sending' : ''}`}
          onClick={handleSend}
          disabled={sending || (!!file && file.size > MAX_FILE_SIZE)}
          title={sending ? t("attachment.sending") : undefined}
        >
          {sending ? <Loader2 className="spin" /> : <Send />}
        </button>
      </div>
    </div>
  );
};

export default ChatInput;
