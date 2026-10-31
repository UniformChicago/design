import { test, expect } from "@playwright/test";
import { SITE } from "./support/browser.mjs";

// One page grid for every docs page and tool: the frame (.u-shell-layout) holds blocks that start and end on
// its edges or on the rail's column lines, at a phone, a tablet and a desktop width, in both themes. Sticky and
// fixed surfaces are opaque, and a row of cards is one grid.

const PAGES = {
  home: { path: "/", blocks: ".h-main > [data-h-scene]" },
  components: { path: "/components/", blocks: ".s-layout > .s-side, .s-main > :is(header, div, section)" },
  "docs index": { path: "/docs/", blocks: "main.dp-wide > *" },
  "docs page": { path: "/docs/card/", blocks: ".s-layout > .s-side, .dp-page > *" },
  "theme builder": { path: "/theme/", blocks: ".t-main > :is(h1, p, div, section), .t-layout > *" },
  icons: { path: "/icons/", blocks: ".ip-main > :is(h1, p, section, div, footer)" },
  playground: { path: "/playground/", blocks: "main.g-main > *" },
  agent: { path: "/agent/", blocks: ".s-agent-main > *, .a-layout > *" },
};
const WIDTHS = [390, 768, 1440];
const THEMES = ["light", "dark"];
// Prose and a search field stop at the shared measure, so only their start edge is on a column line.
const TEXT = new Set(["H1", "H2", "H3", "P", "UL", "OL", "FORM"]);

// Left and right column lines of a page: the frame's edges, the rail and its gap.
function lines(frame, rail, gap) {
  return {
    left: [frame.left, frame.left + rail + gap, frame.right - rail],
    right: [frame.right, frame.left + rail, frame.right - rail - gap],
  };
}

for (const [name, { path, blocks }] of Object.entries(PAGES)) {
  for (const width of WIDTHS) {
    for (const scheme of THEMES) {
      test(`${name} at ${width}px, ${scheme}: blocks sit on the page grid`, async ({ page }, info) => {
        test.skip(
          info.project.name !== "desktop" && (width !== 390 || scheme !== "light"),
          "Layout is measured at every width on desktop; other engines check the phone.",
        );
        await page.setViewportSize({ width, height: 900 });
        await page.emulateMedia({ colorScheme: scheme });
        await page.goto(SITE + path);
        await page.waitForLoadState("load");
        const m = await page.evaluate(
          ({ sel }) => {
            const probe = document.createElement("div");
            document.body.append(probe);
            const px = (v) => {
              probe.style.paddingInlineStart = v;
              return parseFloat(getComputedStyle(probe).paddingInlineStart);
            };
            const rail = px("var(--s-rail)");
            const gap = px("var(--s-gap)");
            const gutter = px("var(--s-gutter)");
            const frameWidth = px("var(--s-frame)");
            probe.remove();
            const vw = document.documentElement.clientWidth;
            const left = Math.max(gutter, (vw - frameWidth) / 2 + gutter);
            const inner = { left, right: vw - left };
            const found = [...document.querySelectorAll(sel)]
              .filter((el) => {
                const r = el.getBoundingClientRect();
                return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== "hidden";
              })
              .map((el) => {
                const r = el.getBoundingClientRect();
                return {
                  name: `${el.tagName.toLowerCase()}.${[...el.classList].join(".")}`,
                  tag: el.tagName,
                  left: Math.round(r.left * 10) / 10,
                  right: Math.round(r.right * 10) / 10,
                };
              });
            return { inner, rail, gap, found, scroll: document.documentElement.scrollWidth, vw: innerWidth };
          },
          { sel: blocks },
        );
        expect(m.found.length, "layout selector must match page content").toBeGreaterThan(0);
        const l = lines(m.inner, m.rail, m.gap);
        // The Playground's phone workspace is the preview itself and runs to the viewport's edges.
        if (name === "playground" && width <= 700) {
          l.left.push(0);
          l.right.push(m.vw);
        }
        const off = [];
        for (const b of m.found) {
          if (!l.left.some((x) => Math.abs(x - b.left) <= 1)) off.push(`${b.name} left ${b.left}`);
          if (!TEXT.has(b.tag) && !l.right.some((x) => Math.abs(x - b.right) <= 1))
            off.push(`${b.name} right ${b.right}`);
        }
        expect(off, `edges off the column lines ${JSON.stringify(l)}`).toEqual([]);
        expect(m.scroll, "no horizontal page scroll").toBeLessThanOrEqual(m.vw);
      });
    }
  }
}

const alpha = (css) => {
  const m = css.match(/^rgba?\(([^)]*)\)$/) || css.match(/^color\(srgb ([^)]*)\)$/);
  if (!m) return css === "transparent" ? 0 : 1;
  const parts = m[1].split(/[\s,/]+/).filter(Boolean);
  return parts.length > 3 ? Number(parts[3]) : 1;
};

for (const [name, { path }] of Object.entries(PAGES)) {
  for (const width of [390, 1440]) {
    test(`${name} at ${width}px: every sticky or fixed surface is opaque`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(SITE + path);
      await page.waitForLoadState("load");
      const surfaces = await page.evaluate(() =>
        [...document.querySelectorAll("body *")]
          .filter((el) => {
            const cs = getComputedStyle(el);
            return (
              (cs.position === "sticky" || cs.position === "fixed") &&
              cs.display !== "none" &&
              el.getClientRects().length > 0 &&
              !el.closest("dialog:not([open]), [hidden], .u-sheet, .u-backdrop") &&
              // A decorative backdrop behind the page (the atmosphere canvas) is not a surface over content.
              !(
                el.getAttribute("aria-hidden") === "true" &&
                cs.pointerEvents === "none" &&
                Number(cs.zIndex) < 0
              )
            );
          })
          .map((el) => ({
            name: `${el.tagName.toLowerCase()}.${[...el.classList].join(".")}`,
            bg: getComputedStyle(el).backgroundColor,
            blur: getComputedStyle(el).backdropFilter,
          })),
      );
      expect(surfaces.length, "the page has a sticky surface").toBeGreaterThan(0);
      for (const s of surfaces) expect(alpha(s.bg), `${s.name} background ${s.bg}`).toBe(1);
    });
  }
}

test("the finale's next steps are one grid on the page's edges", async ({ page }) => {
  for (const width of [390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(SITE + "/");
    const m = await page.evaluate(() => {
      const box = (el) => {
        const r = el.getBoundingClientRect();
        return { left: r.left, right: r.right, top: r.top };
      };
      return {
        title: box(document.querySelector(".h-finale__title")),
        list: box(document.querySelector(".h-next")),
        cards: [...document.querySelectorAll(".h-next > li")].map(box),
      };
    });
    expect(
      Math.abs(m.cards[0].left - m.title.left),
      `starts on the title's edge at ${width}px`,
    ).toBeLessThanOrEqual(1);
    expect(Math.abs(m.cards.at(-1).right - m.list.right) <= 1 || width < 768).toBe(true);
    if (width >= 1024)
      expect(new Set(m.cards.map((c) => Math.round(c.top))).size, `one row at ${width}px`).toBe(1);
  }
});
