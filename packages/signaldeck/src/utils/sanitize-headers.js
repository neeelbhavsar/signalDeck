const blockedHeaders = new Set([
  "host",
  "connection",
  "content-length",
  "accept-encoding"
]);

function normalizeHeaders(headers = {}) {
  return Object.entries(headers).reduce((acc, [key, value]) => {
    acc[key.toLowerCase()] = value;
    return acc;
  }, {});
}

function sanitizeForwardHeaders(headers = {}) {
  const normalized = normalizeHeaders(headers);

  return Object.entries(normalized).reduce((acc, [key, value]) => {
    if (!blockedHeaders.has(key)) {
      acc[key] = value;
    }
    return acc;
  }, {});
}

module.exports = {
  normalizeHeaders,
  sanitizeForwardHeaders
};
