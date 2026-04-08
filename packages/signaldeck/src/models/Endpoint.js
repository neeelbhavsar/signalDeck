const mongoose = require("mongoose");

const endpointSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true
    },
    publicId: {
      type: String,
      required: true,
      unique: true,
      index: true
    },
    description: {
      type: String,
      default: ""
    },
    forwarding: {
      development: { type: String, default: "" },
      staging: { type: String, default: "" },
      production: { type: String, default: "" }
    },
    activeEnvironment: {
      type: String,
      enum: ["development", "staging", "production"],
      default: "development"
    },
    simulation: {
      mode: {
        type: String,
        enum: ["off", "delay", "error", "timeout"],
        default: "off"
      },
      delayMs: {
        type: Number,
        default: 0
      },
      timeoutMs: {
        type: Number,
        default: 0
      },
      forceStatusCode: {
        type: Number,
        default: 500
      }
    },
    retryPolicy: {
      maxAttempts: {
        type: Number,
        default: 3
      },
      baseDelayMs: {
        type: Number,
        default: 1500
      }
    }
  },
  {
    timestamps: true
  }
);

module.exports = mongoose.model("SignalDeckEndpoint", endpointSchema);
