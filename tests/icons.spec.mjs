import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { readPng } from "./support/png.mjs";

const manifest = JSON.parse(readFileSync(new URL("../dist/icons.json", import.meta.url), "utf8"));
const names = manifest.icons.map((icon) => icon.name);

// Every icon at 16, 20 and 24, in both themes and in forced colors: it paints, the page raises no CSP
// violation (the page is served under a strict policy), and each size draws at its own width.
const cases = [
  ["light", { colorScheme: "light" }],
  ["dark", { colorScheme: "dark" }],
  ["forced-colors", { colorScheme: "light", forcedColors: "active" }],
];

// True once `needed` pixels in the box differ from the pixel just outside its top-left corner.
function painted(png, scale, { x, y, size }, needed = 6) {
  const outside = png
    .pixel(Math.max(0, Math.floor(x * scale) - 1), Math.max(0, Math.floor(y * scale) - 1))
    .join();
  let n = 0;
  for (let py = Math.floor(y * scale); py < Math.ceil((y + size) * scale); py++)
    for (let px = Math.floor(x * scale); px < Math.ceil((x + size) * scale); px++)
      if (png.pixel(px, py).join() !== outside && ++n >= needed) return true;
  return false;
}

for (const [name, media] of cases)
  test(`every icon paints at 16, 20 and 24 (${name}) with no CSP violation`, async ({ page }) => {
    test.setTimeout(180_000);
    const violations = [];
    page.on("console", (m) => /Content Security Policy/i.test(m.text()) && violations.push(m.text()));
    await page.route("**/dist/icons.html", async (route) => {
      const response = await route.fetch();
      await route.fulfill({
        response,
        headers: {
          ...response.headers(),
          "content-security-policy":
            "default-src 'none'; style-src 'self'; font-src 'self'; img-src 'self'; base-uri 'none'; form-action 'none'",
        },
      });
    });
    await page.emulateMedia(media);
    await page.goto("/dist/icons.html");
    await expect(page.locator("tr[data-icon]")).toHaveCount(names.length);
    // Playwright's screenshots inject their own style, which a strict policy refuses in WebKit, so the
    // violations of the page itself are read before the first one.
    const fromPage = [...violations];

    // One viewport screenshot per screenful of rows; each icon is read only inside its own 16, 20 or 24 box.
    const empty = [];
    const total = names.length;
    for (let first = 0; first < total;) {
      const { boxes, next, scale } = await page.evaluate(
        ({ first }) => {
          const rows = [...document.querySelectorAll("tr[data-icon]")];
          rows[first].scrollIntoView({ block: "start" });
          const boxes = [];
          let next = first;
          for (; next < rows.length; next++) {
            const r = rows[next].getBoundingClientRect();
            if (r.bottom > innerHeight && next > first) break;
            [...rows[next].querySelectorAll("svg")].forEach((svg, i) => {
              const b = svg.getBoundingClientRect();
              boxes.push({
                id: rows[next].dataset.icon,
                size: [16, 20, 24][i],
                x: b.left,
                y: b.top,
                w: b.width,
              });
            });
          }
          return { boxes, next, scale: 0 };
        },
        { first },
      );
      const png = readPng(await page.screenshot());
      const dpr = png.width / (await page.evaluate(() => innerWidth));
      for (const box of boxes) {
        expect(Math.round(box.w), `${box.id} at ${box.size}`).toBe(box.size);
        if (!painted(png, dpr || scale, box)) empty.push(`${box.id}@${box.size}`);
      }
      first = next;
    }
    expect(empty).toEqual([]);
    expect(fromPage).toEqual([]);
  });

test("a Lucide or status icon renders 1.5, 1.75 and 2 px strokes at 16, 20 and 24", async ({ page }) => {
  await page.goto("/dist/icons.html");
  const rendered = await page.evaluate(() =>
    ["house", "status-warning"].map((id) =>
      [...document.querySelectorAll(`tr[data-icon="${id}"] svg`)].map((svg) => {
        const scale = svg.getBoundingClientRect().width / 24; // these symbols are drawn on the 24 grid
        return parseFloat(getComputedStyle(svg).strokeWidth) * scale;
      }),
    ),
  );
  for (const widths of rendered) widths.forEach((w, i) => expect(w).toBeCloseTo([1.5, 1.75, 2][i], 2));
});

test("a custom glyph's 16 and 20 symbols are the drawings made for those sizes", async ({ page }) => {
  await page.goto("/dist/icons.html");
  const hrefs = await page.evaluate(() =>
    [...document.querySelectorAll('tr[data-icon="listing-sold"] use')].map((u) => u.getAttribute("href")),
  );
  expect(hrefs).toEqual([
    "icons.svg#u-icon-listing-sold-16",
    "icons.svg#u-icon-listing-sold-20",
    "icons.svg#u-icon-listing-sold",
  ]);
});

test("a directional icon is mirrored in right-to-left text and a plain one is not", async ({ page }) => {
  await page.goto("/dist/icons.html");
  const transform = (dir, id) =>
    page.evaluate(
      ([dir, id]) => {
        document.documentElement.dir = dir;
        const svg = document.querySelector(`tr[data-icon="${id}"] svg.u-icon--24`);
        return getComputedStyle(svg).transform;
      },
      [dir, id],
    );
  expect(await transform("ltr", "arrow-left")).toBe("none");
  expect(await transform("rtl", "arrow-left")).toBe("matrix(-1, 0, 0, 1, 0, 0)");
  expect(await transform("rtl", "house")).toBe("none");
});
