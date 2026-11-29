# Rules

- Use semantic --u-* variables and documented u-* classes.
- Use the native element that supplies the required semantics.
- Use textContent for user-controlled values.
- Do not assume a preview component is certified or stable.
- Keep application policy and server authorization out of the design package.
- Pages follow the device's light or dark setting; set data-u-theme to force a mode for an element and everything inside it.
- Status uses a meaning role (success, warning, danger, info) with its u-status marker and words, never color alone.
- Use the shared corner policy: components own their shape; custom surfaces use u-corner. Scale nominal radius tokens once through --u-corner-scale before nesting adjustments. Preserve genuine circles and flush edges; use the round or square variants when appropriate.

## Theme and state attributes

Each works on `<html>` or any element and applies to everything inside it. The nearest value wins.

- `data-u-theme`: `light`, `dark`
- `data-u-brand`: `neutral`, `uniform`
- `data-u-contrast`: `more`
- `data-u-density`: `comfortable`, `compact`
- `data-u-status`: `success`, `warning`, `danger`, `info`

## Verification

- browser: automated: Playwright on Chromium (desktop, Android), WebKit (desktop, iPhone), Firefox and with scripts off; axe and keyboard checks
- assistiveTechnology: no screen-reader pass recorded
- maturity: preview
- baseline: CSS and native HTML; optional explicitly mounted interactions
