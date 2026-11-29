# AGENTS.md snippet

Paste the block below into the `AGENTS.md` (or `CLAUDE.md`) of a project that uses Uniform Design. It is generated from the catalog, so copy it again after you upgrade the package. This repository's own `AGENTS.md` is for contributors to the kit and is not meant to be copied.

```markdown
## Uniform Design

This project builds its interface with Uniform Design (`@uniformchicago/design`), a plain-CSS kit. Follow the catalog; do not invent `u-*` class names or tokens.

- Start from a catalog pattern or component and use its markup as given. Replace content and ids; keep roles, states and ARIA.
- Look entries up with the `uniform-design` MCP server (from a checkout of the kit: `node /path/to/design/mcp/stdio.mjs`; `npx -y @uniformchicago/design mcp` works once the package is published) or the `uniform-design` skill: `list_design`, `get_component`, `get_pattern`, `get_recipe`, `validate_markup`, `get_tokens`, `get_usage_rules`, `generate_theme`, `doctor`.
- Load only the stylesheets and scripts an entry lists. Mount scripts from external files.
- Check every page you write with `validate_markup`, and the files you changed with `doctor`. Fix each finding before you finish.
- For a brand theme use `generate_theme`; never hand-edit generated brand files.

Rules from the catalog:

- Use semantic --u-* variables and documented u-* classes.
- Use the native element that supplies the required semantics.
- Use textContent for user-controlled values.
- Do not assume a preview component is certified or stable.
- Keep application policy and server authorization out of the design package.
- Pages follow the device's light or dark setting; set data-u-theme to force a mode for an element and everything inside it.
- Status uses a meaning role (success, warning, danger, info) with its u-status marker and words, never color alone.
- Use the shared corner policy: components own their shape; custom surfaces use u-corner. Scale nominal radius tokens once through --u-corner-scale before nesting adjustments. Preserve genuine circles and flush edges; use the round or square variants when appropriate.
```
