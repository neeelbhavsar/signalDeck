const express = require("express");
const { asyncHandler } = require("../utils/async-handler");
const {
  listEvents,
  getEvent,
  replayEvent
} = require("../controllers/events-controller");

const router = express.Router();

router.get("/", asyncHandler(listEvents));
router.get("/:id", asyncHandler(getEvent));
router.post("/:id/replay", asyncHandler(replayEvent));

module.exports = router;
