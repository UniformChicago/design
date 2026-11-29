import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { renameProblems } from "../../build/renames.mjs";
import { catalogProblems, introducedVersion, loadCatalog } from "../../build/catalog.mjs";
import { apiUsage, registryProblems } from "../../scripts/api-usage.mjs";

const root = new URL("../..", import.meta.url).pathname;
const read = (path) => readFileSync(`${root}/${path}`, "utf8");
const renames = JSON.parse(read("build/renames-1.0.json"));
const catalog = loadCatalog(root);
const themed = [...Object.keys(catalog.attributes), ...Object.keys(catalog.reserved.attributes)];
const attributes = [...Object.keys(catalog.api.attributes), ...themed];
const css = ["design.css", "widgets.css", "map.css", "tokens.css"].map((f) => read(`dist/${f}`)).join("\n");
const files = new Set(["widgets.css", "maplibre-gl.css"]);

test("every rename target exists in the built CSS and the registry", () => {
  assert.deepEqual(renameProblems(renames, { css, files, attributes }), []);
});

test("a rename whose target is gone is reported", () => {
  const old = {
    ...renames,
    classes: { ...renames.classes, "u-bar-chart-col": "u-bar-chart__col" },
    attributes: { ...renames.attributes, "data-gone": "data-u-gone" },
    customProperties: { ...renames.customProperties, "--gone": "--u-gone" },
    files: { ...renames.files, "gone.css": "gone-1.css" },
  };
  const problems = renameProblems(old, { css, files, attributes }).join("\n");
  assert.match(problems, /u-bar-chart__col/);
  assert.match(problems, /data-u-gone/);
  assert.match(problems, /--u-gone/);
  assert.match(problems, /gone-1\.css/);
});

test("a removed class that a stylesheet still defines is reported", () => {
  const problems = renameProblems({ ...renames, removedClasses: ["u-button"] }, { css, files, attributes });
  assert.match(problems.join("\n"), /removedClasses: \.u-button/);
});

test("events, globals and data-u attributes the sources use are all registered, and none is unused", () => {
  assert.deepEqual(registryProblems(catalog.api, apiUsage(root), themed), []);
});

test("the registry check fails on an unregistered use and on an unused entry", () => {
  const usage = apiUsage(root);
  const missing = structuredClone(catalog.api);
  delete missing.events["uniform:step-change"];
  delete missing.globals.UniformCharts;
  delete missing.attributes["data-u-stepper"];
  const messages = registryProblems(missing, usage, themed).map((row) => row[2]);
  assert.ok(messages.some((m) => m.includes("uniform:step-change is used but not registered")));
  assert.ok(messages.some((m) => m.includes("UniformCharts is used but not registered")));
  assert.ok(messages.some((m) => m.includes("data-u-stepper is used but not registered")));
  const extra = structuredClone(catalog.api);
  extra.events["uniform:never-fired"] = { description: "Nothing dispatches this." };
  assert.ok(
    registryProblems(extra, usage, themed).some((row) =>
      row[2].includes("uniform:never-fired is registered"),
    ),
  );
});

test("every foundation states its maturity and when it was introduced", () => {
  assert.deepEqual(catalogProblems(catalog), []);
  const broken = structuredClone(catalog);
  delete broken.foundations[0].maturity;
  delete broken.foundations[1].introduced;
  const problems = catalogProblems(broken).join("\n");
  assert.match(problems, /maturity must be one of/);
  assert.match(problems, /introduced must be the version/);
});

test("catalog text never says it is unfinished", () => {
  for (const text of [
    "TODO: write this",
    "Verification pending for this local change.",
    "Lorem ipsum",
    "TBD",
  ]) {
    const broken = structuredClone(catalog);
    broken.components[0].limitations = [text];
    assert.match(catalogProblems(broken).join("\n"), /placeholder wording/, text);
  }
});

test("new components are introduced in the version the changelog is collecting", () => {
  const unreleased = read("CHANGELOG.md").match(/^## Unreleased \((\d+\.\d+\.\d+)\)/m)?.[1];
  assert.equal(introducedVersion(root), unreleased || JSON.parse(read("package.json")).version);
  assert.match(read("scripts/new-component.mjs"), /introduced: introducedVersion\(ROOT\)/);
});

// Documents say what exists. The package ships its command line, but while the release workflow does not
// publish to npm, `npx @uniformchicago/design` does not resolve by name, so every paragraph that mentions
// it or the publish also says the publish is pending.
const paragraphs = (path) => read(path).split(/\n\s*\n/);
const HEDGE =
  /not yet available|not yet published|do not exist|does not publish|is decided|are decided|will |is meant to|not available|not on npm yet|once a version is published|publish is still pending|until the npm publish/i;
const CLAIM =
  /npx @uniformchicago\/design|published to npm|publish(?:es)? to npm|npm provenance|npm view|trusted publishing/i;

test("docs do not claim an npm publish that does not exist; the command line ships in the package", () => {
  const pkg = JSON.parse(read("package.json"));
  assert.deepEqual(pkg.bin, { design: "cli/design.mjs" });
  assert.ok(pkg.files.includes("cli"));
  assert.doesNotMatch(read(".github/workflows/release.yml"), /^\s*-?\s*run:.*npm publish/m);
  const unhedged = [];
  for (const path of [
    "README.md",
    "SECURITY.md",
    "CHANGELOG.md",
    ".claude/skills/release/SKILL.md",
    "docs/cli.md",
    ".github/workflows/release.yml",
    "site/index.html",
  ])
    for (const paragraph of paragraphs(path))
      // The command reference's usage blocks rely on its availability paragraph, checked below.
      if (
        CLAIM.test(paragraph) &&
        !HEDGE.test(paragraph) &&
        !(path === "docs/cli.md" && paragraph.startsWith("```"))
      )
        unhedged.push(`${path}: ${paragraph.slice(0, 80)}`);
  assert.deepEqual(unhedged, []);
  assert.match(read("docs/cli.md"), /^\*\*Availability\.\*\* The package is not on npm yet/m);
});

test("the ADR separates what exists from what is not yet available", () => {
  const adr = read("docs/adr/0006-npm-with-trusted-publishing.md");
  assert.match(adr, /^- Status: .*not yet available/m);
  assert.match(adr, /^## What exists now$/m);
  assert.match(adr, /^## Not yet available$/m);
});

test("0.3.x is supported until 1.0.0 is released, in the security policy and the ADR", () => {
  assert.match(read("SECURITY.md"), /0\.3\.x receives security fixes until 1\.0\.0 is released/);
  assert.match(
    read("docs/adr/0006-npm-with-trusted-publishing.md"),
    /0\.3\.x is supported until 1\.0\.0 is released/,
  );
});

test("the changelog's unreleased section has an upgrade block that covers what adopters must act on", () => {
  const unreleased = read("CHANGELOG.md").split(/^## v\d/m)[0];
  const block = unreleased.split("### Upgrading from 0.3.x")[1]?.split(/^### /m)[0] || "";
  for (const needle of [
    "@uniformchicago/design",
    "compat.css",
    "renames.json",
    "data-u-calculator",
    "nearest ancestor",
    "scripts/brand.mjs",
    "3:1",
    "1rem",
    "1.1",
    "UniformCalculator",
    "validation.failed",
    "format.notApplicable",
    "format.unknown",
    "uniform:submit-error",
    "read-only",
  ])
    assert.ok(block.includes(needle), `upgrade block mentions ${needle}`);
});

test("the README describes the theme as following the device and lists the CI jobs that exist", () => {
  const readme = read("README.md");
  assert.doesNotMatch(readme, /dark by default/i);
  assert.match(readme, /follows the device/);
  assert.match(readme, /CHANGELOG\.md/);
  assert.match(readme, /update:check/);
  assert.doesNotMatch(readme, /v0\.3\.3|#v0\.3\.3/);
  const jobs = [
    ...read(".github/workflows/ci.yml")
      .split(/^jobs:$/m)[1]
      .matchAll(/^ {2}([a-z0-9-]+):$/gm),
  ].map((m) => m[1]);
  assert.ok(jobs.length >= 3);
  for (const job of jobs) assert.ok(readme.includes(`**${job}**`), `README names the ${job} job`);
});

test("every path the README calls public API exists in dist and is reachable through the exports map", () => {
  const pkg = JSON.parse(read("package.json"));
  assert.equal(pkg.exports["./*"], "./dist/*");
  const section = read("README.md").split("paths are public API")[1].split("\n\n")[1];
  const listed = [...section.matchAll(/`([^`]+)`/g)].map((m) => m[1]);
  assert.ok(listed.length > 30);
  for (const path of listed) {
    if (path.includes("<")) continue; // <brand>.css
    if (path.includes("*")) {
      const dir = path.split("/*")[0];
      const rest = path.slice(dir.length + 2);
      assert.ok(existsSync(`${root}/dist/${dir}`), `dist/${dir}`);
      if (rest.startsWith("."))
        assert.ok(
          readdirSync(`${root}/dist/${dir}`).some((f) => f.endsWith(rest)),
          path,
        );
    } else assert.ok(existsSync(`${root}/dist/${path}`), `dist/${path}`);
  }
});

test("the license expression covers the brand marks and LICENSE carries their text", () => {
  const pkg = JSON.parse(read("package.json"));
  assert.equal(pkg.license, "Apache-2.0 AND OFL-1.1 AND LicenseRef-Uniform-Brand");
  const license = read("LICENSE");
  assert.match(license, /^LicenseRef-Uniform-Brand$/m);
  assert.ok(license.includes(read("LICENSE-BRAND").trim()));
  assert.ok(pkg.files.includes("LICENSE-BRAND"));
});
