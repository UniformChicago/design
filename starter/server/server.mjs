import { createServer } from "node:http";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createApp } from "./app.mjs";
export function startServer({ port = 4320, ...options } = {}) {
  const app = createApp(options);
  const server = createServer(async (req, res) => {
    try {
      const parts = [];
      let bytes = 0;
      for await (const chunk of req) {
        bytes += chunk.length;
        if (bytes > 16384) {
          res.writeHead(413, { "Content-Type": "text/plain" });
          res.end("Request too large");
          return;
        }
        parts.push(chunk);
      }
      // The origin comes from a loopback Host header, so localhost and 127.0.0.1 both pass the form's origin check.
      const host = /^(127\.0\.0\.1|localhost|\[::1\]):\d+$/.test(req.headers.host || "")
        ? req.headers.host
        : `127.0.0.1:${port}`;
      // Only an origin-form path is accepted: //host/x stays a path on this server, never another host.
      if (!req.url.startsWith("/")) {
        res.writeHead(400, { "Content-Type": "text/plain" });
        res.end("Bad request");
        return;
      }
      const request = new Request(new URL(`http://${host}${req.url}`), {
        method: req.method,
        headers: req.headers,
        ...(req.method === "GET" || req.method === "HEAD" ? {} : { body: Buffer.concat(parts) }),
      });
      const response = await app.handle(request, { clientAddress: req.socket.remoteAddress || "local" });
      const headers = Object.fromEntries(response.headers);
      headers["X-Content-Type-Options"] = "nosniff";
      headers["Referrer-Policy"] = "no-referrer";
      if (!options.devOrigin)
        headers["Content-Security-Policy"] =
          "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self'; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'";
      res.writeHead(response.status, headers);
      res.end(Buffer.from(await response.arrayBuffer()));
    } catch {
      if (!res.headersSent) res.writeHead(503, { "Content-Type": "text/plain" });
      res.end("The local service could not complete this request.");
    }
  });
  const timer = setInterval(() => app.forms.flushOutbox().catch(() => {}), 1000);
  timer.unref();
  server.on("close", () => {
    clearInterval(timer);
    app.close();
  });
  server.listen(port, "127.0.0.1");
  return server;
}
if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  const server = startServer();
  console.log("Local web app: http://127.0.0.1:4320/");
  for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => server.close(() => process.exit(0)));
}
