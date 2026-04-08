const mongoose = require("mongoose");

const forwardAttemptSchema = new mongoose.Schema(
  {
    attempt: Number,
    statusCode: Number,
    durationMs: Number,
    requestedAt: Date,
    targetUrl: String,
    responseSnippet: String,
    error: String
  },
  { _id: false }
);

const webhookEventSchema = new mongoose.Schema(
  {
    endpoint: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "SignalDeckEndpoint",
      required: true,
      index: true
    },
    webhookId: {
      type: String,
      required: true,
      unique: true,
      index: true
    },
    publicId: {
      type: String,
      required: true,
      index: true
    },
    source: {
      type: String,
      default: "Unknown"
    },
    method: {
      type: String,
      default: "POST"
    },
    headers: {
      type: mongoose.Schema.Types.Mixed,
      default: {}
    },
    body: {
      type: mongoose.Schema.Types.Mixed
    },
    rawBodyBase64: {
      type: String,
      required: true
    },
    bodyPreview: {
      type: String,
      default: ""
    },
    contentType: {
      type: String,
      default: "application/json"
    },
    format: {
      type: String,
      default: "raw"
    },
    receivedAt: {
      type: Date,
      default: Date.now,
      index: true
    },
    status: {
      type: String,
      enum: ["queued", "processing", "success", "failed"],
      default: "queued",
      index: true
    },
    targetUrl: {
      type: String,
      default: ""
    },
    responseStatusCode: Number,
    responseBodyPreview: {
      type: String,
      default: ""
    },
    lastError: {
      type: String,
      default: ""
    },
    attempts: {
      type: [forwardAttemptSchema],
      default: []
    }
  },
  {
    timestamps: true
  }
);

module.exports = mongoose.model("SignalDeckWebhookEvent", webhookEventSchema);
