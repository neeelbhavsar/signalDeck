/**
 * Local test for the signaldeck npm package.
 *
 * Prerequisites:
 *   1. MongoDB running: docker compose up -d  (from repo root)
 *   2. Dashboard built: npm run build:package  (from repo root)
 *
 * Run:
 *   node packages/signaldeck/test-local.js
 */

const express = require("express");
const http = require("http");
const { createSignalDeck } = require("./index");

const PORT = 5555;

async function main() {
  const app = express();
  const server = http.createServer(app);

  // ── SignalDeck setup ──────────────────────────────────────────
  const deck = await createSignalDeck({
    server,
    mongoUri: "mongodb://127.0.0.1:27017/signaldeck-test",
    basePath: "/signaldeck",
    publicUrl: `http://localhost:${PORT}/signaldeck`
  });

  // Dashboard
  app.use("/signaldeck", deck.router);

  // Auto-capture all webhooks — zero config
  app.use(deck.monitor());

  // ── Body parser ───────────────────────────────────────────────
  app.use(express.json());

  // ── Simulated project routes ──────────────────────────────────
  //
  //  These represent YOUR existing code — completely unchanged.
  //  deck.monitor() captures them automatically.
  //

  // Pattern 1: /webhook/:provider  (your pattern)
  app.post("/webhook/:provider", (req, res) => {
    console.log(`[${req.params.provider}] webhook received`);
    res.json({ received: true, provider: req.params.provider });
  });

  // Pattern 2: dedicated routes
  app.post("/hooks/stripe", (_req, res) => {
    res.json({ ok: true, handler: "stripe" });
  });

  // Pattern 3: nested API paths
  app.post("/api/v1/webhooks/shopify", (_req, res) => {
    res.json({ ok: true, handler: "shopify" });
  });

  // Pattern 4: callback style
  app.post("/callback/payment", (_req, res) => {
    res.json({ ok: true, handler: "payment-callback" });
  });

  // ── Home page ─────────────────────────────────────────────────
  app.get("/", (_req, res) => {
    res.send(`<h2>My App</h2><p>Dashboard at <a href="/signaldeck">/signaldeck</a></p>`);
  });

  server.listen(PORT, () => {
    console.log("");
    console.log("  =====================================================");
    console.log("  SignalDeck local test — all patterns");
    console.log("  =====================================================");
    console.log("");
    console.log(`  Dashboard:  http://localhost:${PORT}/signaldeck`);
    console.log("");
    console.log("  Test every pattern:");
    console.log("");
    console.log(`  # Pattern 1: /webhook/:provider`);
    console.log(`  curl -X POST http://localhost:${PORT}/webhook/stripe \\`);
    console.log('    -H "Content-Type: application/json" \\');
    console.log('    -d \'{"type":"charge.succeeded","data":{"amount":2000}}\'');
    console.log("");
    console.log(`  curl -X POST http://localhost:${PORT}/webhook/booqable \\`);
    console.log('    -H "Content-Type: application/json" \\');
    console.log('    -d \'{"event":"order.created","resource_type":"orders"}\'');
    console.log("");
    console.log(`  # Pattern 2: dedicated route`);
    console.log(`  curl -X POST http://localhost:${PORT}/hooks/stripe \\`);
    console.log('    -H "Content-Type: application/json" -H "Stripe-Signature: test" \\');
    console.log('    -d \'{"type":"invoice.paid"}\'');
    console.log("");
    console.log(`  # Pattern 3: nested API path`);
    console.log(`  curl -X POST http://localhost:${PORT}/api/v1/webhooks/shopify \\`);
    console.log('    -H "Content-Type: application/json" \\');
    console.log('    -d \'{"shop_domain":"test.myshopify.com"}\'');
    console.log("");
    console.log(`  # Pattern 4: callback style`);
    console.log(`  curl -X POST http://localhost:${PORT}/callback/payment \\`);
    console.log('    -H "Content-Type: application/json" \\');
    console.log('    -d \'{"event_type":"PAYMENT.CAPTURE.COMPLETED","resource":{"id":"PAY-123"}}\'');
    console.log("");
  });
}

main().catch((err) => {
  console.error("Failed to start:", err.message);
  process.exit(1);
});
