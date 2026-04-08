# SignalDeck

Drop-in webhook monitor for Express.js. Install the package, add a few lines to your server, and get a live dashboard showing every webhook hitting your app — with zero changes to your existing routes.

SignalDeck sits as middleware before your webhook routes, captures every incoming request and its response, stores it in MongoDB, and streams it to a real-time dashboard via WebSocket.

## Install

```bash
npm install signaldeck
```

**Requirements:** Node.js >= 18, MongoDB, Express 4.x or 5.x

## Setup

There are two files to edit: your **server file** (where you start the HTTP server) and your **app file** (where Express middleware is defined).

### Step 1 — Server file

```js
const http = require('http');
const { createSignalDeck } = require('signaldeck');
const app = require('./app');

async function start() {
  // 1. Wrap your app with http.createServer (needed for WebSocket)
  const server = http.createServer(app);

  // 2. Initialize SignalDeck
  const deck = await createSignalDeck({
    server,
    mongoUri: 'mongodb://127.0.0.1:27017/your-db-name',
    basePath: '/signaldeck'
  });

  // 3. Attach to your app (the placeholders in app.js will pick these up)
  app._deckRouter = deck.router;
  app._deckMonitor = deck.monitor();

  // 4. Start the server (use server.listen, NOT app.listen)
  server.listen(3000);
}

start();
```

> **Important:** If you're currently using `app.listen(PORT)`, replace it with `server.listen(PORT)`. Socket.IO requires the raw `http.Server` instance.

### Step 2 — App file

Add two placeholder lines in your Express app. The **monitor** goes **before** your webhook routes, and the **router** goes **before** your 404 handler:

```js
const app = express();

// ... your existing middleware (cors, body-parser, auth, etc.) ...

// ↓ Add this BEFORE your API/webhook routes
app.use((req, res, next) => app._deckMonitor ? app._deckMonitor(req, res, next) : next());

// Your existing routes — completely unchanged
app.use('/api/v1', routes);

// ↓ Add this BEFORE your 404 handler
app.use('/signaldeck', (req, res, next) => app._deckRouter ? app._deckRouter(req, res, next) : next());

// Your existing 404 handler
app.use(notFoundHandler);
app.use(errorHandler);
```

**Why placeholders?** `createSignalDeck()` is async and runs in your server file after the app is already built. The placeholder pattern lets the middleware slot into the right position in Express's stack without restructuring your app.

### Step 3 — Helmet.js (if you use it)

Helmet's default Content Security Policy blocks the dashboard's inline scripts. Relax it only for the dashboard path:

```js
// Replace: app.use(helmet());
// With:
app.use((req, res, next) => {
  if (req.originalUrl.startsWith('/signaldeck')) {
    return helmet({ contentSecurityPolicy: false, crossOriginEmbedderPolicy: false })(req, res, next);
  }
  return helmet()(req, res, next);
});
```

### Step 4 — Open the dashboard

Start your server and visit:

```
http://localhost:3000/signaldeck
```

Every webhook is captured automatically. No route changes needed.

## How It Works

```
Webhook arrives: POST /api/v1/webhooks/stripe
                        │
                   ┌────▼─────┐
                   │  monitor  │  ← hooks into res.finish, calls next() immediately
                   └────┬─────┘
                        │
                   ┌────▼─────┐
                   │ your app │  ← your handler runs, sends response
                   └────┬─────┘
                        │
                   res.finish fires
                        │
                   ┌────▼─────┐
                   │ SignalDeck│  ← reads req.body + res.statusCode, stores event,
                   │  capture  │    broadcasts to dashboard via WebSocket
                   └──────────┘
```

- The monitor middleware **never reads the request stream** — it waits for your body parser and handler to finish
- Your routes run **exactly as before** — same timing, same behavior
- Events are stored **after** the response is sent — zero impact on response time
- Each provider gets its own endpoint entry, auto-created on first webhook

## Provider Detection

SignalDeck auto-detects the webhook provider from four sources, in priority order:

| Priority | Source | Example |
|----------|--------|---------|
| 1 | URL params | `/webhook/:provider` → `req.params.provider` |
| 2 | URL path segments | `/api/v1/webhooks/stripe` → "Stripe" |
| 3 | Request headers | `Stripe-Signature` header → "Stripe" |
| 4 | Body structure | `{ "type": "charge.succeeded" }` → "Stripe" |

**Recognized URL patterns:**

```
/webhook/stripe              → Stripe
/webhooks/booqable           → Booqable
/api/v1/webhooks/shopify     → Shopify
/hooks/github/events         → Github
/callback/payment            → Payment
/notify/billing              → Billing
/ipn/paypal                  → Paypal
```

**50+ providers** recognized by header signatures including Stripe, Shopify, GitHub, Booqable, BoldSign, Slack, Twilio, SendGrid, PayPal, Discord, Linear, Vercel, Jira, HubSpot, Typeform, and more.

## Dashboard Features

- **Live event stream** — new webhooks appear instantly via WebSocket
- **Provider filter tabs** — auto-populated from detected providers, click to filter
- **Status filter** — success / failed / processing
- **Time window filter** — last hour / 24h / 7 days / all time
- **Event detail panel** — full request payload (collapsible JSON tree), headers, response body, status code, timing
- **Webhook replay** — resend any captured webhook with editable target URL, headers, and body
- **Responsive layout** — side panel on desktop, bottom sheet modal on mobile

## API

### `createSignalDeck(options)`

Returns `{ router, capture, monitor }`.

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `server` | `http.Server` | — | Required. Needed for Socket.IO WebSocket |
| `mongoUri` | `string` | `mongodb://127.0.0.1:27017/signaldeck` | MongoDB connection string |
| `basePath` | `string` | `/signaldeck` | Path where dashboard is mounted |
| `publicUrl` | `string` | auto-detected | Public URL for display purposes |
| `maxPayloadSize` | `string` | `10mb` | Max request body size |
| `corsOrigin` | `string` | `*` | Socket.IO CORS origin |

### `deck.monitor(options?)`

Global middleware that auto-captures all webhook traffic. Place before your routes.

```js
// Zero config — monitors /webhook*, /hook*, /callback*, /notify, /ipn
app._deckMonitor = deck.monitor();

// Custom paths
app._deckMonitor = deck.monitor({
  paths: ['/my-custom-webhook-path'],    // additional URL patterns
  ignore: ['/webhook/health'],           // skip these paths
  methods: ['POST', 'PUT', 'PATCH'],     // HTTP methods to capture
  filter: (req) => true                  // custom filter function
});
```

### `deck.capture(nameOrOptions?)`

Per-route middleware for explicit capture. Use instead of `monitor()` when you want targeted control:

```js
// Auto-reads :provider param
app.post('/webhook/:provider', deck.capture(), handler);

// Fixed provider name
app.post('/hooks/stripe', deck.capture('Stripe'), handler);

// Custom param name
app.post('/hooks/:service', deck.capture({ param: 'service' }), handler);
```

### `deck.router`

Express router serving the dashboard UI and REST API.

**REST endpoints** (all under `basePath`):

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/health` | Service health check |
| `GET` | `/api/endpoints` | List detected providers |
| `GET` | `/api/events` | List events (query: `status`, `source`, `endpointId`, `from`, `to`, `limit`) |
| `GET` | `/api/events/:id` | Get single event |
| `POST` | `/api/events/:id/replay` | Replay a webhook |

## Publishing to npm

### Prerequisites

```bash
# npm account
npm login

# MongoDB running locally (for build verification)
docker compose up -d    # or any MongoDB instance
```

### Step 1 — Clone and install

```bash
git clone <repo-url>
cd webhook_handler
npm install
```

### Step 2 — Build the dashboard

The npm package ships a pre-built static dashboard. This step compiles the Next.js frontend into static HTML/CSS/JS and copies it into the package:

```bash
npm run build:package
```

This runs:
1. `next build` with `output: "export"` and `basePath: "/signaldeck"`
2. Copies the static export to `packages/signaldeck/dashboard/`
3. Injects a runtime config script for base path detection

### Step 3 — Verify package contents

```bash
cd packages/signaldeck
npm pack --dry-run
```

Expected output:
```
index.js              — main entry point
src/                  — middleware, models, controllers, utils
dashboard/            — pre-built static dashboard (HTML, CSS, JS, fonts)
README.md             — documentation
package.json          — package metadata
```

### Step 4 — Set package name and version

Edit `packages/signaldeck/package.json`:

```json
{
  "name": "signaldeck",
  "version": "1.0.0",
  "description": "Drop-in webhook monitor for any Express app"
}
```

If the name is taken, use a scoped name:
```json
{
  "name": "@yourorg/signaldeck"
}
```

### Step 5 — Publish

```bash
cd packages/signaldeck

# Public package
npm publish

# Scoped package (must add --access public)
npm publish --access public
```

### Updating the package

```bash
# 1. Make your changes

# 2. If you changed the frontend UI, rebuild the dashboard
cd <repo-root>
npm run build:package

# 3. Bump version
cd packages/signaldeck
npm version patch    # 1.0.0 → 1.0.1  (bug fixes)
npm version minor    # 1.0.1 → 1.1.0  (new features)
npm version major    # 1.1.0 → 2.0.0  (breaking changes)

# 4. Publish
npm publish
```

### Custom mount path

To use a path other than `/signaldeck`:

```bash
# Build dashboard with custom path
SIGNALDECK_BASE_PATH=/admin/webhooks npm run build:package
```

Then in your app:
```js
const deck = await createSignalDeck({
  server,
  mongoUri: '...',
  basePath: '/admin/webhooks'
});
```

## Local development

```bash
# Start MongoDB
docker compose up -d

# Install dependencies
npm install

# Build the dashboard into the package
npm run build:package

# Test the package standalone
node packages/signaldeck/test-local.js

# Open http://localhost:5555/signaldeck
```

## License

MIT
