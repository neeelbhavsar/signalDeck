const sourceMatchers = [
  { label: "Stripe", keys: ["stripe-signature", "stripe-version"] },
  { label: "Booqable", keys: ["x-booqable-topic", "x-booqable-hmac-sha256"] },
  { label: "BoldSign", keys: ["x-boldsign-signature", "boldsign-signature"] },
  { label: "GitHub", keys: ["x-github-event", "x-hub-signature-256"] },
  { label: "Shopify", keys: ["x-shopify-topic", "x-shopify-hmac-sha256"] },
  { label: "Slack", keys: ["x-slack-signature", "x-slack-request-timestamp"] },
  { label: "Twilio", keys: ["x-twilio-signature"] },
  { label: "SendGrid", keys: ["x-twilio-email-event-webhook-signature"] },
  { label: "Paddle", keys: ["paddle-signature"] },
  { label: "Razorpay", keys: ["x-razorpay-signature"] },
  { label: "PayPal", keys: ["paypal-transmission-sig", "paypal-cert-url"] },
  { label: "Jira", keys: ["x-atlassian-webhook-identifier"] },
  { label: "Linear", keys: ["linear-signature", "linear-delivery"] },
  { label: "Vercel", keys: ["x-vercel-signature"] },
  { label: "Discord", keys: ["x-signature-ed25519"] }
];

const userAgentPatterns = [
  { label: "Stripe", pattern: /stripe/i },
  { label: "GitHub", pattern: /github/i },
  { label: "Shopify", pattern: /shopify/i },
  { label: "Booqable", pattern: /booqable/i },
  { label: "BoldSign", pattern: /boldsign/i },
  { label: "Slack", pattern: /slack/i },
  { label: "Twilio", pattern: /twilio/i },
  { label: "PayPal", pattern: /paypal/i },
  { label: "Discord", pattern: /discord/i }
];

function detectSourceFromBody(body) {
  if (!body || typeof body !== "object") return null;

  if (body.resource_type || body.event?.includes?.("booqable") || body.event?.includes?.("product_group") || body.event?.includes?.("order")) {
    const event = String(body.event || "");
    if (event.includes("product_group") || event.includes("order") || event.includes("customer") || body.resource_type) {
      return "Booqable";
    }
  }

  if (body.type?.startsWith?.("charge.") || body.type?.startsWith?.("invoice.") || body.type?.startsWith?.("payment_intent.")) {
    return "Stripe";
  }

  if (body.action && body.repository && body.sender) {
    return "GitHub";
  }

  return null;
}

function detectSource(headers = {}, parsedBody = null) {
  const headerKeys = Object.keys(headers).map((key) => key.toLowerCase());

  for (const matcher of sourceMatchers) {
    if (matcher.keys.some((key) => headerKeys.includes(key))) {
      return matcher.label;
    }
  }

  const userAgent = String(headers["user-agent"] || "");
  for (const pattern of userAgentPatterns) {
    if (pattern.pattern.test(userAgent)) {
      return pattern.label;
    }
  }

  const bodySource = detectSourceFromBody(parsedBody);
  if (bodySource) {
    return bodySource;
  }

  return "Unknown";
}

module.exports = { detectSource };
