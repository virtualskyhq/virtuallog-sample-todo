# virtuallog-sample-todo

A minimal Todo application that demonstrates **how to send structured logs to [VirtualLog](https://virtuallog.io) and monitor a running application end-to-end** — from browser interactions to server-side request handling.

It is intentionally tiny: one feature (todos), one log shape, two logger implementations (browser + Node). The point is to show the wiring, not the product.

- **Server**: Node.js + Express. Every request and business event emits a structured log.
- **Browser**: React + Vite. Every user action emits a structured log.
- **Shared types**: a single `LogPayload` type in `shared/log-events.ts` keeps the log shape consistent across the wire.

There is no hosted version yet: clone it and run it locally in a couple of minutes, see below.

## What you'll see in VirtualLog

Open the app, click around — every action emits a log tagged with your `userName` and `sessionId`. In your VirtualLog dashboard you can:

- Filter by `sessionId` to see one user's full session in isolation
- Filter by `message` (e.g. `Todo created`, `API error`) to spot patterns
- Chart errors over time and count requests
- Drill from a client click into the matching server request (same `sessionId`)

## Run it locally

Requires Node 20+.

### 1. Clone

```bash
git clone https://github.com/virtualskyhq/virtuallog-sample-todo.git
cd virtuallog-sample-todo
npm install
```

### 2. Connect it to your own VirtualLog (`.env`)

The sample sends its logs to **your own VirtualLog install**. There is no shared server to test against. If you don't have an install yet, follow [Getting started](https://virtuallog.io/getting-started), then create an API key with the `INGESTION` role under **Settings → API Keys**.

```bash
cp .env.example .env
```

Fill in the two values. `<Endpoint>` is the `Endpoint` output of your CloudFormation stack:

```bash
VIRTUALLOG_ENDPOINT=<Endpoint>/logs
VIRTUALLOG_API_KEY=<your_ingestion_key>
```

The app needs the `.env` file to start, but the values can stay empty: the logs are then printed to the console only. `.env` is gitignored. Identity (`userName` / `sessionId`) is **not** here: you enter it on the login screen (step 4).

> **Browser logs stay in the browser console for now.** The browser sends its logs straight to VirtualLog, and a standard install refuses requests from a page on another address (CORS). The server's logs do arrive.

> **Security note**: the browser logger reads the same two values, so both end up in the public JS bundle. Use a key with the `INGESTION` role, which can only write logs. Anyone who opens the app can still copy that key and send logs with it, so in a real app keep the key on your server and send the browser's logs through your own backend.

### 3. Build and run

**Dev mode** — server (3000) + client (5173) with hot reload and API proxy:

```bash
npm run dev
```

**Production-style single-server run**:

```bash
npm run build
npm start       # http://localhost:3000 serves both the React build and the API
```

### 4. Identify yourself

Open the app — a login screen blocks the UI until you set who you are. Two fields:

| Field                  | Notes                                                                                      |
|------------------------|--------------------------------------------------------------------------------------------|
| **User Name**          | Any label that identifies who is using the app.                                            |
| **Browser Session ID** | Paste your `browserSessionId` from VirtualLog to correlate, or click **Generate** for a random 16-char ID. Groups all logs from this browser into one session. |

Both values are kept in memory only, so a page reload asks for them again and every tab can be a different user. The logger reads them on every emit — `userName` + `sessionId` go in the JSON body. The `x-api-key` header and target URL come from the `.env` config (step 2), not the form. Click **Enter app** to start.

### 5. Open VirtualLog and navigate the logs

In your VirtualLog dashboard:

1. Filter by the `sessionId` you generated to see only your session.
2. Add the `userName` field to a column for quick scanning.
3. Use the playground buttons in the app (**Trigger server error**, **Trigger client error**) to populate the dashboard quickly.
4. Click any log to see the full payload, including the fields attached to that event.

## How the logging works

`shared/log-events.ts` defines a single flat `LogPayload`. `message` is a free-form label you pass straight from the call site — nothing to pre-register — and you attach any extra context as additional fields:

```ts
export type LogPayload = {
  level: 'debug' | 'info' | 'warn' | 'error';
  timestamp: string;
  app: string;
  module: 'server' | 'client';
  message: string;
  sessionId?: string;
  userName?: string;
  [key: string]: unknown;
};
```

Both `server/log.ts` and `client/log.ts` take a message and an optional object with extra fields. They fill in the wrapper fields and the identity at send time: the browser reads it from `client/session.ts`, the server from the request context (`server/context.ts`):

```ts
log.info('Todo created', { todoId, title });
log.warn('Validation failed', { field: 'title', reason: 'empty' });
log.error('API error', { method, path, status, error });
```

In the browser console each line prints as `LEVEL  time  message  {…remaining fields}`; over the wire the full `LogPayload` is POSTed to VirtualLog with the `x-api-key` header.

## Project layout

```
shared/log-events.ts       LogPayload: the one shape every log line follows
server/server.ts           Express app: login, request log, static + API
server/routes.ts           Todo CRUD + /api/todos/_demo/error
server/sessions.ts         In-memory sessions: access token -> userName + sessionId
server/context.ts          Request context that carries the identity to the logger
server/db.ts               In-memory store
server/log.ts              Server-side logger (POSTs to VirtualLog endpoint)
client/main.tsx            React entry
client/App.tsx             LoginGate (identity) + Todo UI + Playground
client/api.ts              Fetch wrapper: sends the access token, logs API errors
client/session.ts          Identity kept in memory (userName + sessionId + token)
client/log.ts              Browser logger: config (domain + key) from env at
                           init, identity from session.ts at emit, x-api-key header
```

## Playground

Three buttons in the UI to populate VirtualLog quickly:

- **Trigger server error** — calls `POST /api/todos/_demo/error` which returns 500 and logs `Simulated server error`.
- **Trigger client error** — emits a client-side `Simulated client error` log.
- **Make the next save fail** — the next todo you add is not saved, as if the database had timed out. The app only shows "Could not save"; the cause is in the `Todo not saved` log.

## License

[MIT](LICENSE). It covers this sample only: VirtualLog itself is a separate, closed-source product.
