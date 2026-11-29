import "../scripts/sync-design.mjs";
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { startServer } from "./server.mjs";
const root = fileURLToPath(new URL("../", import.meta.url));
const require = createRequire(import.meta.url);
const astroRoot = dirname(require.resolve("astro/package.json"));
const manifest = JSON.parse(readFileSync(resolve(astroRoot, "package.json"), "utf8"));
const cli = typeof manifest.bin === "string" ? manifest.bin : manifest.bin.astro;
const child = spawn(
  process.execPath,
  [resolve(astroRoot, cli), "dev", "--root", root, "--host", "127.0.0.1", "--port", "4321"],
  { stdio: ["inherit", "pipe", "pipe"] },
);
child.stdout.on("data", (data) =>
  process.stdout.write(
    String(data)
      .replaceAll("127.0.0.1:4321", "127.0.0.1:4320")
      .replaceAll("localhost:4321", "127.0.0.1:4320"),
  ),
);
child.stderr.pipe(process.stderr);
const server = startServer({ devOrigin: "http://127.0.0.1:4321" });
let stopping = false;
function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  child.kill("SIGTERM");
  server.close(() => process.exit(code));
}
child.on("error", () => stop(1));
child.on("exit", (code) => stop(code || 0));
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => stop());
console.log("Local web app: http://127.0.0.1:4320/ · form example: /examples/inquiry/");
