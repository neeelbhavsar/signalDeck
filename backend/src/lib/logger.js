function log(level, message, metadata = {}) {
  const timestamp = new Date().toISOString();
  console[level](`[${timestamp}] ${message}`, metadata);
}

const logger = {
  info(message, metadata) {
    log("log", message, metadata);
  },
  warn(message, metadata) {
    log("warn", message, metadata);
  },
  error(message, metadata) {
    log("error", message, metadata);
  }
};

module.exports = { logger };
