---
name: uniform-design
description: Build and validate interfaces with Uniform Design. Use when a project uses @uniformchicago/design and needs component selection, exact markup, behavior setup or a brand theme.
license: Apache-2.0
metadata:
  package: "@uniformchicago/design"
  catalog-version: "0.3.3"
---

# Uniform Design

Build from the project's pinned catalog: native HTML, `u-*` classes and `--u-*` tokens. Keep required structure, ARIA and state hooks; compose around them. Read each entry's no-JavaScript and maturity limits rather than assuming every interaction works without scripts.

## Start a page

Read [setup](references/setup.md) for installation, stylesheet selection and a complete runnable page. Find the installed kit's `dist/catalog/index.json` or use the [reference index](references/catalog.md). Read only the selected contract; load its example markup when implementing.

1. Choose a component or pattern by its use/avoid guidance, states and dependencies.
2. Adapt content and IDs while preserving the documented interaction contract. Mount required behaviors from external files; dispose them when their view is removed.
3. Use semantic tokens. Generate a brand with `generate_theme` or `createTheme` from `@uniformchicago/design/theme`; preserve system-owned status and focus roles.
4. Keep script strings replaceable. Use `UniformStrings` for kit text and `Intl` or `UniformFormat` for formatting. App content belongs to the adopter.
5. Validate the page, its dependencies and relevant states. Distinguish static checks from rendered and interaction evidence.

## Verify your page

Read [verification](references/verification.md) for CLI commands, MCP equivalents and evidence limits. Run the relevant checks and disclose blocked verification. A preview is not a stability or accessibility certification.

## Tools and references

When connected, MCP provides `list_design`, `get_component`, `get_pattern`, `get_recipe`, `validate_markup`, `get_tokens`, `get_usage_rules`, `generate_theme`, `doctor`. Start with bounded discovery and contract summaries; request `get_recipe` or full detail only for the chosen example. MCP is optional: the installed catalog and references supply the same contracts.

From a checkout: `node /path/to/design/mcp/stdio.mjs`. `npx -y @uniformchicago/design mcp` works once the package is published.

- [Reference index](references/catalog.md): components, patterns and foundations.
- [Rules](references/rules.md): state/theme attributes and verification policy.
- [Tokens](references/tokens.md): available names; resolve values from the installed theme.

## Required conventions

- Use semantic --u-* variables and documented u-* classes.
- Use the native element that supplies the required semantics.
- Use textContent for user-controlled values.
- Do not assume a preview component is certified or stable.
- Keep application policy and server authorization out of the design package.
- Pages follow the device's light or dark setting; set data-u-theme to force a mode for an element and everything inside it.
- Status uses a meaning role (success, warning, danger, info) with its u-status marker and words, never color alone.
- Use the shared corner policy: components own their shape; custom surfaces use u-corner. Scale nominal radius tokens once through --u-corner-scale before nesting adjustments. Preserve genuine circles and flush edges; use the round or square variants when appropriate.
