const http = require("http");
const { Server } = require("socket.io");
const { createApp } = require("./app");
const { env } = require("./config/env");
const { connectToDatabase } = require("./db/connect");
const { registerSocket } = require("./sockets/register-socket");
const { logger } = require("./lib/logger");

async function bootstrap() {
  await connectToDatabase();

  const app = createApp();
  const server = http.createServer(app);
  const io = new Server(server, {
    cors: {
      origin: env.clientOrigin,
      credentials: true
    }
  });

  registerSocket(io);

  server.listen(env.port, () => {
    logger.info(`Webhook debugger backend listening on ${env.port}`);
  });
}

bootstrap().catch((error) => {
  logger.error("Failed to start backend", { error: error.message });
  process.exit(1);
});
