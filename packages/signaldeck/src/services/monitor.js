const crypto = require("crypto");
const Endpoint = require("../models/Endpoint");
const WebhookEvent = require("../models/WebhookEvent");
const { detectSource } = require("../utils/detect-source");
const { normalizeHeaders } = require("../utils/sanitize-headers");
const { emitSocketEvent } = require("./socket-broadcaster");

// ─── Endpoint cache ────────────────────────────────────────────
const endpointCache = new Map();

async function resolveEndpoint(providerName) {
  if (endpointCache.has(providerName)) {
    return endpointCache.get(providerName);
  }

  let endpoint = await Endpoint.findOne({ name: providerName });
  if (!endpoint) {
    endpoint = await Endpoint.create({
      name: providerName,
      description: "Auto-detected from webhook traffic",
      publicId: crypto.randomBytes(12).toString("hex"),
      forwarding: { development: "", staging: "", production: "" },
      activeEnvironment: "development",
      simulation: { mode: "off", delayMs: 0, timeoutMs: 0, forceStatusCode: 500 },
      retryPolicy: { maxAttempts: 0, baseDelayMs: 0 }
    });
  }

  endpointCache.set(providerName, endpoint);
  return endpoint;
}

// ─── Provider detection ────────────────────────────────────────

const knownProviders = [
  "stripe", "shopify", "booqable", "boldsign", "github", "gitlab",
  "bitbucket", "slack", "twilio", "sendgrid", "mailgun", "postmark",
  "paddle", "razorpay", "paypal", "braintree", "square", "adyen",
  "mollie", "klarna", "gocardless", "recurly", "chargebee",
  "jira", "linear", "notion", "asana", "monday", "clickup",
  "vercel", "netlify", "heroku", "render", "railway",
  "discord", "telegram", "intercom", "hubspot", "salesforce",
  "zendesk", "freshdesk", "segment", "mixpanel", "amplitude",
  "sentry", "datadog", "pagerduty", "opsgenie",
  "firebase", "supabase", "clerk", "auth0",
  "woocommerce", "bigcommerce", "magento",
  "typeform", "calendly", "docusign", "hellosign"
];

function detectProviderFromPath(urlPath) {
  const segments = urlPath
    .replace(/^\/+|\/+$/g, "")
    .toLowerCase()
    .split("/")
    .filter(Boolean);

  // Strategy 1: segment after a webhook-like keyword
  for (let i = 0; i < segments.length; i++) {
    if (/^webhooks?$|^hooks?$|^callbacks?$|^notify$|^ipn$/.test(segments[i]) && segments[i + 1]) {
      const next = segments[i + 1];
      if (/^v\d+$/.test(next) && segments[i + 2]) return segments[i + 2];
      return next;
    }
  }

  // Strategy 2: segment before a webhook-like keyword
  for (let i = 1; i < segments.length; i++) {
    if (/^webhooks?$|^hooks?$|^events?$|^callbacks?$/.test(segments[i])) {
      const prev = segments[i - 1];
      if (!/^api$|^v\d+$/.test(prev)) return prev;
    }
  }

  // Strategy 3: known provider name in any segment
  for (const seg of segments) {
    for (const provider of knownProviders) {
      if (seg === provider || seg.includes(provider)) return provider;
    }
  }

  return null;
}

function detectProviderFromHeaders(headers) {
  const result = detectSource(headers);
  return result !== "Unknown" ? result : null;
}

function detectProviderFromBody(body) {
  if (!body || typeof body !== "object") return null;

  if (body.type && body.data?.object && body.api_version) return "Stripe";
  if (typeof body.type === "string" && /^(charge|invoice|payment_intent|checkout|customer|subscription)\./.test(body.type)) return "Stripe";
  if (body.admin_graphql_api_id || body.shop_domain) return "Shopify";
  if (body.repository && body.sender && (body.action || body.ref)) return "GitHub";
  if (body.object_kind && body.project) return "GitLab";
  if (body.resource_type || (body.event && body.data && body.version)) return "Booqable";
  if (body.token && body.team_id && (body.event || body.challenge)) return "Slack";
  if (body.webhookEvent && body.issue) return "Jira";
  if (body.action && body.type && body.organizationId) return "Linear";
  if (body.AccountSid && body.ApiVersion) return "Twilio";
  if (Array.isArray(body) && body[0]?.email && body[0]?.event) return "SendGrid";
  if (body.event_type && body.resource && body.summary) return "PayPal";
  if (Array.isArray(body) && body[0]?.subscriptionType) return "HubSpot";
  if (body.event_id && body.form_response) return "Typeform";

  return null;
}

function capitalize(str) {
  if (!str) return str;
  return str.charAt(0).toUpperCase() + str.slice(1).toLowerCase();
}

// ─── Default path patterns ─────────────────────────────────────

const DEFAULT_PATH_PATTERNS = [
  /\/webhooks?\b/i,
  /\/hooks?\b/i,
  /\/callbacks?\b/i,
  /\/notify\b/i,
  /\/ipn\b/i
];

// ─── Monitor middleware factory ────────────────────────────────

/**
 * Creates a global Express middleware that automatically captures
 * ALL webhook traffic — zero route changes needed.
 *
 * IMPORTANT: This middleware does NOT read the request body stream.
 * It lets your body parser (express.json, etc.) run first, then
 * captures req.body after the response is sent.
 *
 * Usage:
 *   app.use(deck.monitor());
 */
function createMonitorMiddleware(options = {}) {
  const {
    paths = [],
    methods = ["POST", "PUT", "PATCH"],
    ignore = [],
    filter
  } = options;

  const userPatterns = paths.map((p) =>
    p instanceof RegExp ? p : new RegExp(p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i")
  );
  const allPatterns = [...DEFAULT_PATH_PATTERNS, ...userPatterns];

  const ignorePatterns = ignore.map((p) =>
    p instanceof RegExp ? p : new RegExp(p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i")
  );

  const allowedMethods = new Set(methods.map((m) => m.toUpperCase()));

  return function signaldeckMonitor(req, res, next) {
    // ── Quick reject ──────────────────────────────────────────
    if (!allowedMethods.has(req.method)) return next();

    const urlPath = req.originalUrl?.split("?")[0] || req.path;

    if (ignorePatterns.some((re) => re.test(urlPath))) return next();

    const isWebhookPath = allPatterns.some((re) => re.test(urlPath));

    if (filter) {
      if (!filter(req)) return next();
    } else if (!isWebhookPath) {
      return next();
    }

    // ── Mark the start time ───────────────────────────────────
    const startedAt = Date.now();
    const headers = normalizeHeaders(req.headers);

    // Detect provider from URL + headers (available now, no body needed)
    const fromPath = detectProviderFromPath(urlPath);
    const fromHeaders = detectProviderFromHeaders(headers);

    // ── Intercept response to capture everything ──────────────
    // We wait until res.finish so that:
    //   1. req.body is populated by body parsers
    //   2. req.params is populated by route matching
    //   3. We know the response status code
    const originalJson = res.json;
    const originalSend = res.send;
    let responseBody = "";
    let responseCaptured = false;

    function captureResponseBody(body) {
      if (responseCaptured) return;
      responseCaptured = true;
      if (typeof body === "string") responseBody = body.slice(0, 1000);
      else if (body && typeof body === "object") responseBody = JSON.stringify(body).slice(0, 1000);
      else responseBody = String(body || "").slice(0, 1000);
    }

    res.json = function (body) {
      captureResponseBody(body);
      return originalJson.call(this, body);
    };

    res.send = function (body) {
      captureResponseBody(body);
      return originalSend.call(this, body);
    };

    res.on("finish", () => {
      // Fire and forget — never block anything
      processCapture().catch((err) => {
        console.error("[SignalDeck] Capture error:", err.message);
      });
    });

    async function processCapture() {
      // Now req.body and req.params are available
      const parsedBody = req.body || null;
      const bodyObj = typeof parsedBody === "object" && parsedBody !== null ? parsedBody : null;

      // Full provider detection with body available
      const fromBody = detectProviderFromBody(bodyObj);
      const fromParams =
        req.params?.provider ||
        req.params?.service ||
        req.params?.source ||
        req.params?.vendor ||
        req.params?.platform ||
        (req.params ? Object.values(req.params).find((v) => typeof v === "string" && v.length > 1 && v.length < 40) : null);

      // Provider name: prefer explicit sources (params, path) over guesses (body)
      const detectedName =
        fromParams ||
        fromPath ||
        fromHeaders ||
        fromBody ||
        urlPath.split("/").filter(Boolean).pop() ||
        "Webhook";

      const providerName = capitalize(detectedName);
      // Source label matches provider — what the user sees in the dashboard
      const source = providerName;

      const endpoint = await resolveEndpoint(providerName);

      // Build raw body buffer from req.body
      let rawBuffer;
      if (Buffer.isBuffer(parsedBody)) {
        rawBuffer = parsedBody;
      } else if (bodyObj) {
        rawBuffer = Buffer.from(JSON.stringify(bodyObj));
      } else if (typeof parsedBody === "string") {
        rawBuffer = Buffer.from(parsedBody);
      } else {
        rawBuffer = Buffer.from("{}");
      }

      const contentType = headers["content-type"] || "";
      let format = "raw";
      if (contentType.includes("application/json")) format = "json";
      else if (contentType.includes("form-urlencoded")) format = "urlencoded";
      else if (contentType.includes("multipart")) format = "multipart";

      const statusCode = res.statusCode;
      const success = statusCode >= 200 && statusCode < 400;

      const event = await WebhookEvent.create({
        endpoint: endpoint._id,
        webhookId: crypto.randomUUID(),
        publicId: endpoint.publicId,
        source,
        method: req.method,
        headers,
        body: bodyObj || parsedBody,
        rawBodyBase64: rawBuffer.toString("base64"),
        bodyPreview: rawBuffer.toString("utf8").slice(0, 2000),
        contentType: contentType || "application/octet-stream",
        format,
        receivedAt: new Date(startedAt),
        status: success ? "success" : "failed",
        targetUrl: urlPath,
        responseStatusCode: statusCode,
        responseBodyPreview: responseBody,
        attempts: [
          {
            attempt: 1,
            statusCode,
            durationMs: Date.now() - startedAt,
            requestedAt: new Date(),
            targetUrl: urlPath,
            responseSnippet: responseBody,
            error: ""
          }
        ]
      });

      const populated = await event.populate("endpoint");
      emitSocketEvent("event.received", populated.toObject());
    }

    // Call next immediately — don't block the request at all
    next();
  };
}

module.exports = { createMonitorMiddleware };
