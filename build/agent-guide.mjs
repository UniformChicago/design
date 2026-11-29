// The two sections every agent surface repeats, written once: how to start a page (from the catalog's
// "start" block) and how to verify it (the command line). llms.txt, llms-full.txt, dist/agent-contract.md and
// the skill's setup/verification references render these, so the surfaces cannot disagree.

const list = (items) => items.map((x) => `- ${x}`).join("\n");

// The heading depth is relative: depth 2 gives "## Start a page" and "### Stylesheets".
const h = (depth, n) => "#".repeat(depth + n - 1);

export function startMarkdown(catalog, depth = 2) {
  const start = catalog.start;
  if (!start) return "";
  const sheets = Object.entries(start.stylesheets || {}).map(
    ([file, ids]) => `\`${file}\`: ${ids.map((id) => `\`${id}\``).join(", ")}`,
  );
  return [
    `${h(depth, 1)} ${start.title}`,
    start.purpose,
    list(start.steps),
    `${h(depth, 2)} Stylesheets\n\n\`design.css\` always. Add another only when the page uses one of its entries (an entry's Dependencies list the exact files):\n\n${list(sheets)}`,
    `${h(depth, 2)} A complete minimal page\n\nIt loads \`behaviors/core.js\` and the dialog part, mounts them from \`main.js\`, and gives the dialog's opener a script-free fallback.\n\n\`\`\`html\n${start.html}\n\`\`\`\n\n\`main.js\`:\n\n\`\`\`js\n${start.script}\n\`\`\``,
  ].join("\n\n");
}

// The one statement of how to run the command line. The skill, llms files and docs/cli.md take it from here
// (tests/unit/doctor-markers.test.mjs checks docs/cli.md carries it). "npx design" is not a published name.
export const CLI_RUN =
  "Until the package is published to npm, run them as `node <path-to-kit>/cli/design.mjs lint <files>` and `node <path-to-kit>/cli/design.mjs doctor <files>` (`<path-to-kit>` is the kit's folder, for example `node_modules/@uniformchicago/design`). After it is published, `npx @uniformchicago/design lint <files>` and `npx @uniformchicago/design doctor <files>` do the same.";

export function verifyMarkdown(depth = 2) {
  return [
    `${h(depth, 1)} Verify your page`,
    `Two commands check the files you wrote. ${CLI_RUN} Fix every finding before you finish.`,
    list([
      "`design lint <files or folders>`: the design lint. It reports unknown `u-*` classes and tokens, inline styles, literal colors, button types, field labels, glass placement and chart honesty, with `file:line [rule]`. It is static: it reads source text and never renders the page, so a clean run does not certify accessibility or behavior. Exit codes: 0 no findings, 1 findings, 2 usage error (for example a path that does not exist).",
      "`design doctor <files or folders>`: the setup scan. It reports unknown classes, pre-1.0 names, stylesheets and scripts an entry needs that nothing loads, missing setup calls such as `UniformInteractions.mount(document)`, the map's policy, and duplicate ids. Pass several files in one run (`design doctor index.html main.js`) or a folder. It also reads the same-origin `<script src>` files an HTML page loads (relative paths, read-only), so a mount call in `main.js` counts. Options: `--json`, `--ignore <glob>`. Exit codes: 0 no errors (warnings and notes may remain), 1 errors, 2 usage error.",
      "MCP: `validate_markup` checks one fragment; the `doctor` tool's `files` argument (`{ path, content }` for each file) is the MCP form of `design doctor <files>`. Pass the text of every file, including the script files, because the tool does not follow `<script src>`.",
    ]),
    "Then open the page in a browser at phone and desktop width, in light and dark, and check empty, error and loading states, with scripts on and off.",
  ].join("\n\n");
}
