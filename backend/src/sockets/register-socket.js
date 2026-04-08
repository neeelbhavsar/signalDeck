const { setSocketServer } = require("../services/socket-broadcaster");

function registerSocket(io) {
  setSocketServer(io);

  io.on("connection", (socket) => {
    socket.emit("connection.ready", {
      connectedAt: new Date().toISOString()
    });
  });
}

module.exports = { registerSocket };
