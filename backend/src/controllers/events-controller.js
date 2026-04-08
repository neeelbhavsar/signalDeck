const WebhookEvent = require("../models/WebhookEvent");
const { forwardStoredEvent } = require("../services/forwarder");

async function listEvents(req, res) {
  const query = {};

  if (req.query.status) {
    query.status = req.query.status;
  }

  if (req.query.source) {
    query.source = req.query.source;
  }

  if (req.query.endpointId) {
    query.endpoint = req.query.endpointId;
  }

  if (req.query.from || req.query.to) {
    query.receivedAt = {};
    if (req.query.from) {
      query.receivedAt.$gte = new Date(req.query.from);
    }
    if (req.query.to) {
      query.receivedAt.$lte = new Date(req.query.to);
    }
  }

  const events = await WebhookEvent.find(query)
    .populate("endpoint")
    .sort({ receivedAt: -1 })
    .limit(Number(req.query.limit || 200));

  res.json(events);
}

async function getEvent(req, res) {
  const event = await WebhookEvent.findById(req.params.id).populate("endpoint");
  if (!event) {
    return res.status(404).json({ message: "Webhook event not found" });
  }

  return res.json(event);
}

async function replayEvent(req, res) {
  const event = await WebhookEvent.findById(req.params.id).populate("endpoint");
  if (!event) {
    return res.status(404).json({ message: "Webhook event not found" });
  }

  const updatedEvent = await forwardStoredEvent(event._id, {
    targetUrl: req.body.targetUrl,
    headers: req.body.headers,
    body: req.body.body,
    method: req.body.method
  });

  return res.json(updatedEvent);
}

module.exports = {
  listEvents,
  getEvent,
  replayEvent
};
