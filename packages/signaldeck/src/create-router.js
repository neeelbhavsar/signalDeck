const express = require("express");
const fs = require("fs");
const path = require("path");
const { asyncHandler } = require("./utils/async-handler");
const { receiveWebhook } = require("./controllers/webhook-controller");
const { listEndpoints, createEndpoint, updateEndpoint } = require("./controllers/endpoints-controller");
const { listEvents, getEvent, replayEvent } = require("./controllers/events-controller");
const { errorHandler } = require("./middleware/error-handler");

const dashboardDir = path.join(__dirname, "..", "dashboard");

function createRouter(options = {}) {
  const maxPayloadSize = options.maxPayloadSize || "10mb";
  const router = express.Router();

  // Health check
  router.get("/health", (req, res) => {
    res.json({ ok: true, service: "signaldeck", timestamp: new Date().toISOString() });
  });

  // Webhook ingress — raw body, before JSON parser
  router.post(
    "/webhook/:publicId",
    express.raw({ type: "*/*", limit: maxPayloadSize }),
    asyncHandler(receiveWebhook)
  );

  // JSON parser for API routes
  router.use("/api", express.json({ limit: maxPayloadSize }));
  router.use("/api", express.urlencoded({ extended: true, limit: maxPayloadSize }));

  // REST API
  router.get("/api/endpoints", asyncHandler(listEndpoints));
  router.post("/api/endpoints", asyncHandler(createEndpoint));
  router.patch("/api/endpoints/:id", asyncHandler(updateEndpoint));

  router.get("/api/events", asyncHandler(listEvents));
  router.get("/api/events/:id", asyncHandler(getEvent));
  router.post("/api/events/:id/replay", asyncHandler(replayEvent));

  // Runtime config — tells the dashboard JS where it's mounted
  router.get("/config.js", (req, res) => {
    const basePath = req.baseUrl || "";
    res.setHeader("Content-Type", "application/javascript");
    res.setHeader("Cache-Control", "no-cache");
    res.send(`window.__SIGNALDECK_BASE__="${basePath}";`);
  });

  // Serve static dashboard assets
  router.use(express.static(dashboardDir, { maxAge: "1h" }));

  // SPA fallback — serve index.html for non-API/non-asset routes
  router.get("*", (req, res, next) => {
    if (req.path.startsWith("/api") || req.path.startsWith("/webhook") || req.path.startsWith("/_next")) {
      return next();
    }
    const indexPath = path.join(dashboardDir, "index.html");
    if (!fs.existsSync(indexPath)) return next();
    res.sendFile(indexPath);
  });

  router.use(errorHandler);

  return router;
}

module.exports = { createRouter };
