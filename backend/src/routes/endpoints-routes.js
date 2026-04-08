const express = require("express");
const { asyncHandler } = require("../utils/async-handler");
const {
  listEndpoints,
  createEndpoint,
  updateEndpoint
} = require("../controllers/endpoints-controller");

const router = express.Router();

router.get("/", asyncHandler(listEndpoints));
router.post("/", asyncHandler(createEndpoint));
router.patch("/:id", asyncHandler(updateEndpoint));

module.exports = router;
