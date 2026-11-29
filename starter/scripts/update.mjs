import { checkStarter, updateStarter } from "@uniformchicago/design/starter/updates";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
const root = fileURLToPath(new URL("../", import.meta.url));
const packageRoot = resolve(
  dirname(fileURLToPath(import.meta.resolve("@uniformchicago/design/design.css"))),
  "..",
);
try {
  const args = process.argv.slice(2);
  if (args.some((arg) => arg !== "--apply") || args.length > 1)
    throw Error("Use npm run update:check or npm run update:apply.");
  const report = (args.includes("--apply") ? updateStarter : checkStarter)({ root, packageRoot });
  console.log(JSON.stringify(report, null, 2));
  if (!report.ready) process.exitCode = 1;
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
