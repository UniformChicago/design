# Code examples (code-block)

> Present selectable source or a command with optional copy actions and manual-copy recovery.

Component. Maturity: preview. Introduced: 1.0.0. Module: site.

## Use when

You show source code or a command for someone to inspect and copy.

## Use instead

- `type` when code is a short inline fragment in a sentence.

## Where it lives

Documentation examples, install commands and source snippets beside reusable components.

## What it balances

- Source must stay exact while the frame fits narrow containers.
- Copy is convenient, but source remains reachable when permission or JavaScript is unavailable.

## Contains

`button`

## When not to use it

- For editable source: use a labelled textarea or editor.
- For executing code or commands.

## States

- default
- command
- wrapped
- copy success
- copy failure

## Requirements

- Use native pre/code, tabindex=0 and an accessible name on each scrolling pre. Keep source text escaped; decoration must not alter its textContent.
- u-code-block__bar holds a language/title and optional actions; u-code-block__caption explains prerequisites. --command is one scrolling line, --wrap explicitly wraps source, --joined is flush inside another frame.
- Copy is optional. A button with data-u-copy="source-id" is hidden until UniformInteractions.mount(document). Use a u-code-block__copy-label span for text feedback, or the kit copy icon. Without scripts the source remains selectable.
- UniformInteractions.copyCode(button, sourceElementOrText, options) returns Promise<boolean>. options supports status (live region), locale, strings and valid() for an owning application revision. Textareas copy their value; other elements copy textContent. The API opens enclosing details and selects the source if clipboard and legacy copy fail.
- Disposing a mounted copy action cancels its feedback and ignores pending completions. Repeated activation replaces prior feedback; changed source ignores stale completion.

## Customization

- --u-code-block-pad: content inset
- --u-code-block-max-block: optional scroll height
- u-code-block--command, --wrap and --joined

## Dependencies

- design.css
- behaviors/core.js (optional)
- behaviors/code-block.js (optional)

## Limitations

- Read-only source, not a syntax highlighter, editor or command runner.
- Caller-owned syntax colors must preserve contrast; clipboard permission depends on the browser.
- No screen-reader or real-device verification recorded.

## Classes

- `u-stack`
- `u-code-block`
- `u-code-block__bar`
- `u-button`
- `u-button--quiet`
- `u-code-block__copy`
- `u-code-block__copy-label`
- `u-code-block__caption`
- `u-code-block--command`

## Example markup

Read `dist/catalog/code-block.markup.html` from the same installed kit, or request `get_component` with `{ id: "code-block", detail: "full" }`. Load the example only when implementing this entry.
