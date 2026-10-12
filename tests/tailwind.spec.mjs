import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";

// Tailwind v4 output (compiled once with the Tailwind CLI; see the banner) beside the kit. The kit's single
// named layer never merges with Tailwind's theme/base/components/utilities. With the documented order,
// preflight cannot restyle kit components and Tailwind utilities still win over them.
const tailwind = readFileSync(new URL("./fixtures/tailwind-v4.3.3.css", import.meta.url), "utf8");
const ORDER = "@layer theme, base, u, components, utilities;";
const markup = `<button type="button" class="u-button" id="plain">Save</button>
<button type="button" class="u-button p-8" id="utility">Save</button>
<span class="u-tag" id="tag">Active</span><p class="text-red-600" id="text">Text</p>`;
const PROPS = [
  "padding-top",
  "border-top-left-radius",
  "background-color",
  "color",
  "font-weight",
  "font-size",
  "min-height",
];
const read = (page, id) =>
  page.evaluate(
    ([id, props]) =>
      Object.fromEntries(
        props.map((p) => [p, getComputedStyle(document.getElementById(id)).getPropertyValue(p)]),
      ),
    [id, PROPS],
  );

test("the kit coexists with Tailwind v4 under the documented layer order", async ({ page }) => {
  await page.route("**/tailwind.css", (route) => route.fulfill({ contentType: "text/css", body: tailwind }));
  await page.route("**/order.css", (route) => route.fulfill({ contentType: "text/css", body: ORDER }));
  await page.goto("/dist/vars.css"); // any same-origin file: the page content is set below;
  await page.setContent(
    `<!doctype html><html><head><link rel="stylesheet" href="/dist/design.css" /></head><body class="u-root">${markup}</body></html>`,
    { waitUntil: "load" },
  );
  const alone = { plain: await read(page, "plain"), tag: await read(page, "tag") };
  for (const first of ["tailwind", "design"]) {
    const sheets =
      first === "tailwind" ? ["/tailwind.css", "/dist/design.css"] : ["/dist/design.css", "/tailwind.css"];
    await page.setContent(
      `<!doctype html><html><head><link rel="stylesheet" href="/order.css" />${sheets.map((s) => `<link rel="stylesheet" href="${s}" />`).join("")}</head><body class="u-root">${markup}</body></html>`,
      { waitUntil: "load" },
    );
    expect(await read(page, "plain"), `preflight leaves kit buttons alone (${first} first)`).toEqual(
      alone.plain,
    );
    expect(await read(page, "tag"), `preflight leaves kit tags alone (${first} first)`).toEqual(alone.tag);
    expect((await read(page, "utility"))["padding-top"], "a Tailwind utility still wins").toBe("32px");
    expect((await read(page, "text")).color, "Tailwind utilities still apply").not.toBe(alone.plain.color);
    // The kit's layers stay nested under u: Tailwind's base is its own layer.
    expect(
      await page.evaluate(
        () =>
          [...document.styleSheets]
            .flatMap((sheet) => [...sheet.cssRules])
            .filter((rule) => rule.name === "base").length,
      ),
    ).toBeGreaterThan(0);
  }
});

// The shadcn bridge (dist/shadcn/variables.css) beside Tailwind v4 output and the kit: shadcn-style variables
// resolve to Uniform values in each mode, follow a nested theme attribute, and every text pair holds contrast.
const PAIRS = [
  ["foreground", "background"],
  ["card-foreground", "card"],
  ["popover-foreground", "popover"],
  ["primary-foreground", "primary"],
  ["secondary-foreground", "secondary"],
  ["muted-foreground", "muted"],
  ["accent-foreground", "accent"],
  ["sidebar-foreground", "sidebar"],
];
const SAME = [
  ["background", "--u-color-surface"],
  ["card", "--u-color-surface-raised"],
  ["primary", "--u-color-primary"],
  ["destructive", "--u-color-danger"],
  ["ring", "--u-color-focus"],
  ["chart-1", "--u-color-chart-1"],
  ["chart-5", "--u-color-chart-5"],
];
const NAMES = [...new Set([...PAIRS.flat(), ...SAME.map(([n]) => n)])];
const shadcnMarkup = (theme) => `<style>
  .probe { display: block; }
  ${NAMES.map((n) => `#s-${n} { background-color: var(--${n}); }`).join("\n")}
  ${SAME.map(([n, role]) => `#u-${n} { background-color: var(${role}); }`).join("\n")}
</style>
<div id="scope" data-u-theme="${theme}">
  ${NAMES.map((n) => `<i class="probe" id="s-${n}"></i>`).join("")}
  ${SAME.map(([n]) => `<i class="probe" id="u-${n}"></i>`).join("")}
  <div id="nested" data-u-theme="${theme === "dark" ? "light" : "dark"}"><i class="probe" id="n-background"></i></div>
</div>
<p class="text-red-600 p-8" id="tw">Tailwind</p>`;
const rgb = (css) =>
  css
    .match(/[\d.]+/g)
    .slice(0, 3)
    .map(Number);
const lum = (c) => {
  const [r, g, b] = c.map((v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a, b) => {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

for (const theme of ["light", "dark"]) {
  test(`the shadcn bridge renders Uniform values beside Tailwind (${theme})`, async ({ page }) => {
    await page.route("**/tailwind.css", (route) =>
      route.fulfill({ contentType: "text/css", body: tailwind }),
    );
    await page.route("**/order.css", (route) => route.fulfill({ contentType: "text/css", body: ORDER }));
    await page.goto("/dist/vars.css");
    await page.setContent(
      `<!doctype html><html><head><link rel="stylesheet" href="/order.css" /><link rel="stylesheet" href="/tailwind.css" /><link rel="stylesheet" href="/dist/design.css" /><link rel="stylesheet" href="/dist/shadcn/variables.css" /></head><body class="u-root">${shadcnMarkup(theme)}</body></html>`,
      { waitUntil: "load" },
    );
    const bg = (id) =>
      page.evaluate((id) => getComputedStyle(document.getElementById(id)).backgroundColor, id);
    for (const [name] of SAME)
      expect(await bg(`s-${name}`), `${name} is the Uniform role`).toBe(await bg(`u-${name}`));
    for (const [fg, back] of PAIRS)
      expect(
        ratio(rgb(await bg(`s-${fg}`)), rgb(await bg(`s-${back}`))),
        `${fg} on ${back} (${theme})`,
      ).toBeGreaterThanOrEqual(4.5);
    // A nested theme attribute re-resolves the variables for that subtree.
    expect(await bg("n-background")).not.toBe(await bg("s-background"));
    expect((await read(page, "tw"))["padding-top"], "Tailwind utilities still apply").toBe("32px");
  });
}
