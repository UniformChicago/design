// The design lint for files in this repository. It runs the same code as `design lint` (cli/lint.mjs),
// which applies dist/lint.mjs with dist/catalog.json.
import { main, processIo } from "../cli/main.mjs";

const paths = process.argv.slice(2);
if (!paths.length) {
  console.error("Usage: node scripts/lint-design.mjs <html-or-css-file> [...files]");
  process.exit(2);
}
process.exitCode = await main(["lint", ...paths], processIo());
