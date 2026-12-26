import type { LogPayload } from '../shared/log-events';
import { getAccessToken } from './session';

type LogLevel = 'debug' | 'info' | 'warn' | 'error';

export type LogParams = {
  todoId?: string;
  title?: string;
  completed?: boolean;
  userAgent?: string;
  userName?: string;
  sessionId?: string;
  method?: string;
  path?: string;
  status?: number;
  error?: string;
  field?: string;
  reason?: string;
};

export type BrowserLogger = {
  debug: (message: string, params?: LogParams) => void;
  info: (message: string, params?: LogParams) => void;
  warn: (message: string, params?: LogParams) => void;
  error: (message: string, params?: LogParams) => void;
};

// HH:mm:ss.zzz in the browser's local timezone, for the console line only.
// The wire payload keeps the full ISO timestamp.
const formatTime = (iso: string): string => {
  const d = new Date(iso);
  const pad = (n: number, len = 2) => String(n).padStart(len, '0');
  return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}.${pad(d.getMilliseconds(), 3)}`;
};

// Shown as their own columns, or transport noise — kept out of the trailing
// JSON of the console line.
const CONSOLE_EXCLUDED = new Set([
  'level',
  'timestamp',
  'message',
  'sessionId',
  'userAgent',
  'app',
  'module',
]);

const emit = (level: LogLevel) => (message: string, params?: LogParams) => {
  const payload: LogPayload = {
    ...params,
    message,
    level,
    timestamp: new Date().toISOString(),
    app: 'sample-todo',
    module: 'client',
  };

  const rest = Object.fromEntries(
    Object.entries(payload).filter(([key]) => !CONSOLE_EXCLUDED.has(key)),
  );
  // LEVEL  time  message  {remaining attributes}
  // eslint-disable-next-line no-console
  console.log(
    payload.level.toUpperCase(),
    formatTime(payload.timestamp),
    payload.message,
    Object.keys(rest).length ? JSON.stringify(rest) : '',
  );

  // Before login there is no session to attach the log to.
  const token = getAccessToken();
  if (!token) return;

  // To our own server, which adds the user, the session and the API key, then
  // passes the log on to VirtualLog. fetch + keepalive survives page unload like
  // sendBeacon, but can carry the authorization header.
  fetch('/api/logs', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
    keepalive: true,
  }).catch(() => {
    /* logging must never break the app */
  });
};

const log: BrowserLogger = {
  debug: emit('debug'),
  info: emit('info'),
  warn: emit('warn'),
  error: emit('error'),
};

export default log;
