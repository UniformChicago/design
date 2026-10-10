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
