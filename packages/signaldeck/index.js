const mongoose = require("mongoose");
const { Server } = require("socket.io");
const { createRouter } = require("./src/create-router");
const { setSocketServer } = require("./src/services/socket-broadcaster");
const { setForwarderConfig } = require("./src/services/forwarder");
const { setPublicBaseUrl } = require("./src/controllers/endpoints-controller");
const { createCaptureMiddleware } = require("./src/services/capture");
const { createMonitorMiddleware } = require("./src/services/monitor");

/**
 * Create a SignalDeck instance.
 *
 * ── Quick start (zero route changes) ────────────────────────────
 *
 *   const deck = await createSignalDeck({ server, mongoUri: "..." });
 *   app.use("/signaldeck", deck.router);   // dashboard
 *   app.use(deck.monitor());               // captures all webhooks automatically
 *
 * ── Targeted capture ────────────────────────────────────────────
 *
 *   // Dynamic route — auto-reads :provider from URL
 *   app.post("/webhook/:provider", deck.capture(), handler);
 *
 *   // Fixed name
 *   app.post("/hooks/stripe", deck.capture("Stripe"), handler);
 *
 * ── Options ─────────────────────────────────────────────────────
 *
 *   server           – http.Server instance (required for Socket.IO)
 *   mongoUri         – MongoDB connection string
 *   basePath         – dashboard mount path (default: /signaldeck)
 *   publicUrl        – full public base URL for webhook URLs
 *   maxPayloadSize   – body-parser limit (default: 10mb)
 *   forwardTimeoutMs – upstream forward timeout (default: 15000)
 *   retryAttempts    – default max retry attempts (default: 3)
 *   retryBaseDelayMs – default retry base delay (default: 1500)
 *   corsOrigin       – Socket.IO CORS origin (default: *)
 */
async function createSignalDeck(options = {}) {
  const {
    server,
    mongoUri = "mongodb://127.0.0.1:27017/signaldeck",
    basePath = "/signaldeck",
    publicUrl,
    maxPayloadSize = "10mb",
    forwardTimeoutMs = 15000,
    retryAttempts = 3,
    retryBaseDelayMs = 1500,
    corsOrigin = "*"
  } = options;

  // ---- MongoDB -------------------------------------------------------
  if (mongoose.connection.readyState === 0) {
    await mongoose.connect(mongoUri);
    console.log("[SignalDeck] Connected to MongoDB");
  }

  // ---- Forwarder config -----------------------------------------------
  setForwarderConfig({ forwardTimeoutMs, retryAttempts, retryBaseDelayMs });

  // ---- Socket.IO ------------------------------------------------------
  if (server) {
    const io = new Server(server, {
      path: `${basePath}/socket.io`,
      cors: { origin: corsOrigin, credentials: true }
    });

    setSocketServer(io);

    io.on("connection", (socket) => {
      socket.emit("connection.ready", { connectedAt: new Date().toISOString() });
    });
  }

  // ---- Public webhook base URL ----------------------------------------
  const webhookBaseUrl = publicUrl || `http://localhost:${server?.address?.()?.port || 3000}${basePath}`;
  setPublicBaseUrl(webhookBaseUrl);

  // ---- Express router (dashboard + API) --------------------------------
  const router = createRouter({ maxPayloadSize });

  // ---- capture() — targeted per-route middleware -----------------------
  //
  //   deck.capture()                       → reads :provider from URL
  //   deck.capture("Stripe")               → fixed name
  //   deck.capture({ param: "service" })   → reads :service from URL
  //
  function capture(nameOrOptions) {
    return createCaptureMiddleware(nameOrOptions);
  }

  // ---- monitor() — global auto-detect middleware -----------------------
  //
  //   deck.monitor()                                    → zero-config
  //   deck.monitor({ paths: ["/custom-hook"] })         → add custom paths
  //   deck.monitor({ ignore: ["/webhook/health"] })     → skip paths
  //   deck.monitor({ filter: (req) => req.path... })    → custom logic
  //
  function monitor(monitorOptions) {
    return createMonitorMiddleware({
      ...monitorOptions,
      // Auto-ignore the SignalDeck dashboard path itself
      ignore: [
        new RegExp(`^${basePath.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`),
        ...(monitorOptions?.ignore || [])
      ]
    });
  }

  return { router, capture, monitor };
}

module.exports = { createSignalDeck };
