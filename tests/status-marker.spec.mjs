import { test, expect } from "@playwright/test";
import { readdirSync, readFileSync } from "node:fs";
import { openData, example } from "./support/data.mjs";
import { capture, readPng } from "./support/png.mjs";

// The status marker: one line-icon drawing (a clip-path polygon, theme.css) used by .u-status, the status
// tag, the callout and the failed-request heading. These checks read the pixels. The ink's centroid, the
// weighted mean position of the drawn pixels, must sit on the marker's optical center: a text glyph's ink is
// not centered in its box (a check mark sits right-heavy), so the polygons are placed by their centroid. They
// also check that every host on the kit's pages draws the same shape per status, and the marker's contrast on
// the tag surface in every brand, mode and contrast level.
test.use({ deviceScaleFactor: 4 });

const ROLES = ["success", "warning", "danger", "info"];
const TAG = { success: "ok", warning: "warn", danger: "danger", info: "info" };
const CALLOUT = { success: "--success", warning: "--warning", danger: "--danger", info: "" };
// Where each marker's ink centroid should sit, as a fraction of its box. The triangle's centroid sits
// two thirds down its height, so it is drawn 1.6 units (of 20) up and ends 0.6 units below the center
// (0.53) instead of 2.2 (0.61); the other three are symmetric about the center.
const OPTICAL = { success: [0.5, 0.5], warning: [0.5, 0.528], danger: [0.5, 0.5], info: [0.5, 0.5] };
// Half a pixel, or 3% of the marker where that is larger: a straight edge on the box boundary is snapped to the
// device pixel grid by the browser, which moves the measured centroid by a fraction of a pixel (0.6px at 24px).
const tolerance = (size) => Math.max(0.5, size * 0.03);

const hosts = `
  ${ROLES.map((r) => `<p><span id="status-${r}" class="u-status" data-u-status="${r}" aria-hidden="true"></span></p>`).join("")}
  ${ROLES.map((r) => `<p><span id="tag-${r}" class="u-tag u-tag--${TAG[r]}">${r}</span></p>`).join("")}
  ${ROLES.map((r) => `<p id="callout-${r}" class="u-callout${CALLOUT[r] ? ` u-callout${CALLOUT[r]}` : ""}"><strong>${r}</strong></p>`).join("")}
  <div class="u-empty u-empty--failure"><h2 class="u-heading">Failed</h2></div>`;

// Runs in the page: the marker's box in CSS pixels, and its fill.
function markerBox(id) {
  const el = document.getElementById(id);
  const mark = getComputedStyle(el, "::before");
  const style = getComputedStyle(el);
  const rect = el.getBoundingClientRect();
  const size = parseFloat(mark.width);
  let x;
  let y;
  if (mark.position === "absolute") {
    x = rect.left + parseFloat(style.borderLeftWidth) + parseFloat(mark.left);
    y = rect.top + parseFloat(style.borderTopWidth) + parseFloat(mark.top);
  } else if (el.classList.contains("u-status")) {
    x = rect.left;
    y = rect.top;
  } else if (el.classList.contains("u-tag")) {
    x = rect.left + parseFloat(style.borderLeftWidth) + parseFloat(style.paddingLeft);
    y = rect.top + (rect.height - size) / 2;
  }
  return { x, y, size, fill: mark.backgroundColor };
}

const parse = (css) =>
  css
    .match(/[\d.]+/g)
    .slice(0, 3)
    .map(Number);

// Ink centroid of the pixels in a screenshot of the marker's box (with 2px of margin), by coverage: how far
// each pixel lies from the surrounding background toward the marker color.
function centroid(png, margin, scale, fill) {
  const fg = parse(fill).map((v) => v / 255);
  const bg = png.pixel(0, 0);
  const span = fg.map((v, i) => v - bg[i]);
  const norm = span.reduce((sum, v) => sum + v * v, 0);
  let total = 0;
  let sx = 0;
  let sy = 0;
  for (let y = 0; y < png.height; y++)
    for (let x = 0; x < png.width; x++) {
      const p = png.pixel(x, y);
      const t = Math.min(1, Math.max(0, p.reduce((sum, v, i) => sum + (v - bg[i]) * span[i], 0) / norm));
      total += t;
      sx += t * (x + 0.5);
      sy += t * (y + 0.5);
    }
  return { x: sx / total / scale - margin, y: sy / total / scale - margin, ink: total / scale / scale };
}

for (const theme of ["light", "dark"])
  test(`each marker's ink is centered on its optical center (${theme})`, async ({ page }, info) => {
    await page.setViewportSize({ width: 600, height: 1800 });
    await openData(page, hosts, { theme });
    // Room around the first marker so its screenshot margin stays on the page.
    await page.evaluate(() => {
      document.body.style.padding = "16px";
      document.head.insertAdjacentHTML("beforeend", "<style>p, .u-empty { margin-block: 24px }</style>");
    });
    const report = [];
    for (const host of ["status", "tag", "callout"])
      for (const role of ROLES) {
        const box = await page.evaluate(markerBox, `${host}-${role}`);
        // A whole-pixel clip around the box: WebKit and Firefox round a fractional clip, so the marker's
        // place in the shot is its offset from the clip origin, not a fixed margin.
        const x0 = Math.floor(box.x) - 3;
        const y0 = Math.floor(box.y) - 3;
        const width = Math.ceil(box.x + box.size) + 3 - x0;
        const height = Math.ceil(box.y + box.size) + 3 - y0;
        const shot = await capture(page, { clip: { x: x0, y: y0, width, height } });
        const png = readPng(shot);
        const raw = centroid(png, 0, png.width / width, box.fill);
        const c = { ...raw, x: raw.x - (box.x - x0), y: raw.y - (box.y - y0) };
        const want = OPTICAL[role].map((f) => f * box.size);
        const dx = c.x - want[0];
        const dy = c.y - want[1];
        report.push(
          `${theme} ${host}-${role}: size ${box.size}px, offset ${dx.toFixed(2)}, ${dy.toFixed(2)}px`,
        );
        // The marker is drawn: a 2px stroke at 20px, so about a fifth of the box is ink.
        expect(c.ink, `${host}-${role} ink`).toBeGreaterThan(box.size * box.size * 0.08);
        expect(Math.abs(dx), `${host}-${role} x offset ${dx}`).toBeLessThanOrEqual(tolerance(box.size));
        expect(Math.abs(dy), `${host}-${role} y offset ${dy}`).toBeLessThanOrEqual(tolerance(box.size));
        // And no more than 6% of the marker off the box center, so alignment with text stays honest.
        expect(Math.abs(c.y - box.size / 2)).toBeLessThanOrEqual(box.size * 0.06);
      }
    // (The failed-request heading shares the rule; the drift scan below checks it draws the same shape.)
    info.annotations.push({ type: "offsets", description: report.join("\n") });
    console.log(report.join("\n"));
  });

// Drift: every host on the kit's pages draws the same polygon per status, in the status color, with no text.
const PAGES = {
  tags: () => readFileSync(new URL("../site/examples/tags.html", import.meta.url), "utf8"),
  callouts: () => readFileSync(new URL("../site/examples/callouts.html", import.meta.url), "utf8"),
  empty: () => readFileSync(new URL("../site/examples/empty.html", import.meta.url), "utf8"),
  matrix: () => example("matrix"),
  table: () => example("table"),
  review: () => example("review"),
  activity: () => example("activity"),
};

for (const [name, body] of Object.entries(PAGES))
  test(`every status marker on the ${name} example is the shared drawing`, async ({ page }) => {
    await openData(page, body() + hosts);
    const found = await page.evaluate(() => {
      const probe = (role) => {
        const el = document.getElementById(`status-${role}`);
        const mark = getComputedStyle(el, "::before");
        return { clip: mark.clipPath, fill: mark.backgroundColor };
      };
      const roles = Object.fromEntries(["success", "warning", "danger", "info"].map((r) => [r, probe(r)]));
      const roleOf = (el) => {
        const cls = [...el.classList].join(" ");
        if (/u-tag--ok|u-callout--success/.test(cls) || el.dataset.uStatus === "success") return "success";
        if (/u-tag--warn|u-callout--warning/.test(cls) || el.dataset.uStatus === "warning") return "warning";
        if (/u-tag--danger|u-callout--danger|u-empty--failure/.test(cls) || el.dataset.uStatus === "danger")
          return "danger";
        return "info";
      };
      const selector =
        ".u-status, .u-tag--ok, .u-tag--warn, .u-tag--danger, .u-tag--info, .u-callout, .u-empty--failure";
      return [...document.querySelectorAll(selector)].map((el) => {
        const host = el.classList.contains("u-empty--failure")
          ? el.querySelector(".u-heading, .u-section-heading")
          : el;
        const mark = getComputedStyle(host, "::before");
        const role = roleOf(el);
        return {
          who: `${el.className}${el.dataset.uStatus ? ` ${el.dataset.uStatus}` : ""}`,
          role,
          content: mark.content,
          clip: mark.clipPath,
          fill: mark.backgroundColor,
          want: roles[role],
          visible: el.getClientRects().length > 0,
        };
      });
    });
    expect(found.length).toBeGreaterThan(8);
    for (const m of found) {
      expect(m.clip, m.who).toBe(m.want.clip);
      expect(m.fill, m.who).toBe(m.want.fill);
      expect(m.content, m.who).toMatch(/^(""|none|normal)$/);
    }
    // Four roles, four different shapes.
    expect(
      new Set(["success", "warning", "danger", "info"].map((r) => found.find((m) => m.role === r).clip)).size,
    ).toBe(4);
  });

// Contrast: the marker and the edge are UI graphics (3:1) on the tag surface in every brand, mode and contrast
// combination; the registry solves them as text, so they clear the higher bar too.
const brands = readdirSync(new URL("../tokens/brands", import.meta.url)).map((f) => f.replace(/\.json$/, ""));
test("the marker clears 3:1 on the tag surface in every brand, mode and contrast", async ({ page }) => {
  const cells = [];
  for (const brand of brands)
    for (const mode of ["light", "dark"])
      for (const contrast of ["standard", "more"])
        cells.push(
          `<div data-u-brand="${brand}" data-u-theme="${mode}" data-u-contrast="${contrast}" class="u-root">` +
            ROLES.map(
              (r) =>
                `<span class="u-tag u-tag--${TAG[r]}" data-cell="${brand}/${mode}/${contrast}/${r}">${r}</span>`,
            ).join("") +
            `</div>`,
        );
  await openData(page, cells.join(""));
  const results = await page.evaluate(() => {
    const lum = (rgb) => {
      const [r, g, b] = rgb.map((v) => {
        const c = v / 255;
        return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const rgb = (css) =>
      css
        .match(/[\d.]+/g)
        .slice(0, 3)
        .map(Number);
    const ratio = (a, b) => {
      const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
      return (hi + 0.05) / (lo + 0.05);
    };
    return [...document.querySelectorAll("[data-cell]")].map((el) => {
      const tag = getComputedStyle(el);
      const mark = getComputedStyle(el, "::before");
      return {
        cell: el.dataset.cell,
        marker: ratio(rgb(mark.backgroundColor), rgb(tag.backgroundColor)),
        edge: ratio(rgb(tag.borderInlineStartColor), rgb(tag.backgroundColor)),
        label: ratio(rgb(tag.color), rgb(tag.backgroundColor)),
        contrast: el.dataset.cell.split("/")[2],
      };
    });
  });
  expect(results.length).toBe(brands.length * 2 * 2 * 4);
  for (const r of results) {
    expect(r.marker, `${r.cell} marker`).toBeGreaterThanOrEqual(r.contrast === "more" ? 4.5 : 3);
    expect(r.edge, `${r.cell} edge`).toBeGreaterThanOrEqual(r.contrast === "more" ? 4.5 : 3);
    expect(r.label, `${r.cell} label`).toBeGreaterThanOrEqual(r.contrast === "more" ? 7 : 4.5);
  }
});
