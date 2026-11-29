import { test, expect } from "@playwright/test";

// The application shell shows the wordmark drawn for the mode it sits in. The choice rides the same inherited
// mode switches as the color roles, so the nearest data-u-theme ancestor wins in either nesting order, and a
// page that sets nothing follows the device (it used to show the dark mark on a light device).
const brand = `
<a class="u-app__brand" href="#" aria-label="Brand" id="LABEL">
  <img class="u-app__brand-dark" src="/dist/svg/uniform-wordmark-on-dark.svg" width="136" height="30" alt="Dark mark" />
  <img class="u-app__brand-light" src="/dist/svg/uniform-wordmark-color.svg" width="136" height="30" alt="Light mark" />
</a>`;
const at = (id) => brand.replace("LABEL", id);

const open = async (page, body) => {
  await page.goto("/dist/vars.css"); // any same-origin file: the page content is set below
  await page.setContent(
    `<!doctype html><html lang="en"><head><link rel="stylesheet" href="/dist/design.css" /></head>` +
      `<body class="u-root">${body}</body></html>`,
    { waitUntil: "load" },
  );
};
// Which wordmark a person can see inside the brand link with this id.
const shown = (page, id) =>
  page.evaluate((id) => {
    const link = document.getElementById(id);
    return [...link.querySelectorAll("img")]
      .filter((img) => getComputedStyle(img).display !== "none")
      .map((img) => img.className.replace("u-app__brand-", ""));
  }, id);

for (const device of ["light", "dark"])
  test(`a page that sets no mode shows the ${device} mark on a ${device} device`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: device });
    await open(page, at("plain"));
    expect(await shown(page, "plain")).toEqual([device]);
  });

for (const [outer, inner] of [
  ["light", "dark"],
  ["dark", "light"],
])
  for (const device of ["light", "dark"])
    test(`nested: ${outer} > ${inner} shows the ${inner} mark on a ${device} device`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: device });
      await open(
        page,
        `<div data-u-theme="${outer}">${at("outer")}<div data-u-theme="${inner}">${at("inner")}` +
          `<section>${at("deep")}</section></div></div>`,
      );
      expect(await shown(page, "outer")).toEqual([outer]);
      expect(await shown(page, "inner")).toEqual([inner]);
      expect(await shown(page, "deep")).toEqual([inner]);
    });

test("a mode set on the brand link's own parent wins over the device and the page", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await open(page, `<div data-u-theme="light">${at("own")}</div>`);
  expect(await shown(page, "own")).toEqual(["light"]);
});
