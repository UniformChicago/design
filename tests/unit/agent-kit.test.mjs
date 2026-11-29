import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync, readdirSync } from "node:fs";
import { mcpTools } from "../../mcp/tools.mjs";

const root = new URL("../..", import.meta.url).pathname;
const read = (path) => readFileSync(`${root}/${path}`, "utf8");
const catalog = JSON.parse(read("dist/catalog.json"));
const pkg = JSON.parse(read("package.json"));
const skill = read("skills/uniform-design/SKILL.md");
const referenceIndex = read("skills/uniform-design/references/catalog.md");
const snippet = read("docs/agents-snippet.md");
const toolNames = mcpTools.map((t) => t.name);

function frontmatter(text) {
  const match = /^---\n([\s\S]*?)\n---\n/.exec(text);
  assert.ok(match, "SKILL.md starts with frontmatter");
  const fields = {};
  for (const line of match[1].split("\n")) {
    const m = /^([a-z-]+):\s*(.*)$/.exec(line);
    if (m) fields[m[1]] = m[2];
  }
  return fields;
}

test("the skill follows the open SKILL.md format", () => {
  const fields = frontmatter(skill);
  assert.equal(fields.name, "uniform-design");
  assert.match(fields.name, /^[a-z0-9]+(?:-[a-z0-9]+)*$/);
  assert.ok(fields.name.length <= 64);
  assert.ok(fields.description.length > 40 && fields.description.length <= 1024);
  assert.match(fields.description, /Use when/);
  assert.ok(skill.split("\n").length < 500, "the entry file stays short; detail lives in references/");
});

test("every relative link in the skill resolves, and every catalog entry has a reference", () => {
  const dir = "skills/uniform-design";
  for (const m of skill.matchAll(/\]\((references\/[^)]+)\)/g))
    assert.ok(existsSync(`${root}/${dir}/${m[1]}`), `${m[1]} exists`);
  for (const kind of ["components", "patterns", "foundations"])
    for (const item of catalog[kind]) {
      const text = read(`${dir}/references/${kind}/${item.id}.md`);
      assert.ok(text.includes(item.title), `${kind}/${item.id} names its title`);
      if (item.classes?.length)
        assert.ok(text.includes(item.classes[0]), `${kind}/${item.id} lists its classes`);
    }
  for (const kind of ["components", "patterns"])
    for (const item of catalog[kind]) assert.ok(referenceIndex.includes(`(${kind}/${item.id}.md)`), item.id);
  for (const rule of catalog.rules) assert.ok(skill.includes(rule), rule);
  const files = readdirSync(`${root}/${dir}/references`);
  assert.deepEqual(files.sort(), [
    "catalog.md",
    "components",
    "foundations",
    "patterns",
    "rules.md",
    "setup.md",
    "tokens.md",
    "verification.md",
  ]);
});

test("skill references are reachable and use the shipped markup instead of duplicate examples", () => {
  const dir = `${root}/skills/uniform-design`;
  function checkLinks(folder) {
    for (const entry of readdirSync(folder, { withFileTypes: true })) {
      const path = `${folder}/${entry.name}`;
      if (entry.isDirectory()) checkLinks(path);
      else if (entry.name.endsWith(".md")) {
        const text = readFileSync(path, "utf8");
        for (const [, href] of text.matchAll(/\]\(([^)]+)\)/g)) {
          if (/^(https?:|#|\/)/.test(href)) continue;
          assert.ok(existsSync(new URL(href.split("#")[0], `file://${path}`)), `${path}: ${href}`);
        }
      }
    }
  }
  checkLinks(dir);
  for (const kind of ["components", "patterns"])
    for (const item of catalog[kind]) {
      const text = read(`skills/uniform-design/references/${kind}/${item.id}.md`);
      const markupPath = `dist/catalog/${item.id}.markup.html`;
      assert.ok(text.includes(markupPath), item.id);
      assert.ok(read(markupPath).includes(item.markup), `${item.id}: exact markup remains available`);
    }
});

test("the skill and the snippet name only tools, classes, tokens and files that exist", () => {
  for (const text of [skill, snippet, read("docs/agents.md")]) {
    for (const m of text.matchAll(/`([a-z]+(?:_[a-z]+)+)`/g))
      if (/^(list|get|validate|generate)_|^doctor$/.test(m[1])) assert.ok(toolNames.includes(m[1]), m[1]);
    for (const m of text.matchAll(/`(u-[a-z0-9_-]+)`/g)) {
      if (m[1].endsWith("-")) continue;
      assert.ok(catalog.classes.includes(m[1]), `${m[1]} is a catalog class`);
    }
    for (const m of text.matchAll(/`(--u-[a-z0-9-]+)`/g))
      assert.ok(catalog.customProperties.includes(m[1]), `${m[1]} is a catalog token`);
    for (const m of text.matchAll(/`((?:design|core|app|site|widgets|map|tokens|vars|uniform)\.css)`/g))
      assert.ok(existsSync(`${root}/dist/${m[1]}`), `${m[1]} ships`);
  }
  for (const name of toolNames) {
    assert.ok(skill.includes(`\`${name}\``), `${name} in the skill`);
    assert.ok(snippet.includes(`\`${name}\``), `${name} in the snippet`);
    assert.ok(read("docs/agents.md").includes(`\`${name}\``), `${name} in docs/agents.md`);
  }
});

test("the snippet carries every catalog rule inside one pasteable block and is not this repo's AGENTS.md", () => {
  const block = /```markdown\n([\s\S]*?)\n```/.exec(snippet)?.[1];
  assert.ok(block, "one fenced markdown block");
  for (const rule of catalog.rules) assert.ok(block.includes(rule), rule);
  assert.ok(!block.includes("npm run gate"), "contributor-only instructions are not copied");
  assert.notEqual(block, read("AGENTS.md"));
});

test("the plugin manifest bundles the skill and registers a server that runs from the plugin itself", () => {
  const plugin = JSON.parse(read(".claude-plugin/plugin.json"));
  assert.equal(plugin.name, "uniform-design");
  assert.equal(plugin.version, pkg.version, "the plugin version follows the package version");
  assert.ok(
    !("skills" in plugin),
    "skills/ is found at its default location; naming it again would register it twice",
  );
  assert.ok(existsSync(`${root}/skills/uniform-design/SKILL.md`));
  assert.deepEqual(plugin.mcpServers["uniform-design"], {
    command: "node",
    args: ["${CLAUDE_PLUGIN_ROOT}/mcp/stdio.mjs"],
  });
  assert.ok(existsSync(`${root}/mcp/stdio.mjs`));
  const marketplace = JSON.parse(read(".claude-plugin/marketplace.json"));
  assert.ok(marketplace.owner.name);
  assert.deepEqual(
    marketplace.plugins.map((p) => [p.name, p.source]),
    [["uniform-design", "."]],
  );
});

test("nothing claims that the npx command works before the package is published", () => {
  for (const [name, text] of [
    ["SKILL.md", skill],
    ["agents-snippet.md", snippet],
    ["agents.md", read("docs/agents.md")],
  ])
    for (const line of text.split("\n").filter((l) => l.includes("npx -y @uniformchicago/design mcp")))
      assert.match(line, /once the package is published|Once the package is published/, `${name}: ${line}`);
});

test("the server entry points exist", () => {
  for (const file of ["mcp/server.mjs", "mcp/stdio.mjs"]) assert.ok(existsSync(`${root}/${file}`), file);
});

test('the markup linter is linear on input that restarts a tag at every "<"', async () => {
  const { lintDesign } = await import("../../agent/lint.mjs");
  for (const source of [
    "<a ".repeat(333333),
    "<a <a >".repeat(142857),
    "<".repeat(1000000),
    "<div ".repeat(200000),
  ]) {
    const started = performance.now();
    lintDesign(source, catalog);
    assert.ok(performance.now() - started < 1500, `took ${Math.round(performance.now() - started)} ms`);
  }
});

test("the linter still reads tags as before: nesting, self-closing tags and attributes with a slash", async () => {
  const { lintDesign } = await import("../../agent/lint.mjs");
  const rules = (html) => lintDesign(html, catalog).map((f) => f.rule);
  assert.ok(rules('<div class="u-glass"><section class="u-glass"></section></div>').includes("glass-nested"));
  assert.ok(rules('<ul class="u-glass"></ul>').includes("glass-placement"));
  assert.ok(!rules('<div class="u-glass"></div><div class="u-glass"></div>').includes("glass-nested"));
  assert.ok(!rules('<div class="u-glass"/><div class="u-glass"></div>').includes("glass-nested"));
  assert.ok(!rules('<a href="/x/">y</a><div class="u-glass"><br/></div>').includes("glass-nested"));
});
