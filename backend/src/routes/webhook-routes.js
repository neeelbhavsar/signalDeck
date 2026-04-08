const express = require("express");
const { env } = require("../config/env");
const { asyncHandler } = require("../utils/async-handler");
const { receiveWebhook } = require("../controllers/webhook-controller");

const router = express.Router();

router.post(
  "/:publicId",
  express.raw({ type: "*/*", limit: env.maxPayloadSize }),
  asyncHandler(receiveWebhook)
);

module.exports = router;
