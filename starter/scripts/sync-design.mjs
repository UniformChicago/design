import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
const root = fileURLToPath(new URL("../", import.meta.url));
let source = fileURLToPath(new URL("../../dist/", import.meta.url));
try {
  source = dirname(createRequire(import.meta.url).resolve("@uniformchicago/design/design.css"));
} catch {}
const target = join(root, "public/uniform");
export function syncDesign() {
  if (!existsSync(join(source, "design.css"))) {
    if (existsSync(join(target, "design.css"))) return;
    throw new Error(
      "Design assets are missing. Generate the project with design init --astro, or run this source inside the design checkout after building it.",
    );
  }
  const files = new Set([
    "design.css",
    "uniform.css",
    "icons.svg",
    "fonts/OFL-PublicSans.txt",
    "fonts/OFL-IBMPlexMono.txt",
  ]);
  for (const match of readFileSync(join(source, "design.css"), "utf8").matchAll(
    /url\(["']?([^"')]+)["']?\)/g,
  ))
    files.add(match[1]);
  for (const file of files) {
    const dest = join(target, file);
    mkdirSync(dirname(dest), { recursive: true });
    const data = readFileSync(join(source, file));
    if (!existsSync(dest) || !readFileSync(dest).equals(data)) writeFileSync(dest, data);
  }
  for (const file of ["NOTICE", "LICENSE-BRAND"])
    if (existsSync(join(source, "..", file))) cpSync(join(source, "..", file), join(target, file));
}
syncDesign();
