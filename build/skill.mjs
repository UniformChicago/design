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
  return `---
name: uniform-design
description: Build and validate interfaces with Uniform Design. Use when a project uses ${PACKAGE} and needs component selection, exact markup, behavior setup or a brand theme.
license: Apache-2.0
metadata:
  package: "${PACKAGE}"
  catalog-version: "${catalog.version}"
---

# Uniform Design

Build from the project's pinned catalog: native HTML, \`u-*\` classes and \`--u-*\` tokens. Keep required structure, ARIA and state hooks; compose around them. Read each entry's no-JavaScript and maturity limits rather than assuming every interaction works without scripts.

## Start a page

Read [setup](references/setup.md) for installation, stylesheet selection and a complete runnable page. Find the installed kit's \`dist/catalog/index.json\` or use the [reference index](references/catalog.md). Read only the selected contract; load its example markup when implementing.

1. Choose a component or pattern by its use/avoid guidance, states and dependencies.
2. Adapt content and IDs while preserving the documented interaction contract. Mount required behaviors from external files; dispose them when their view is removed.
3. Use semantic tokens. Generate a brand with \`generate_theme\` or \`createTheme\` from \`${PACKAGE}/theme\`; preserve system-owned status and focus roles.
4. Keep script strings replaceable. Use \`UniformStrings\` for kit text and \`Intl\` or \`UniformFormat\` for formatting. App content belongs to the adopter.
5. Validate the page, its dependencies and relevant states. Distinguish static checks from rendered and interaction evidence.

## Verify your page

Read [verification](references/verification.md) for CLI commands, MCP equivalents and evidence limits. Run the relevant checks and disclose blocked verification. A preview is not a stability or accessibility certification.

## Tools and references

When connected, MCP provides ${toolNames}. Start with bounded discovery and contract summaries; request \`get_recipe\` or full detail only for the chosen example. MCP is optional: the installed catalog and references supply the same contracts.

From a checkout: \`node /path/to/design/mcp/stdio.mjs\`. \`npx -y ${PACKAGE} mcp\` works once the package is published.

- [Reference index](references/catalog.md): components, patterns and foundations.
- [Rules](references/rules.md): state/theme attributes and verification policy.
- [Tokens](references/tokens.md): available names; resolve values from the installed theme.

## Required conventions

${list(catalog.rules)}
`;
}

function catalogMd({ catalog }) {
  const link = (kind, item) => `- [\`${item.id}\`](${kind}/${item.id}.md): ${oneLine(item.purpose)}`;
  return [
    "# Reference index",
    "Choose an entry by purpose, then read its contract. Load markup only when implementing.",
    ...["components", "patterns", "foundations"].map(
      (kind) =>
        `## ${kind[0].toUpperCase() + kind.slice(1)}\n\n${catalog[kind].map((item) => link(kind, item)).join("\n")}`,
    ),
  ].join("\n\n");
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
  out.set(`${SKILL_DIR}/references/catalog.md`, await tidy(catalogMd({ catalog })));
  out.set(
    `${SKILL_DIR}/references/setup.md`,
    await tidy(
      `# Setup\n\nLocate the project's installed or pinned kit first. Paths below are relative to that package, not the app's distribution folder. Use the same version for contracts, CSS, scripts and examples. A sibling checkout is not automatically the installed version.\n\n${startMarkdown(catalog)}`,
    ),
  );
  out.set(`${SKILL_DIR}/references/verification.md`, await tidy(verifyMarkdown()));
  out.set(`${SKILL_DIR}/references/rules.md`, await tidy(rulesMd({ catalog })));
  out.set(`${SKILL_DIR}/references/tokens.md`, await tidy(tokensMd({ catalog })));
  for (const kind of ["components", "patterns", "foundations"])
    for (const item of catalog[kind]) {
      const source = files.get(`llms/${kind}/${item.id}.md`);
      if (!source) throw new Error(`skill: no generated text for ${kind}/${item.id}`);
      const text = source.toString("utf8");
      const marker = text.indexOf("\n## Markup\n");
      const contract = marker < 0 ? text : text.slice(0, marker);
      const markup =
        marker < 0
          ? ""
          : `\n\n## Example markup\n\nRead \`dist/catalog/${item.id}.markup.html\` from the same installed kit, or request \`${kind === "patterns" ? "get_pattern" : "get_component"}\` with \`{ id: "${item.id}", detail: "full" }\`. Load the example only when implementing this entry.\n`;
      out.set(`${SKILL_DIR}/references/${kind}/${item.id}.md`, await tidy(contract + markup));
    }
  out.set(SNIPPET_PATH, await tidy(snippetMd({ catalog })));
  return out;
}
