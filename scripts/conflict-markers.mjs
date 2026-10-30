// Fails when a tracked text file still holds a merge conflict marker. A marker can slip through a merge whose
// generated output is rebuilt, and nothing else would notice until a page or script broke.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const files = execFileSync("git", ["ls-files", "-z"], { encoding: "utf8" })
  .split("\0")
  .filter((f) => f && /\.(m?js|css|json|html|md|svg|txt|ya?ml)$/.test(f));
const marker = /^(<{7}|>{7})( |$)/m;
const hits = files.filter((f) => {
  try {
    return marker.test(readFileSync(f, "utf8"));
  } catch {
    return false;
  }
});
if (hits.length) {
  console.error(`Merge conflict markers in:\n${hits.map((f) => `  ${f}`).join("\n")}`);
  process.exit(1);
}
console.log(`No conflict markers in ${files.length} tracked files.`);
