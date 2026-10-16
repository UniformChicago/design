// dist/cdn.json: jsDelivr URLs and Subresource Integrity hashes for the public stylesheets and scripts.
// jsDelivr serves the published npm package, so a URL resolves once that version is on npm. The hashes are
// of the exact bytes in dist/, which are the bytes jsDelivr serves for an unminified path.
import { createHash } from "node:crypto";

const sri = (bytes) => "sha384-" + createHash("sha384").update(bytes).digest("base64");
// Top-level dist files and the per-behavior scripts in behaviors/. vendor/, gallery/ and waves/ are not
// public API, and lint.mjs is a tool.
const isPublic = (path) =>
  (!path.includes("/") || /^behaviors\/[a-z][a-z0-9-]*\.js$/.test(path)) &&
  /\.(css|js|mjs)$/.test(path) &&
  path !== "lint.mjs";
const isModule = (text) => /^\s*(import|export)\s/m.test(text);

export function cdnManifest(pkg, files) {
  const base = `https://cdn.jsdelivr.net/npm/${pkg.name}@${pkg.version}/dist/`;
  const entries = {};
  for (const path of [...files.keys()].filter(isPublic).sort()) {
    const bytes = files.get(path);
    const url = base + path;
    const integrity = sri(bytes);
    const attributes = `integrity="${integrity}" crossorigin="anonymous"`;
    if (path.endsWith(".css"))
      entries[path] = {
        type: "stylesheet",
        url,
        integrity,
        html: `<link rel="stylesheet" href="${url}" ${attributes} />`,
      };
    else {
      const module = path.endsWith(".mjs") || isModule(bytes.toString("utf8"));
      entries[path] = {
        type: module ? "module" : "script",
        url,
        integrity,
        html: `<script${module ? ' type="module"' : ""} src="${url}" ${attributes}></script>`,
      };
    }
  }
  return {
    $description:
      "jsDelivr URLs and SRI sha384 hashes for the public stylesheets and scripts of this version. jsDelivr serves the published npm package; a URL resolves once the version is published.",
    name: pkg.name,
    version: pkg.version,
    base,
    files: entries,
  };
}
