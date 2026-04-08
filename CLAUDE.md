# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

SignalDeck is a webhook debugger and forwarding proxy. It receives inbound webhooks on unique public URLs, stores them in MongoDB, streams events live to a dashboard via Socket.IO, and auto-forwards to configured backend environments with retry logic.

## Commands

```bash
# Start MongoDB (required before running the app)
docker compose up -d

# Install all dependencies (npm workspaces)
npm install

# Run frontend + backend concurrently
npm run dev

# Run only backend (port 4000)
npm run dev --workspace backend

# Run only frontend (port 3000)
npm run dev --workspace frontend

# Lint (frontend only, via Next.js)
npm run lint

# Build
npm run build
```

There are no test scripts configured yet.

## Architecture

**Monorepo** using npm workspaces with two packages: `backend/` (Express + MongoDB) and `frontend/` (Next.js App Router).

### Backend (Node.js/Express, plain JS with CommonJS)

- **Webhook ingress**: `POST /webhook/:publicId` receives raw bodies via `express.raw()` — this route is mounted *before* JSON/urlencoded body parsers in [app.js](backend/src/app.js) so raw body is preserved for signature verification workflows.
- **Forwarding pipeline**: After storing the event, `forwardStoredEvent()` in [forwarder.js](backend/src/services/forwarder.js) runs async via `setImmediate()`. It retries with exponential backoff based on per-endpoint `retryPolicy`. The raw body is stored as base64 (`rawBodyBase64`) and reconstructed for forwarding.
- **Simulation modes**: Endpoints can simulate `delay`, `error`, or `timeout` at the proxy layer via [simulation.js](backend/src/services/simulation.js). This runs *after* the event is stored and forwarding is kicked off, affecting only the response to the webhook sender.
- **Realtime**: Socket.IO broadcasts `event.received` and `event.updated` through a singleton in [socket-broadcaster.js](backend/src/services/socket-broadcaster.js). The io instance is set during bootstrap in [server.js](backend/src/server.js).
- **Models**: `Endpoint` (webhook URL config, forwarding targets per environment, simulation/retry settings) and `WebhookEvent` (captured webhook with headers, parsed + raw body, forward attempts array).

### Frontend (Next.js, TypeScript, Tailwind CSS)

- Single-page dashboard in [dashboard-shell.tsx](frontend/components/dashboard/dashboard-shell.tsx).
- API client in [lib/api.ts](frontend/lib/api.ts) talks to backend REST endpoints.
- Types in [lib/types.ts](frontend/lib/types.ts) mirror backend models.
- UI primitives in `components/ui/` follow shadcn patterns.

### Key Data Flow

1. Provider sends POST to `/webhook/:publicId`
2. [webhook-controller.js](backend/src/controllers/webhook-controller.js) finds endpoint, parses body, creates `WebhookEvent`, emits `event.received` via Socket.IO
3. `forwardStoredEvent` fires async — forwards to the endpoint's active environment URL, retries on failure, emits `event.updated` on each attempt
4. Simulation (if configured) may delay/error/timeout the *response* to the sender independently

## Environment

Backend env vars in `backend/.env` (see `backend/.env.example`):
- `MONGODB_URI`, `PORT`, `CLIENT_ORIGIN`, `PUBLIC_WEBHOOK_BASE_URL`
- `DEFAULT_FORWARD_TIMEOUT_MS`, `DEFAULT_RETRY_ATTEMPTS`, `DEFAULT_RETRY_BASE_DELAY_MS`

Frontend env vars in `frontend/.env.local` (see `frontend/.env.example`):
- `NEXT_PUBLIC_API_BASE_URL`, `NEXT_PUBLIC_SOCKET_URL`
