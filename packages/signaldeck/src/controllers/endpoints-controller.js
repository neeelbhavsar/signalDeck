const crypto = require("crypto");
const Endpoint = require("../models/Endpoint");

let _publicBaseUrl = "http://localhost:4000";

function setPublicBaseUrl(url) {
  _publicBaseUrl = url;
}

function serializeEndpoint(endpoint) {
  const document = endpoint.toObject ? endpoint.toObject() : endpoint;
  return {
    ...document,
    webhookUrl: `${_publicBaseUrl}/webhook/${document.publicId}`
  };
}

async function listEndpoints(req, res) {
  const endpoints = await Endpoint.find().sort({ createdAt: -1 });
  res.json(endpoints.map(serializeEndpoint));
}

async function createEndpoint(req, res) {
  const endpoint = await Endpoint.create({
    name: req.body.name || "Untitled webhook",
    description: req.body.description || "",
    publicId: crypto.randomBytes(12).toString("hex"),
    forwarding: {
      development: req.body.forwarding?.development || "",
      staging: req.body.forwarding?.staging || "",
      production: req.body.forwarding?.production || ""
    },
    activeEnvironment: req.body.activeEnvironment || "development",
    simulation: {
      mode: req.body.simulation?.mode || "off",
      delayMs: Number(req.body.simulation?.delayMs || 0),
      timeoutMs: Number(req.body.simulation?.timeoutMs || 0),
      forceStatusCode: Number(req.body.simulation?.forceStatusCode || 500)
    },
    retryPolicy: {
      maxAttempts: Number(req.body.retryPolicy?.maxAttempts || 3),
      baseDelayMs: Number(req.body.retryPolicy?.baseDelayMs || 1500)
    }
  });

  res.status(201).json(serializeEndpoint(endpoint));
}

async function updateEndpoint(req, res) {
  const endpoint = await Endpoint.findByIdAndUpdate(
    req.params.id,
    {
      $set: {
        name: req.body.name,
        description: req.body.description,
        forwarding: req.body.forwarding,
        activeEnvironment: req.body.activeEnvironment,
        simulation: req.body.simulation,
        retryPolicy: req.body.retryPolicy
      }
    },
    { new: true }
  );

  if (!endpoint) {
    return res.status(404).json({ message: "Endpoint not found" });
  }

  return res.json(serializeEndpoint(endpoint));
}

module.exports = {
  listEndpoints,
  createEndpoint,
  updateEndpoint,
  setPublicBaseUrl
};
