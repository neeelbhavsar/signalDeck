/**
 * Example: how to use SignalDeck in any Express project.
 *
 *   npm install signaldeck express
 *   node example.js
 *
 * Dashboard: http://localhost:3000/signaldeck
 */

const express = require("express");
const http = require("http");
const { createSignalDeck } = require("./index");

async function main() {
  const app = express();
  const server = http.createServer(app);

  // ── Setup SignalDeck ──────────────────────────────────────────
  const deck = await createSignalDeck({
    server,
    mongoUri: "mongodb://127.0.0.1:27017/signaldeck-example",
    basePath: "/signaldeck"
  });

  // Dashboard UI + API
  app.use("/signaldeck", deck.router);

  // ╔════════════════════════════════════════════════════════════╗
  // ║  OPTION 1: Zero-config — just add deck.monitor()          ║
  // ║  Automatically captures ALL webhook routes. Done.         ║
  // ╚════════════════════════════════════════════════════════════╝

  app.use(deck.monitor());

  // ── Your existing body parser + routes — unchanged ────────────
  app.use(express.json());

  // Dynamic route: /webhook/:provider
  app.post("/webhook/:provider", (req, res) => {
    console.log(`[${req.params.provider}] received`);
    res.json({ received: true });
  });

  // Dedicated routes
  app.post("/hooks/stripe", (req, res) => {
    res.json({ ok: true });
  });

  app.post("/api/v1/callbacks/shopify", (req, res) => {
    res.json({ ok: true });
  });

  // ╔════════════════════════════════════════════════════════════╗
  // ║  OPTION 2: Targeted — use deck.capture() on routes        ║
  // ║  (instead of deck.monitor)                                ║
  // ╚════════════════════════════════════════════════════════════╝
  //
  //  // Auto-reads :provider from URL
  //  app.post("/webhook/:provider", deck.capture(), handler);
  //
  //  // Fixed name
  //  app.post("/hooks/stripe", deck.capture("Stripe"), handler);
  //
  //  // Custom param
  //  app.post("/hooks/:service", deck.capture({ param: "service" }), handler);

  // ╔════════════════════════════════════════════════════════════╗
  // ║  OPTION 3: Monitor with extra config                      ║
  // ╚════════════════════════════════════════════════════════════╝
  //
  //  app.use(deck.monitor({
  //    paths: ["/my-custom-webhook-path"],  // add non-standard paths
  //    ignore: ["/webhook/health"],         // skip specific routes
  //    methods: ["POST", "PUT"],            // HTTP methods to capture
  //    filter: (req) => true,               // custom filter function
  //  }));

  app.get("/", (req, res) => {
    res.send("My app. Dashboard at <a href='/signaldeck'>/signaldeck</a>");
  });

  server.listen(3000, () => {
    console.log("App:       http://localhost:3000");
    console.log("Dashboard: http://localhost:3000/signaldeck");
  });
}

main().catch(console.error);
