const crypto = require("crypto");
const Endpoint = require("../models/Endpoint");
const WebhookEvent = require("../models/WebhookEvent");
const { detectSource } = require("../utils/detect-source");
const { normalizeHeaders } = require("../utils/sanitize-headers");
const { parseRequestBody } = require("../utils/parse-body");
const { emitSocketEvent } = require("./socket-broadcaster");

// In-memory cache so we don't query Mongo on every single request
const endpointCache = new Map();

/**
 * Find or create a SignalDeck endpoint for a provider.
 * Each unique provider name gets one endpoint entry.
 */
async function resolveEndpoint(providerName) {
  if (endpointCache.has(providerName)) {
    return endpointCache.get(providerName);
  }

  let endpoint = await Endpoint.findOne({ name: providerName });

  if (!endpoint) {
    endpoint = await Endpoint.create({
      name: providerName,
      description: `Auto-captured webhook for ${providerName}`,
      publicId: crypto.randomBytes(12).toString("hex"),
      forwarding: {
        development: "",
        staging: "",
        production: ""
      },
      activeEnvironment: "development",
      simulation: { mode: "off", delayMs: 0, timeoutMs: 0, forceStatusCode: 500 },
      retryPolicy: { maxAttempts: 0, baseDelayMs: 0 }
    });
  }

  endpointCache.set(providerName, endpoint);
  return endpoint;
}

/**
 * Build a raw body Buffer from the request.
 *
 * - If `req.body` is a Buffer (express.raw), use it directly.
 * - If it's an object (express.json already ran), re-serialize it.
 * - If it's a string, convert to Buffer.
 * - If nothing, empty Buffer.
 */
function extractRawBody(req) {
  if (Buffer.isBuffer(req.body)) return req.body;
  if (req.body && typeof req.body === "object") return Buffer.from(JSON.stringify(req.body));
  if (typeof req.body === "string") return Buffer.from(req.body);

  // Fallback: try rawBody if set by a prior middleware (e.g. bodyParser verify option)
  if (Buffer.isBuffer(req.rawBody)) return req.rawBody;

  return Buffer.from("");
}

/**
 * Intercept `res.send / res.json / res.end` to capture what the
 * user's handler responds with, so we can update the event record.
 */
function interceptResponse(res, callback) {
  const originalJson = res.json.bind(res);
  const originalSend = res.send.bind(res);
  let captured = false;

  function onCapture(body) {
    if (captured) return;
    captured = true;
    const snippet =
      typeof body === "string"
        ? body.slice(0, 1000)
        : body && typeof body === "object"
        ? JSON.stringify(body).slice(0, 1000)
        : String(body || "").slice(0, 1000);

    callback(res.statusCode, snippet);
  }

  res.json = function (body) {
    onCapture(body);
    return originalJson(body);
  };

  res.send = function (body) {
    onCapture(body);
    return originalSend(body);
  };

  // Safety net: if handler finishes without send/json (e.g. res.end())
  res.on("finish", () => {
    onCapture("");
  });
}

/**
 * Capitalize first letter: "stripe" → "Stripe"
 */
function capitalize(str) {
  if (!str) return str;
  return str.charAt(0).toUpperCase() + str.slice(1);
}

/**
 * Returns an Express middleware that captures the incoming webhook
 * request and logs it to SignalDeck, then calls next() so the user's
 * actual handler runs unchanged.
 *
 * ── Usage patterns ──────────────────────────────────────────────
 *
 * 1) Dynamic route — auto-reads :provider param:
 *
 *    app.post("/webhook/:provider", deck.capture(), webhookHandler);
 *
 *    When Stripe hits /webhook/stripe  → shows as "Stripe" in dashboard
 *    When Shopify hits /webhook/shopify → shows as "Shopify" in dashboard
 *
 * 2) Dynamic route — pick a custom param name:
 *
 *    app.post("/hooks/:service", deck.capture({ param: "service" }), handler);
 *
 * 3) Fixed name — for a dedicated route:
 *
 *    app.post("/webhooks/stripe", deck.capture("Stripe"), handler);
 *
 * ── Options (string or object) ──────────────────────────────────
 *
 *   name   – fixed display name (e.g. "Stripe"); skips param detection
 *   param  – which req.params key to read the provider from
 *            (default: "provider")
 *   source – override the auto-detected source label
 */
function createCaptureMiddleware(nameOrOptions) {
  const opts =
    typeof nameOrOptions === "string"
      ? { name: nameOrOptions }
      : nameOrOptions || {};

  return async function signaldeckCapture(req, res, next) {
    try {
      // ── Resolve provider name ───────────────────────────────
      //
      //  Priority:
      //   1. opts.name           → fixed name ("Stripe")
      //   2. req.params[param]   → dynamic from URL (:provider)
      //   3. header detection    → detect-source.js
      //   4. fallback            → "Webhook"
      //
      const paramKey = opts.param || "provider";
      const fromParam = req.params?.[paramKey];
      const providerName = opts.name || (fromParam ? capitalize(fromParam) : null);

      const routePath = req.originalUrl || req.path;
      const headers = normalizeHeaders(req.headers);
      const buffer = extractRawBody(req);
      const parsed = await parseRequestBody(buffer, headers);

      // Auto-detect source from headers/body, fall back to provider name
      const detected = detectSource(headers, parsed.parsedBody);
      const source = opts.source || (detected !== "Unknown" ? detected : null) || providerName || "Webhook";

      // Use source as endpoint name (one endpoint per provider)
      const endpointName = providerName || source;
      const endpoint = await resolveEndpoint(endpointName);

      const event = await WebhookEvent.create({
        endpoint: endpoint._id,
        webhookId: crypto.randomUUID(),
        publicId: endpoint.publicId,
        source,
        method: req.method,
        headers,
        body: parsed.parsedBody,
        rawBodyBase64: buffer.toString("base64"),
        bodyPreview: parsed.rawText.slice(0, 2000),
        contentType: headers["content-type"] || "application/octet-stream",
        format: parsed.format,
        receivedAt: new Date(),
        status: "processing",
        targetUrl: routePath
      });

      const populated = await event.populate("endpoint");
      emitSocketEvent("event.received", populated.toObject());

      // Intercept the response to capture what the user's handler returns
      interceptResponse(res, async (statusCode, responseSnippet) => {
        try {
          const success = statusCode >= 200 && statusCode < 400;
          const updated = await WebhookEvent.findByIdAndUpdate(
            event._id,
            {
              status: success ? "success" : "failed",
              responseStatusCode: statusCode,
              responseBodyPreview: responseSnippet,
              $push: {
                attempts: {
                  attempt: 1,
                  statusCode,
                  durationMs: Date.now() - event.receivedAt.getTime(),
                  requestedAt: new Date(),
                  targetUrl: routePath,
                  responseSnippet,
                  error: ""
                }
              }
            },
            { new: true }
          ).populate("endpoint");

          if (updated) {
            emitSocketEvent("event.updated", updated.toObject());
          }
        } catch (err) {
          console.error("[SignalDeck] Failed to update event:", err.message);
        }
      });
    } catch (err) {
      // Never block the user's webhook handler — log and move on
      console.error("[SignalDeck] Capture error:", err.message);
    }

    next();
  };
}

module.exports = { createCaptureMiddleware };
