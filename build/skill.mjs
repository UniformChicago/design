// The Agent Skill and the adopter instructions snippet, generated from the built catalog so they cannot drift:
//   skills/uniform-design/SKILL.md            the entry point (open SKILL.md format: name + description)
//   skills/uniform-design/references/**       one file per component, pattern and foundation, plus rules and tokens
//   docs/agents-snippet.md                    a block adopters paste into their own AGENTS.md
// skillFiles() is deterministic: the same catalog and files give the same bytes. build/build.mjs writes the
// result (or, with --check, compares it with the working tree). Output is formatted with the repository's
// Prettier configuration so `prettier --check .` accepts it.
import { format, resolveConfig } from "prettier";
import { mcpTools } from "../mcp/tools.mjs";
import { startMarkdown, verifyMarkdown } from "./agent-guide.mjs";

export const SKILL_DIR = "skills/uniform-design";
export const SNIPPET_PATH = "docs/agents-snippet.md";
const PACKAGE = "@uniformchicago/design";

const list = (items) => items.map((x) => `- ${x}`).join("\n");
const oneLine = (text) => text.replace(/\s+/g, " ").trim();
const toolNames = mcpTools.map((t) => `\`${t.name}\``).join(", ");

function skillMd({ catalog }) {
  const link = (kind, item) =>
    `- [\`${item.id}\`](references/${kind}/${item.id}.md): ${oneLine(item.purpose)}`;
  return `---
name: uniform-design
description: Build web pages and application screens with the Uniform Design kit, a plain-CSS system of u-* components, patterns and --u-* tokens. Use when creating or changing UI in a project that uses ${PACKAGE}, when choosing a component or pattern, when checking markup against the kit, or when generating a brand theme.
license: Apache-2.0
metadata:
  package: "${PACKAGE}"
  catalog-version: "${catalog.version}"
---

# Uniform Design

Uniform Design is plain CSS: \`u-*\` classes, \`--u-*\` tokens and native HTML. Components work without JavaScript and under a strict content security policy. Every component and pattern is a contract in the catalog with exact markup, so build from the contract and do not invent class names.

${startMarkdown(catalog)}

## Workflow

1. **Find the closest recipe.** Search the catalog (\`list_design\` with a query, or the lists below). Prefer a pattern: \`get_recipe\` returns the pattern, its components, dependencies, rules and verification in one call.
2. **Use the markup as given.** Copy the entry's markup, replace the content and ids, and keep the roles, states and ARIA. Do not rename classes or restructure the elements.
3. **Load only the stylesheets the entry lists.** \`design.css\` covers core, app and site; widgets and map are separate modules. Add a script only when the entry says it needs one, and mount it from an external file.
4. **Tokens only.** Every color, size, radius and duration comes from a \`--u-*\` custom property. Never write a hex value or a literal color. Meaning colors (focus, success, warning, danger, info, charts) belong to the system; a brand never sets them.
5. **Strings are drop-in.** Kit scripts take their text from the string catalog (\`UniformStrings\`). Do not hard-code user-visible text in scripts; format numbers, currency and dates with \`Intl\` or \`UniformFormat\`. Markup text is yours.
6. **State lives in ARIA or \`data-u-state\`,** never in a class. Use \`textContent\` for user-controlled values.
7. **Validate.** Follow Verify your page below: \`design lint\` and \`design doctor\` on the files you wrote, or \`validate_markup\` and \`doctor\` through MCP. Fix every finding using the rule and line it returns. These are bounded static checks; they are not an accessibility audit.
8. **Theme with the function, not by hand.** For a brand, call \`generate_theme\` (or \`createTheme\` from \`${PACKAGE}/theme\`). It solves every role pair to the contrast policy and returns the stylesheet, a report and a share state. Never edit generated brand files or hard-code brand colors.

${verifyMarkdown()}

## Tools

When the MCP server is connected (from a checkout of the kit: \`node /path/to/design/mcp/stdio.mjs\`; \`npx -y ${PACKAGE} mcp\` works once the package is published), these read-only tools are available: ${toolNames}. Without it, read the files under [references/](references/rules.md) and \`dist/catalog/index.json\` in the installed package. Load only the selected \`dist/catalog/<id>.json\` contract, then \`dist/catalog/<id>.markup.html\` for markup.

## Rules

${list(catalog.rules)}

Details, attributes and the verification statement: [references/rules.md](references/rules.md). Token names: [references/tokens.md](references/tokens.md).

## Components

${catalog.components.map((i) => link("components", i)).join("\n")}

## Patterns

${catalog.patterns.map((i) => link("patterns", i)).join("\n")}

## Foundations

${catalog.foundations.map((i) => link("foundations", i)).join("\n")}

Components and patterns are previews unless an entry says otherwise. Do not describe a preview as certified or stable.
`;
}

function rulesMd({ catalog }) {
  const attrs = Object.entries(catalog.attributes)
    .filter(([name]) => name.startsWith("data-u-"))
    .map(([name, values]) => `- \`${name}\`: ${values.map((v) => `\`${v}\``).join(", ")}`);
  const verification = Object.entries(catalog.verification).map(([name, text]) => `- ${name}: ${text}`);
  return `# Rules

${list(catalog.rules)}

## Theme and state attributes

Each works on \`<html>\` or any element and applies to everything inside it. The nearest value wins.

${attrs.join("\n")}

## Verification

${verification.join("\n")}
`;
}

function tokensMd({ catalog }) {
  const groups = new Map();
  for (const name of catalog.customProperties) {
    const group = name.split("-")[3] ?? name;
    groups.set(group, [...(groups.get(group) ?? []), name]);
  }
  const rows = [...groups].map(
    ([group, names]) => `## ${group}\n\n${names.map((n) => `\`${n}\``).join(", ")}`,
  );
  return `# Tokens

Every value comes from one of these custom properties. Read their values for each brand and mode with \`get_tokens\`, \`dist/tokens.js\` or \`dist/tokens/\`. Do not copy a resolved value into your code.

${rows.join("\n\n")}
`;
}

function snippetMd({ catalog }) {
  const block = `## Uniform Design

This project builds its interface with Uniform Design (\`${PACKAGE}\`), a plain-CSS kit. Follow the catalog; do not invent \`u-*\` class names or tokens.

- Start from a catalog pattern or component and use its markup as given. Replace content and ids; keep roles, states and ARIA.
- Look entries up with the \`uniform-design\` MCP server (from a checkout of the kit: \`node /path/to/design/mcp/stdio.mjs\`; \`npx -y ${PACKAGE} mcp\` works once the package is published) or the \`uniform-design\` skill: ${toolNames}.
- Load only the stylesheets and scripts an entry lists. Mount scripts from external files.
- Check every page you write with \`validate_markup\`, and the files you changed with \`doctor\`. Fix each finding before you finish.
- For a brand theme use \`generate_theme\`; never hand-edit generated brand files.

Rules from the catalog:

${list(catalog.rules)}`;
  return `# AGENTS.md snippet

Paste the block below into the \`AGENTS.md\` (or \`CLAUDE.md\`) of a project that uses Uniform Design. It is generated from the catalog, so copy it again after you upgrade the package. This repository's own \`AGENTS.md\` is for contributors to the kit and is not meant to be copied.

\`\`\`markdown
${block}
\`\`\`
`;
}

export async function skillFiles({ catalog, files, root }) {
  const out = new Map();
  const config = (await resolveConfig(`${root}/x.md`)) ?? {};
  const tidy = (text) => format(text, { ...config, parser: "markdown" });
  out.set(`${SKILL_DIR}/SKILL.md`, await tidy(skillMd({ catalog })));
  out.set(`${SKILL_DIR}/references/rules.md`, await tidy(rulesMd({ catalog })));
  out.set(`${SKILL_DIR}/references/tokens.md`, await tidy(tokensMd({ catalog })));
  for (const kind of ["components", "patterns", "foundations"])
    for (const item of catalog[kind]) {
      const source = files.get(`llms/${kind}/${item.id}.md`);
      if (!source) throw new Error(`skill: no generated text for ${kind}/${item.id}`);
      out.set(`${SKILL_DIR}/references/${kind}/${item.id}.md`, await tidy(source.toString("utf8")));
    }
  out.set(SNIPPET_PATH, await tidy(snippetMd({ catalog })));
  return out;
}
