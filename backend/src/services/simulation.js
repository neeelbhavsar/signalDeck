function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function applySimulation(req, res, simulation = {}) {
  const mode = simulation.mode || "off";

  if (mode === "off") {
    return false;
  }

  if (mode === "delay" && simulation.delayMs > 0) {
    await wait(simulation.delayMs);
    return false;
  }

  if (mode === "error") {
    if (simulation.delayMs > 0) {
      await wait(simulation.delayMs);
    }

    res.status(simulation.forceStatusCode || 500).json({
      received: false,
      simulation: "error"
    });
    return true;
  }

  if (mode === "timeout") {
    const timeoutMs = simulation.timeoutMs || 15000;
    setTimeout(() => {
      if (!res.headersSent) {
        req.socket.destroy();
      }
    }, timeoutMs);
    return true;
  }

  return false;
}

module.exports = { applySimulation };
