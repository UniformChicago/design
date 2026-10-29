// Finding an adopter's source files: skips dependencies, build output, version control, hidden folders,
// binary files and copies of the kit itself, and honors --ignore globs.
import { existsSync, lstatSync, readdirSync, readFileSync, realpathSync, statSync } from "node:fs";
import { basename, isAbsolute, join, relative, resolve, sep } from "node:path";
import { UsageError } from "./theme.mjs";

const SKIP_DIRS = new Set(["node_modules", "dist", ".git", "bower_components", "coverage"]);
const BINARY_EXT =
  /\.(png|jpe?g|gif|webp|avif|ico|bmp|tiff?|woff2?|ttf|otf|eot|pdf|zip|gz|tgz|br|zst|mp[34]|webm|mov|wasm|sqlite|db|bin|exe|dll|so|dylib|class|jar)$/i;
const LOCK_FILES = new Set([
  "package-lock.json",
  "npm-shrinkwrap.json",
  "yarn.lock",
  "pnpm-lock.yaml",
  "bun.lockb",
]);
const MAX_BYTES = 2_000_000;

// A small glob: ** crosses folders, * and ? stay inside one. A pattern without a slash matches any
// path segment (so "legacy" or "*.min.js" work anywhere).
export function globToRegExp(glob) {
  let out = "";
  for (let i = 0; i < glob.length; i++) {
    const ch = glob[i];
    if (ch === "*" && glob[i + 1] === "*") {
      out += glob[i + 2] === "/" ? "(?:.*/)?" : ".*";
      i += glob[i + 2] === "/" ? 2 : 1;
    } else if (ch === "*") out += "[^/]*";
    else if (ch === "?") out += "[^/]";
    else out += ch.replace(/[.+^${}()|[\]\\]/g, "\\$&");
  }
  return new RegExp(`^${out.replace(/\/$/, "")}(?:/.*)?$`);
}

export function ignored(path, globs) {
  const posix = path.split(sep).join("/");
  return globs.some((glob) => {
    const re = globToRegExp(glob.replace(/^\.\//, ""));
    if (glob.includes("/")) return re.test(posix);
    return posix.split("/").some((_, i, parts) => re.test(parts.slice(i).join("/")) || re.test(parts[i]));
  });
}

// How a file is named in output: relative to the working folder, or absolute when it lies outside it
// (never "../../../tmp/…", which reads as a different place from every folder).
export function displayPath(cwd, abs) {
  const rel = relative(cwd, abs);
  if (!rel) return basename(abs);
  return rel === ".." || rel.startsWith(`..${sep}`) || isAbsolute(rel) ? abs : rel;
}

// A folder that holds a copy of the kit's dist files (for example one a sync script copies into public/).
export function isKitCopy(dir) {
  const manifest = join(dir, "manifest.json");
  if (existsSync(manifest)) {
    try {
      const name = JSON.parse(readFileSync(manifest, "utf8")).name;
      if (name === "@uniform/design" || name === "@uniformchicago/design") return name;
    } catch {
      // not a kit manifest
    }
  }
  if (existsSync(join(dir, "catalog.json")) && existsSync(join(dir, "design.css"))) return "unknown";
  // Copied stylesheets carry the package name in their first line.
  for (const sheet of ["design.css", "core.css", "design.embed.css"]) {
    const path = join(dir, sheet);
    if (!existsSync(path)) continue;
    const head = /^\/\* (@uniform(?:chicago)?\/design) /.exec(readFileSync(path, "utf8").slice(0, 200));
    if (head) return head[1];
  }
  return null;
}

export function isBinary(buffer) {
  const head = buffer.subarray(0, 8000);
  return head.includes(0);
}

// Walks the given paths (files or folders) and returns { files, kitCopies, skipped }.
// A symbolic link is followed only when its target stays inside one of the given roots, and every file
// and folder is visited once by its real path, so links and loops never reach outside or repeat.
// A path that does not exist is a usage error.
export function collect(paths, { cwd, ignore = [] }) {
  const files = [];
  const kitCopies = [];
  const skipped = [];
  const seen = new Set();
  const roots = [];
  const inside = (real) => roots.some((root) => real === root || real.startsWith(root + sep));
  const visit = (abs, root, explicit) => {
    const rel = displayPath(cwd, abs);
    if (!explicit && ignored(relative(root, abs), ignore)) return;
    if (ignore.length && ignored(relative(cwd, abs) || rel, ignore)) return;
    let real;
    let stat;
    try {
      const link = lstatSync(abs);
      real = realpathSync(abs);
      stat = statSync(real);
      if (link.isSymbolicLink() && !inside(real)) {
        skipped.push({ rel, reason: "a link to outside the scanned folders" });
        return;
      }
    } catch {
      return;
    }
    if (seen.has(real)) return;
    if (stat.isDirectory()) {
      const name = basename(abs);
      if (!explicit && (SKIP_DIRS.has(name) || name.startsWith("."))) return;
      const kit = isKitCopy(real);
      if (kit && !explicit) {
        seen.add(real);
        kitCopies.push({ rel, name: kit, path: real });
        return;
      }
      seen.add(real);
      for (const entry of readdirSync(abs).sort()) visit(join(abs, entry), root, false);
      return;
    }
    if (!stat.isFile()) return;
    if (BINARY_EXT.test(abs) || LOCK_FILES.has(basename(abs)) || stat.size > MAX_BYTES) return;
    if (/\.min\.(js|css)$/.test(abs)) return;
    seen.add(real);
    files.push({ path: real, rel });
  };
  const given = paths.length ? paths : ["."];
  for (const path of given) {
    const abs = resolve(cwd, path);
    if (!existsSync(abs)) throw new UsageError(`${path}: no such file or folder`);
    roots.push(realpathSync(abs));
  }
  for (const path of given) {
    const abs = resolve(cwd, path);
    visit(abs, abs, true);
  }
  return { files, kitCopies, skipped };
}

const UTF8 = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });

// Reads a collected file as text, or returns null when it is binary or not valid UTF-8 (such a file is
// never rewritten, so its bytes cannot be damaged). A byte-order mark is kept in the text.
export function readText(path) {
  const buffer = readFileSync(path);
  if (isBinary(buffer)) return null;
  try {
    return UTF8.decode(buffer);
  } catch {
    return null;
  }
}
