const dotenv = require("dotenv");

dotenv.config();

const env = {
  port: Number(process.env.PORT || 4000),
  mongoUri: process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/webhook-debugger",
  clientOrigin: process.env.CLIENT_ORIGIN || "http://localhost:3000",
  publicWebhookBaseUrl: process.env.PUBLIC_WEBHOOK_BASE_URL || "http://localhost:4000",
  maxPayloadSize: process.env.MAX_PAYLOAD_SIZE || "10mb",
  defaultForwardTimeoutMs: Number(process.env.DEFAULT_FORWARD_TIMEOUT_MS || 15000),
  defaultRetryAttempts: Number(process.env.DEFAULT_RETRY_ATTEMPTS || 3),
  defaultRetryBaseDelayMs: Number(process.env.DEFAULT_RETRY_BASE_DELAY_MS || 1500)
};

module.exports = { env };
