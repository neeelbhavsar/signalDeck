let ioInstance = null;

function setSocketServer(io) {
  ioInstance = io;
}

function emitSocketEvent(eventName, payload) {
  if (ioInstance) {
    ioInstance.emit(eventName, payload);
  }
}

module.exports = {
  setSocketServer,
  emitSocketEvent
};
