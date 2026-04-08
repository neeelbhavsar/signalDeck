const express = require("express");
const endpointsRoutes = require("./endpoints-routes");
const eventsRoutes = require("./events-routes");

const router = express.Router();

router.use("/endpoints", endpointsRoutes);
router.use("/events", eventsRoutes);

module.exports = router;
