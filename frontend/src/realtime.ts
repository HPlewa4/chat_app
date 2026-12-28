import { API_BASE_URL, TOKEN_KEY } from "./api";

export type RealtimeEvent =
  | { type: "message"; session_id: string }
  | { type: "sessions" }
  | { type: "theme"; session_id: string }
  | { type: "connected" };

type Listener = (event: RealtimeEvent) => void;

const PING_MS = 25_000;
const MAX_RETRY_MS = 30_000;
const AUTH_FAILED = 4401;

const listeners = new Set<Listener>();
let socket: WebSocket | null = null;
let wanted = false;
let retryDelay = 1000;
let retryTimer: ReturnType<typeof setTimeout> | undefined;

export function onRealtime(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function emit(event: RealtimeEvent) {
  listeners.forEach((l) => l(event));
}

export function connectRealtime() {
  wanted = true;
  if (socket) return;

  const token = localStorage.getItem(TOKEN_KEY);
  if (!token) return;

  const url = `${API_BASE_URL.replace(/^http/, "ws")}/ws?token=${encodeURIComponent(token)}`;
  const ws = new WebSocket(url);
  socket = ws;
  let pingTimer: ReturnType<typeof setInterval> | undefined;

  ws.onopen = () => {
    retryDelay = 1000;
    pingTimer = setInterval(() => {
      if (ws.readyState === WebSocket.OPEN) ws.send("ping");
    }, PING_MS);
    emit({ type: "connected" });
  };

  ws.onmessage = (msg) => {
    try {
      emit(JSON.parse(msg.data));
    } catch {}
  };

  ws.onclose = (e) => {
    clearInterval(pingTimer);
    if (socket !== ws) return;
    socket = null;
    if (!wanted || e.code === AUTH_FAILED) return;

    retryTimer = setTimeout(connectRealtime, retryDelay);
    retryDelay = Math.min(retryDelay * 2, MAX_RETRY_MS);
  };
}

export function disconnectRealtime() {
  wanted = false;
  clearTimeout(retryTimer);
  const ws = socket;
  socket = null;
  ws?.close();
}
