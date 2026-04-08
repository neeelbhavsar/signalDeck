const { logger } = require("../lib/logger");

function errorHandler(error, req, res, next) {
  logger.error("Request failed", {
    path: req.path,
    method: req.method,
    error: error.message
  });

  if (res.headersSent) {
    return next(error);
  }

  return res.status(500).json({
    message: "Internal server error",
    detail: error.message
  });
}

module.exports = { errorHandler };
