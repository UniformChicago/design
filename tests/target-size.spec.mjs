import { test, expect } from "@playwright/test";
import { readFileSync, readdirSync } from "node:fs";

// Target size and component density. Every interactive control in every catalog example keeps a hit area of
// at least 44px on a coarse pointer and 24px (with the spacing rule) on a fine one, measured with
// elementFromPoint rather than read from the stylesheet; data-u-density="compact" tightens components
// without dropping a coarse pointer below the touch size.
const root = new URL("..", import.meta.url).pathname;
const entries = ["foundations", "components", "patterns"].flatMap((kind) =>
  readdirSync(`${root}/catalog/${kind}`)
    .filter((f) => f.endsWith(".json"))
    .map((f) => JSON.parse(readFileSync(`${root}/catalog/${kind}/${f}`, "utf8"))),
);
const examples = [...new Set(entries.map((e) => e.source).filter((s) => s && s.endsWith(".html")))];

const STYLES = ["/dist/design.css", "/dist/widgets.css", "/dist/map.css"];
const page_ = (body) =>
  `<!doctype html><html lang="en"><head><meta name="viewport" content="width=device-width, initial-scale=1">` +
  STYLES.map((href) => `<link rel="stylesheet" href="${href}" />`).join("") +
  `</head><body class="u-root">${body}</body></html>`;

// Runs in the page. Returns the targets that are too small or covered, and the spacing violations.
function measure({ required, fine, scope = "body" }) {
  const SELECTOR =
    'a[href], button, input:not([type="hidden"]), select, textarea, summary, [role="menuitem"], [role="button"], [tabindex="0"]';
  const visible = (el) => {
    const style = getComputedStyle(el);
    if (style.display === "none" || style.visibility === "hidden") return false;
    const rect = el.getBoundingClientRect();
    return rect.width > 2 && rect.height > 2 && rect.right > 0 && rect.bottom > 0;
  };
  const targetOf = (el) =>
    el.matches('input[type="checkbox"], input[type="radio"]') && el.labels?.[0] ? el.labels[0] : el;
  const seen = new Set();
  const targets = [];
  for (const el of document.querySelector(scope).querySelectorAll(SELECTOR)) {
    if (el.closest("[hidden], [inert], dialog:not([open])") || !visible(el)) continue;
    // Content of a closed disclosure is not rendered; only its summary is a target.
    const closed = el.closest("details:not([open])");
    if (closed && !(el.tagName === "SUMMARY" && el.parentElement === closed)) continue;
    const target = targetOf(el);
    if (seen.has(target) || !visible(target)) continue;
    seen.add(target);
    // Inline links inside running text are exempt (WCAG 2.5.8 inline exception).
    if (target.matches("a") && getComputedStyle(target).display === "inline") continue;
    targets.push(target);
  }
  const problems = [];
  const name = (el) =>
    `${el.tagName.toLowerCase()}${el.className && typeof el.className === "string" ? "." + el.className.trim().split(/\s+/).join(".") : ""}`;
  const rects = [];
  targets.forEach((el) => {
    el.scrollIntoView({ block: "center", inline: "center" });
    const r = el.getBoundingClientRect();
    // Page coordinates, so the spacing check below is independent of where each target was scrolled to.
    rects.push({
      left: r.left + scrollX,
      right: r.right + scrollX,
      top: r.top + scrollY,
      bottom: r.bottom + scrollY,
      width: r.width,
      height: r.height,
    });
    if (r.width < required - 0.5 || r.height < required - 0.5)
      problems.push(`${name(el)} is ${Math.round(r.width)}x${Math.round(r.height)}, under ${required}px`);
    // The hit area: the circle of the required diameter around the center resolves to the control itself
    // (a circle, so rounded and circular controls are judged by what a finger can actually hit).
    const radius = Math.min(required, r.width, r.height) / 2 - 1;
    const diagonal = radius * Math.SQRT1_2;
    const ring = [
      [0, 0],
      [radius, 0],
      [-radius, 0],
      [0, radius],
      [0, -radius],
      [diagonal, diagonal],
      [-diagonal, diagonal],
      [diagonal, -diagonal],
      [-diagonal, -diagonal],
    ];
    const missesAt = (cx, cy) => {
      const misses = [];
      for (const [dx, dy] of ring) {
        const x = cx + dx;
        const y = cy + dy;
        if (x < 0 || y < 0 || x >= innerWidth || y >= innerHeight) continue;
        const hit = document.elementFromPoint(x, y);
        if (!hit || !(el === hit || el.contains(hit)))
          misses.push(
            `${name(el)} is covered at ${Math.round(dx)},${Math.round(dy)} by ${hit ? name(hit) : "nothing"}`,
          );
      }
      return misses;
    };
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    const centered = missesAt(cx, cy);
    // A target several times the touch size (a map canvas) only needs one full-size spot a finger can reach:
    // try the centers of its quarters before reporting the centered circle.
    const large = r.width >= required * 4 && r.height >= required * 4;
    const reachable =
      !centered.length ||
      (large &&
        [0.25, 0.75].some((fx) =>
          [0.25, 0.75].some((fy) => !missesAt(r.left + r.width * fx, r.top + r.height * fy).length),
        ));
    if (!reachable) problems.push(...centered);
  });
  // Spacing (fine pointers): a target under 24px is allowed only if a 24px circle on its center touches no
  // other target and no other undersized target's circle.
  const spacing = [];
  if (fine) {
    const small = (r) => r.width < 24 || r.height < 24;
    targets.forEach((el, i) => {
      const a = rects[i];
      if (!small(a)) return;
      const c = { x: a.left + a.width / 2, y: a.top + a.height / 2 };
      targets.forEach((other, j) => {
        if (i === j) return;
        const b = rects[j];
        if (small(b)) {
          const d = Math.hypot(c.x - (b.left + b.width / 2), c.y - (b.top + b.height / 2));
          if (d < 24) spacing.push(`${name(el)} and ${name(other)} are ${Math.round(d)}px apart`);
        } else {
          const nx = Math.max(b.left, Math.min(c.x, b.right));
          const ny = Math.max(b.top, Math.min(c.y, b.bottom));
          if (Math.hypot(c.x - nx, c.y - ny) < 12)
            spacing.push(`${name(el)} is within 12px of ${name(other)}`);
        }
      });
    });
  }
  return { count: targets.length, problems, spacing };
}

const isCoarse = (page) => page.evaluate(() => matchMedia("(any-pointer: coarse)").matches);
const open = async (page, body) => {
  await page.goto("/dist/vars.css"); // any same-origin file: the page content is set below
  await page.setContent(page_(body), { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
};

test.describe("hit areas across the catalog examples", () => {
  for (const source of examples) {
    test(source, async ({ page }) => {
      await open(page, readFileSync(`${root}/${source}`, "utf8"));
      const coarse = await isCoarse(page);
      const options = { required: coarse ? 44 : 24, fine: !coarse };
      const result = await page.evaluate(measure, options);
      expect(result.problems, `${source}: ${result.count} targets`).toEqual([]);
      expect(result.spacing).toEqual([]);
      // Each dialog is opened on its own, so its controls are measured without the page behind them.
      for (const id of await page.evaluate(() =>
        [...document.querySelectorAll("dialog[id]")].map((dialog) => dialog.id),
      )) {
        await page.evaluate((id) => document.getElementById(id).showModal(), id);
        const inside = await page.evaluate(measure, { ...options, scope: `#${id}` });
        expect(inside.problems, `${source} #${id}: ${inside.count} targets`).toEqual([]);
        expect(inside.spacing).toEqual([]);
        await page.evaluate((id) => document.getElementById(id).close(), id);
      }
    });
  }
});

test("the checker finds small and crowded targets (and passes spaced ones)", async ({ page }) => {
  const sheet = `<style>.t{display:inline-block;margin:0;padding:0;border:0;position:absolute;top:20px}</style>`;
  await open(
    page,
    `${sheet}<button class="t" style="left:20px;width:16px;height:16px">a</button><button class="t" style="left:30px;width:16px;height:16px">b</button><button class="t" style="left:200px;width:16px;height:16px">c</button><button class="t" style="left:300px;width:60px;height:30px">d</button>`,
  );
  const result = await page.evaluate(measure, { required: 24, fine: true });
  expect(result.count).toBe(4);
  expect(result.problems.filter((p) => /under 24px/.test(p)).length).toBe(3); // a, b and c are 16px
  expect(result.spacing.some((s) => /button\.t and button\.t are 10px apart/.test(s))).toBe(true);
  expect(result.spacing.filter((s) => s.includes("200") || /within/.test(s))).toEqual([]); // c is clear of the rest
  // A covered control is reported.
  await open(
    page,
    `${sheet}<button class="t" style="left:20px;width:48px;height:48px">a</button><div class="t" style="left:20px;width:48px;height:24px;background:#ccc;z-index:5"></div>`,
  );
  const covered = await page.evaluate(measure, { required: 44, fine: false });
  expect(covered.problems.some((p) => /covered/.test(p))).toBe(true);
});

const DENSITY_FIXTURE = (attr) => `
<div ${attr}>
  <button class="u-button" type="button" id="button">Save</button>
  <div class="u-field"><label for="name">Name</label><input id="name" type="text" /></div>
  <ul class="u-nav"><li><a href="#one" id="nav">One</a></li></ul>
  <div class="u-choice-group"><label class="u-choice" id="choice"><input type="radio" name="r" />Option</label></div>
  <div class="u-table"><table><thead><tr><th><button class="u-sort" type="button" id="sort">Name</button></th></tr></thead><tbody><tr><td id="cell">Cell</td></tr></tbody></table></div>
</div>`;

test("compact density tightens components, and a coarse pointer keeps the touch size", async ({ page }) => {
  const sizes = async (attr) => {
    await open(page, DENSITY_FIXTURE(attr));
    return page.evaluate(() => {
      const h = (id) => document.getElementById(id).getBoundingClientRect().height;
      return {
        button: h("button"),
        field: document.getElementById("name").getBoundingClientRect().height,
        nav: h("nav"),
        choice: h("choice"),
        sort: h("sort"),
        cell: h("cell"),
      };
    });
  };
  const comfortable = await sizes("");
  const compact = await sizes('data-u-density="compact"');
  const explicit = await sizes('data-u-density="comfortable"');
  expect(explicit).toEqual(comfortable);
  if (await isCoarse(page)) {
    for (const key of ["button", "field", "nav", "choice", "sort"]) {
      expect(comfortable[key], `comfortable ${key}`).toBeGreaterThanOrEqual(44);
      expect(compact[key], `compact ${key}`).toBeGreaterThanOrEqual(44);
    }
  } else {
    for (const key of ["button", "field", "nav", "choice", "sort", "cell"])
      expect(compact[key], `compact ${key} is tighter`).toBeLessThan(comfortable[key]);
    for (const key of ["button", "field", "nav", "choice", "sort"])
      expect(compact[key], `compact ${key} keeps the fine-pointer minimum`).toBeGreaterThanOrEqual(24);
  }
  // Density is a container property: a sibling outside the container is untouched.
  await open(
    page,
    DENSITY_FIXTURE('data-u-density="compact"') + `<button class="u-button" id="outside">Out</button>`,
  );
  const outside = await page.evaluate(
    () => document.getElementById("outside").getBoundingClientRect().height,
  );
  expect(outside).toBe(comfortable.button);
});

test("a sheet handle is a button across the bar: at least 44px tall and the sheet's full width", async ({
  page,
}) => {
  await open(
    page,
    `<dialog class="u-sheet__dialog" id="shell" open><section class="u-sheet" id="sheet"><button type="button" class="u-sheet__handle" aria-label="Expand sheet"></button><p>Details</p></section></dialog>` +
      `<dialog class="u-viewer" id="viewer"><div class="u-viewer__content" id="content"><p>Photos</p></div></dialog>`,
  );
  await page.setViewportSize({ width: 390, height: 844 });
  // The dialog rises when it opens; measure where it settles, not mid-flight.
  await page.waitForFunction(() => !document.getAnimations().some((a) => a.playState === "running"));
  const grab = await page.evaluate(() => {
    const sheet = document.getElementById("sheet").getBoundingClientRect();
    const handle = document.querySelector(".u-sheet__handle").getBoundingClientRect();
    const y = handle.top + handle.height / 2;
    return {
      height: handle.height,
      spans: Math.abs(handle.width - (sheet.width - 2)) < 1,
      // The whole width is the hit area: both ends and the middle land on the handle.
      ids: [handle.left + 3, handle.left + handle.width / 2, handle.right - 3].map((x) =>
        document.elementFromPoint(x, y)?.classList.contains("u-sheet__handle"),
      ),
    };
  });
  expect(grab.height).toBeGreaterThanOrEqual(44);
  expect(grab.spans).toBe(true);
  expect(grab.ids).toEqual([true, true, true]);
  await page.evaluate(() => document.getElementById("viewer").showModal());
  // The photo viewer's handle bar is a pseudo-element, so it has no hit area of its own; a finger anywhere in
  // the 44px under the top edge lands on the sheet, which is the drag surface.
  const hits = await page.evaluate(() => {
    const el = document.getElementById("content");
    const r = el.getBoundingClientRect();
    const x = r.left + r.width / 2;
    return {
      ids: [2, 22, 43].map((dy) => document.elementFromPoint(x, r.top + dy)?.closest("#content")?.id),
      width: r.width,
      bar: getComputedStyle(el, "::before").height,
    };
  });
  expect(hits.ids).toEqual(["content", "content", "content"]);
  expect(hits.width).toBeGreaterThanOrEqual(44);
  expect(hits.bar).toBe("5px");
});

test("range inputs have a 44px hit area on a coarse pointer and keep a 24px thumb", async ({ page }) => {
  await open(
    page,
    `<div class="u-field"><label for="r">Range</label><input class="u-slider" id="r" type="range" /></div>`,
  );
  const box = await page.locator("#r").boundingBox();
  if (await isCoarse(page)) expect(box.height).toBeGreaterThanOrEqual(44);
  else expect(box.height).toBeGreaterThanOrEqual(24);
  const hit = await page.evaluate(() => {
    const r = document.getElementById("r").getBoundingClientRect();
    return document.elementFromPoint(r.left + r.width / 2, r.top + 2)?.id;
  });
  expect(hit).toBe("r");
});

test("state layers: pressed and hover fills come from the tokens, and reduced motion is instant", async ({
  page,
  browserName,
}, info) => {
  await open(
    page,
    `<button class="u-button u-button--quiet" id="quiet" type="button">Quiet</button><ul class="u-nav"><li><a href="#x" id="nav">Nav</a></li></ul><div class="u-progress"><span></span></div>`,
  );
  const layers = await page.evaluate(() => {
    const probe = document.createElement("i");
    document.body.append(probe);
    const read = (name) => {
      probe.style.background = `var(${name})`;
      return getComputedStyle(probe).backgroundColor;
    };
    const out = { hover: read("--u-state-hover-layer"), pressed: read("--u-state-pressed-layer") };
    probe.remove();
    return out;
  });
  expect(layers.pressed).not.toBe(layers.hover);
  const bg = (id) => page.locator(id).evaluate((el) => getComputedStyle(el).backgroundColor);
  const canHover = await page.evaluate(() => matchMedia("(any-hover: hover)").matches);
  if (!info.project.name.match(/mobile|iphone/)) {
    await page.locator("#quiet").hover();
    if (canHover) await expect.poll(() => bg("#quiet")).toBe(layers.hover);
    await page.mouse.down();
    await expect.poll(() => bg("#quiet")).toBe(layers.pressed);
    await page.mouse.up();
    await page.locator("#nav").hover();
    await page.mouse.down();
    await expect.poll(() => bg("#nav")).toBe(layers.pressed);
    await page.mouse.up();
  }
  // Motion tokens drive the transition; reduced motion resolves every duration to zero.
  const fast = () => page.locator("#quiet").evaluate((el) => getComputedStyle(el).transitionDuration);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  expect(await fast()).toMatch(/0\.1s/);
  await page.emulateMedia({ reducedMotion: "reduce" });
  expect(await fast()).toMatch(/^0s(, 0s)*$/);
  const slow = await page.evaluate(
    () => getComputedStyle(document.querySelector(".u-progress > span")).transitionDuration,
  );
  expect(slow).toMatch(/^0s$/);
  expect(browserName).toBeTruthy();
});
