const express = require("express");
const cors = require("cors");
const morgan = require("morgan");
const routes = require("./routes");
const { env } = require("./config/env");
const webhookRoutes = require("./routes/webhook-routes");
const { errorHandler } = require("./middleware/error-handler");

function createApp() {
  const app = express();

  app.use(
    cors({
      origin: env.clientOrigin,
      credentials: true
    })
  );
  app.use(morgan("dev"));

  app.get("/health", (req, res) => {
    res.json({
      ok: true,
      timestamp: new Date().toISOString()
    });
  });

  app.use("/webhook", webhookRoutes);

  app.use(express.json({ limit: env.maxPayloadSize }));
  app.use(express.urlencoded({ extended: true, limit: env.maxPayloadSize }));
  app.use("/api", routes);

  app.use(errorHandler);

  return app;
}

module.exports = { createApp };
