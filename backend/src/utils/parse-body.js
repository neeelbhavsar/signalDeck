const Busboy = require("busboy");
const qs = require("qs");
const { Readable } = require("stream");

function safeJsonParse(text) {
  try {
    return JSON.parse(text);
  } catch (error) {
    return null;
  }
}

function parseMultipartBuffer(buffer, headers) {
  return new Promise((resolve, reject) => {
    const fields = {};
    const files = [];
    const busboy = Busboy({ headers });

    busboy.on("field", (name, value) => {
      fields[name] = value;
    });

    busboy.on("file", (name, file, info) => {
      let size = 0;
      file.on("data", (chunk) => {
        size += chunk.length;
      });
      file.on("end", () => {
        files.push({
          fieldName: name,
          filename: info.filename,
          mimeType: info.mimeType,
          encoding: info.encoding,
          size
        });
      });
    });

    busboy.on("error", reject);
    busboy.on("finish", () => {
      resolve({
        fields,
        files
      });
    });

    Readable.from(buffer).pipe(busboy);
  });
}

async function parseRequestBody(buffer, headers = {}) {
  const contentType = String(headers["content-type"] || "").toLowerCase();
  const rawText = buffer.toString("utf8");

  if (contentType.includes("application/json")) {
    return {
      format: "json",
      parsedBody: safeJsonParse(rawText) || rawText,
      rawText
    };
  }

  if (contentType.includes("application/x-www-form-urlencoded")) {
    return {
      format: "urlencoded",
      parsedBody: qs.parse(rawText),
      rawText
    };
  }

  if (contentType.includes("multipart/form-data")) {
    const parsed = await parseMultipartBuffer(buffer, headers);
    return {
      format: "multipart",
      parsedBody: parsed,
      rawText
    };
  }

  return {
    format: "raw",
    parsedBody: rawText,
    rawText
  };
}

module.exports = { parseRequestBody };
