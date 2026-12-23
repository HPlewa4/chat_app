import React, { useEffect, useState, useCallback } from "react";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";
import { subscribe, ToastItem } from "./toast";
import "./Toaster.css";

const DURATION_MS = 4000;
const MAX_VISIBLE = 4;

const ICONS = {
  error: AlertCircle,
  success: CheckCircle2,
  info: Info,
};

export default function Toaster() {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  useEffect(() => {
    return subscribe((item) => {
      setToasts((prev) => [...prev, item].slice(-MAX_VISIBLE));
      setTimeout(() => dismiss(item.id), DURATION_MS);
    });
  }, [dismiss]);

  return (
    <div className="toaster" role="region" aria-live="polite">
      {toasts.map((t) => {
        const Icon = ICONS[t.type];
        return (
          <div
            key={t.id}
            className={`toast toast-${t.type}`}
            role={t.type === "error" ? "alert" : "status"}
          >
            <Icon size={18} className="toast-icon" />
            <span className="toast-message">{t.message}</span>
            <button
              className="toast-close"
              onClick={() => dismiss(t.id)}
              aria-label="Close"
            >
              <X size={16} />
            </button>
          </div>
        );
      })}
    </div>
  );
}
