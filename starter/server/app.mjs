// Application-owned wiring. Shared security and persistence code comes from the installed package.
import { createLocalFormService } from "@uniformchicago/design/forms/local";
import { readFile } from "node:fs/promises";
import { dirname, extname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
const root = fileURLToPath(new URL("../", import.meta.url));
const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
  ".json": "application/json",
};
export function createApp({
  databasePath = resolve(root, ".data/inquiries.sqlite"),
  devOrigin = null,
  ...options
} = {}) {
  const forms = createLocalFormService({ databasePath, ...options });
  async function handle(request, context = {}) {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/examples/inquiry/receipt/"))
      return forms.handle(request, context);
    if (request.method !== "GET" && request.method !== "HEAD")
      return new Response("Method not allowed", { status: 405 });
    if (url.pathname === "/_uniform/forms/client.mjs" || url.pathname === "/_uniform/forms/messages.mjs") {
      const entry = fileURLToPath(import.meta.resolve("@uniformchicago/design/forms/local"));
      const file = resolve(
        dirname(entry),
        url.pathname.endsWith("client.mjs") ? "client.mjs" : "messages.mjs",
      );
      return new Response(request.method === "HEAD" ? null : await readFile(file), {
        headers: { "Content-Type": "text/javascript; charset=utf-8", "Cache-Control": "no-cache" },
      });
    }
    let response;
    if (devOrigin) {
      try {
        // Set on a copy of the dev origin: a path like //host/x must not be read as another host.
        const upstream = new URL(devOrigin);
        upstream.pathname = url.pathname;
        upstream.search = url.search;
        response = await fetch(upstream, {
          headers: { Accept: request.headers.get("accept") || "*/*" },
          redirect: "manual",
        });
      } catch {
        return new Response("The local preview is starting. Reload in a moment.", {
          status: 503,
          headers: { "Retry-After": "1" },
        });
      }
    } else {
      let path;
      try {
        path = decodeURIComponent(url.pathname);
      } catch {
        return new Response("Bad request", { status: 400 });
      }
      if (path.includes("\0")) return new Response("Bad request", { status: 400 });
      const publicRoot = resolve(root, "dist"),
        file = resolve(publicRoot, "." + (path.endsWith("/") ? path + "index.html" : path));
      if (!file.startsWith(publicRoot + sep)) return new Response("Not found", { status: 404 });
      try {
        response = new Response(await readFile(file), {
          headers: { "Content-Type": types[extname(file)] || "application/octet-stream" },
        });
      } catch {
        return new Response("Not found", { status: 404 });
      }
    }
    const h = new Headers(response.headers);
    h.delete("content-encoding");
    h.delete("content-length");
    if (h.get("content-type")?.includes("text/html")) {
      const owner = forms.session(request) || forms.issueSession();
      if (!forms.session(request)) h.append("Set-Cookie", forms.cookie(owner));
      h.set("Cache-Control", "no-store");
      const html = (await response.text()).replaceAll("__ATTEMPT_KEY__", forms.issueSession());
      return new Response(request.method === "HEAD" ? null : html, { status: response.status, headers: h });
    }
    return new Response(request.method === "HEAD" ? null : response.body, {
      status: response.status,
      headers: h,
    });
  }
  return { handle, forms, close: () => forms.close() };
}
