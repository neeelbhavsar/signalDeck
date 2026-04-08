function errorHandler(error, req, res, next) {
  console.error("[SignalDeck]", error.message);

  if (res.headersSent) {
    return next(error);
  }

  return res.status(500).json({
    message: "Internal server error",
    detail: error.message
  });
}

module.exports = { errorHandler };
