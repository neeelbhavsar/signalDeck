const axios = require("axios");
const Endpoint = require("../models/Endpoint");
const WebhookEvent = require("../models/WebhookEvent");
const { env } = require("../config/env");
const { sanitizeForwardHeaders } = require("../utils/sanitize-headers");
const { emitSocketEvent } = require("./socket-broadcaster");
const { logger } = require("../lib/logger");

function getRetryDelay(baseDelayMs, attempt) {
  return baseDelayMs * Math.pow(2, Math.max(attempt - 1, 0));
}

function shouldRetry(statusCode, errorMessage) {
  if (errorMessage) {
    return true;
  }

  return [408, 429].includes(statusCode) || statusCode >= 500;
}

async function updateAndBroadcast(eventId, update) {
  const event = await WebhookEvent.findByIdAndUpdate(eventId, update, {
    new: true
  }).populate("endpoint");

  if (event) {
    emitSocketEvent("event.updated", event.toObject());
  }

  return event;
}

async function runForwardAttempt(event, endpoint, options = {}) {
  const activeEnvironment = endpoint.activeEnvironment || "development";
  const configuredTargetUrl = endpoint.forwarding?.[activeEnvironment];
  const targetUrl = options.targetUrl || configuredTargetUrl;

  if (!targetUrl) {
    return {
      success: false,
      error: `No ${activeEnvironment} forward URL configured`,
      targetUrl: ""
    };
  }

  const outgoingHeaders = sanitizeForwardHeaders({
    ...event.headers,
    ...(options.headers || {})
  });
  outgoingHeaders["x-webhook-debugger-proxy"] = "true";
  outgoingHeaders["x-webhook-debugger-source"] = event.source;
  outgoingHeaders["x-webhook-debugger-event-id"] = event.webhookId;

  let payload;
  if (options.body !== undefined) {
    if (typeof options.body === "string" || Buffer.isBuffer(options.body)) {
      payload = options.body;
    } else {
      payload = JSON.stringify(options.body);
      if (!outgoingHeaders["content-type"]) {
        outgoingHeaders["content-type"] = "application/json";
      }
    }
  } else {
    payload = Buffer.from(event.rawBodyBase64, "base64");
  }

  const startedAt = Date.now();

  try {
    const response = await axios({
      method: options.method || event.method || "POST",
      url: targetUrl,
      headers: outgoingHeaders,
      data: payload,
      timeout: env.defaultForwardTimeoutMs,
      maxBodyLength: Infinity,
      maxContentLength: Infinity,
      validateStatus: () => true
    });

    return {
      success: response.status >= 200 && response.status < 300,
      statusCode: response.status,
      responseSnippet:
        typeof response.data === "string"
          ? response.data.slice(0, 1000)
          : JSON.stringify(response.data).slice(0, 1000),
      durationMs: Date.now() - startedAt,
      targetUrl
    };
  } catch (error) {
    return {
      success: false,
      error: error.message,
      durationMs: Date.now() - startedAt,
      targetUrl
    };
  }
}

async function forwardStoredEvent(eventId, options = {}) {
  const event = await WebhookEvent.findById(eventId);
  if (!event) {
    return null;
  }

  const endpoint = await Endpoint.findById(event.endpoint);
  if (!endpoint) {
    return null;
  }

  await updateAndBroadcast(eventId, {
    status: "processing"
  });

  const maxAttempts = endpoint.retryPolicy?.maxAttempts || env.defaultRetryAttempts;
  const baseDelayMs = endpoint.retryPolicy?.baseDelayMs || env.defaultRetryBaseDelayMs;
  const existingAttempts = event.attempts.length;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    const result = await runForwardAttempt(event, endpoint, options);
    const nextAttemptRecord = {
      attempt: existingAttempts + attempt,
      statusCode: result.statusCode,
      durationMs: result.durationMs,
      requestedAt: new Date(),
      targetUrl: result.targetUrl,
      responseSnippet: result.responseSnippet || "",
      error: result.error || ""
    };

    const updated = await updateAndBroadcast(eventId, {
      $push: { attempts: nextAttemptRecord },
      targetUrl: result.targetUrl,
      responseStatusCode: result.statusCode,
      responseBodyPreview: result.responseSnippet || "",
      lastError: result.error || "",
      status: result.success ? "success" : "failed"
    });

    if (result.success) {
      return updated;
    }

    const retry = attempt < maxAttempts && shouldRetry(result.statusCode || 0, result.error);
    if (!retry) {
      return updated;
    }

    const delay = getRetryDelay(baseDelayMs, attempt);
    logger.warn("Forwarding failed, scheduling retry", {
      eventId: String(eventId),
      attempt,
      delay
    });
    await new Promise((resolve) => setTimeout(resolve, delay));
  }

  return WebhookEvent.findById(eventId).populate("endpoint");
}

module.exports = {
  forwardStoredEvent
};
