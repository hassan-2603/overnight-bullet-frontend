import { useEffect, useRef, useState } from 'react';

export interface WsStatus {
  connected: boolean;
  lastEventType: string | null;
  serverTimeIst: string | null;
}

/**
 * Derives the WebSocket URL automatically:
 * 1. Explicit `VITE_WS_URL` if set
 * 2. Derived `wss://<api-origin>/ws` (or `ws://`) from `VITE_API_BASE_URL` if set
 * 3. Same-origin `ws(s)://<window.location.host>/ws`
 */
export function resolveWebSocketUrl(): string {
  const explicit = import.meta.env.VITE_WS_URL as string | undefined;
  if (explicit && explicit.trim()) return explicit.trim();

  const apiBase = (import.meta.env.VITE_API_BASE_URL || import.meta.env.VITE_API_BASE) as
    | string
    | undefined;
  if (apiBase && /^https?:\/\//i.test(apiBase)) {
    const parsed = new URL(apiBase);
    const wsProto = parsed.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${wsProto}//${parsed.host}/ws`;
  }

  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${window.location.host}/ws`;
}

export function useWebSocket(
  onEvent?: (type: string, payload: unknown) => void,
  onResync?: () => void
): WsStatus {
  const [status, setStatus] = useState<WsStatus>({
    connected: false,
    lastEventType: null,
    serverTimeIst: null,
  });

  const onEventRef = useRef(onEvent);
  const onResyncRef = useRef(onResync);
  onEventRef.current = onEvent;
  onResyncRef.current = onResync;

  useEffect(() => {
    let ws: WebSocket | null = null;
    let reconnectTimer: number | null = null;
    let fallbackPollTimer: number | null = null;
    let backoffMs = 1000;
    let unmounted = false;

    const startFallbackPoll = () => {
      if (fallbackPollTimer || !onResyncRef.current) return;
      fallbackPollTimer = window.setInterval(() => {
        onResyncRef.current?.();
      }, 5000);
    };

    const stopFallbackPoll = () => {
      if (fallbackPollTimer) {
        clearInterval(fallbackPollTimer);
        fallbackPollTimer = null;
      }
    };

    const connect = () => {
      if (unmounted) return;
      const url = resolveWebSocketUrl();
      try {
        ws = new WebSocket(url);
        ws.onopen = () => {
          backoffMs = 1000;
          stopFallbackPoll();
          if (!unmounted) {
            setStatus((s) => ({ ...s, connected: true }));
            onResyncRef.current?.();
          }
        };
        ws.onmessage = (evt) => {
          try {
            const msg = JSON.parse(evt.data);
            if (!unmounted) {
              setStatus((s) => ({
                ...s,
                connected: true,
                lastEventType: msg.type,
                serverTimeIst: msg.payload?.timeIst
                  ? `${msg.payload.dateIst} ${msg.payload.timeIst} IST`
                  : s.serverTimeIst,
              }));
            }
            onEventRef.current?.(msg.type, msg.payload);
          } catch {
            // ignore malformed frame
          }
        };
        ws.onclose = () => {
          if (!unmounted) {
            setStatus((s) => ({ ...s, connected: false }));
            startFallbackPoll();
            const delay = backoffMs;
            backoffMs = Math.min(30_000, backoffMs * 2);
            reconnectTimer = window.setTimeout(connect, delay);
          }
        };
      } catch {
        startFallbackPoll();
        reconnectTimer = window.setTimeout(connect, 4000);
      }
    };

    const handleVisibilityOrOnline = () => {
      if (document.visibilityState === 'visible' && navigator.onLine) {
        onResyncRef.current?.();
        if (!ws || ws.readyState === WebSocket.CLOSED) {
          connect();
        }
      }
    };

    window.addEventListener('online', handleVisibilityOrOnline);
    document.addEventListener('visibilitychange', handleVisibilityOrOnline);

    connect();
    return () => {
      unmounted = true;
      window.removeEventListener('online', handleVisibilityOrOnline);
      document.removeEventListener('visibilitychange', handleVisibilityOrOnline);
      stopFallbackPoll();
      if (reconnectTimer) clearTimeout(reconnectTimer);
      ws?.close();
    };
  }, []);

  return status;
}
