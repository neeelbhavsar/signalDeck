const crypto = require("crypto");
const Endpoint = require("../models/Endpoint");
const WebhookEvent = require("../models/WebhookEvent");
const { detectSource } = require("../utils/detect-source");
const { normalizeHeaders } = require("../utils/sanitize-headers");
const { parseRequestBody } = require("../utils/parse-body");
const { emitSocketEvent } = require("../services/socket-broadcaster");
const { forwardStoredEvent } = require("../services/forwarder");
const { applySimulation } = require("../services/simulation");

async function receiveWebhook(req, res) {
  const endpoint = await Endpoint.findOne({ publicId: req.params.publicId });
  if (!endpoint) {
    return res.status(404).json({ message: "Webhook endpoint not found" });
  }

  const normalizedHeaders = normalizeHeaders(req.headers);
  const buffer = Buffer.isBuffer(req.body) ? req.body : Buffer.from(req.body || "");
  const parsed = await parseRequestBody(buffer, normalizedHeaders);

  const event = await WebhookEvent.create({
    endpoint: endpoint._id,
    webhookId: crypto.randomUUID(),
    publicId: endpoint.publicId,
    source: detectSource(normalizedHeaders, parsed.parsedBody),
    method: req.method,
    headers: normalizedHeaders,
    body: parsed.parsedBody,
    rawBodyBase64: buffer.toString("base64"),
    bodyPreview: parsed.rawText.slice(0, 2000),
    contentType: normalizedHeaders["content-type"] || "application/octet-stream",
    format: parsed.format,
    receivedAt: new Date(),
    status: "queued"
  });

  const populated = await event.populate("endpoint");
  emitSocketEvent("event.received", populated.toObject());

  setImmediate(() => {
    forwardStoredEvent(event._id).catch(() => {
      // Errors are persisted in event state by the forwarder.
    });
  });

  const intercepted = await applySimulation(req, res, endpoint.simulation);
  if (intercepted) {
    return undefined;
  }

  return res.status(202).json({
    received: true,
    eventId: event._id,
    webhookId: event.webhookId
  });
}

module.exports = { receiveWebhook };
