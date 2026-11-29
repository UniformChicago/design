#!/usr/bin/env node
// Minimal static server for the gallery tests (no dependencies).
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";

const ROOT = new URL(process.argv[3] ?? "..", new URL(".", import.meta.url)).pathname;
const TYPES = {
  ".html": "text/html",
  ".css": "text/css",
  ".js": "text/javascript",
  ".mjs": "text/javascript",
  ".geojson": "application/geo+json",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
  ".json": "application/json",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".webp": "image/webp",
  ".mp4": "video/mp4",
};
const port = Number(process.argv[2] ?? 4400);
createServer(async (req, res) => {
  const clean = normalize(decodeURIComponent(new URL(req.url, "http://x").pathname)).replace(
    /^(\.\.[/\\])+/,
    "",
  );
  const path = clean.endsWith("/") ? clean + "index.html" : clean;
  try {
    let body;
    let filePath = path;
    try {
      body = await readFile(join(ROOT, filePath));
    } catch (err) {
      if (err.code === "EISDIR") {
        filePath = join(path, "index.html");
        body = await readFile(join(ROOT, filePath));
      } else {
        throw err;
      }
    }
    // An exact length lets the browser tell a complete response from one cut short under load.
    res.writeHead(200, {
      "Content-Type": TYPES[extname(filePath)] ?? "application/octet-stream",
      "Content-Length": body.length,
    });
    res.end(body);
  } catch {
    res.writeHead(404).end("not found");
  }
}).listen(port, "127.0.0.1");
