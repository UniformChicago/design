import { readFileSync } from "node:fs";
import { openKitPage } from "./kit-page.mjs";

// The controls family's documented examples (site/examples/<name>.html), with the icon sprite path made
// absolute so the test server finds it. Tests run on the same markup the docs and the catalog ship.
export const example = (name) =>
  readFileSync(new URL(`../../site/examples/${name}.html`, import.meta.url), "utf8").replaceAll(
    '"dist/',
    '"/dist/',
  );

export const CONTROL_EXAMPLES = [
  "buttons",
  "segmented",
  "choice",
  "switch",
  "forms",
  "select",
  "sliders",
  "date",
  "file",
  "search",
  "combobox",
];

// A same-origin page with the kit's stylesheets and the scripts the controls use, mounted unless asked not to.
export async function openControls(
  page,
  { body, html = 'lang="en"', mount = true, options = {}, stylesheets = ["design.css", "widgets.css"] },
) {
  await openKitPage(page, {
    body,
    htmlAttributes: html,
    stylesheets,
    // A phone page: the viewport meta keeps mobile emulation at device width instead of a zoomed-out 980px.
    scripts: [
      '<meta name="viewport" content="width=device-width, initial-scale=1" />',
      "strings.js",
      "format.js",
      "interactions.js",
    ],
  });
  if (mount)
    await page.evaluate((options) => {
      window.__dispose = UniformInteractions.mount(document, options);
    }, options);
}

// The color of a role token as the browser resolves it, for comparing with computed styles.
export const roleColor = (page, name) =>
  page.evaluate((name) => {
    const probe = document.createElement("i");
    probe.style.color = `var(${name})`;
    document.body.append(probe);
    const color = getComputedStyle(probe).color;
    probe.remove();
    return color;
  }, name);
