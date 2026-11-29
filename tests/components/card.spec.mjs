import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { cardCases, CARD_CASES } from "../../build/card-demo.mjs";
import { example, openData, fitsWidth } from "../support/data.mjs";

// Card and listing card: the whole card is one link and inner buttons stay usable, the photo box keeps its
// ratio before the image arrives or when it fails, the facts row lays out with and without the icon sprite,
// price and empty values through UniformFormat, and every state is words as well as a look.
const photo = "/gallery/img/house_exterior.jpg";
const canonicalMarkup = example("card");
const markup = canonicalMarkup
  .replaceAll("/design/gallery/img/", "/gallery/img/")
  .replaceAll("/design/icons.svg", "/dist/icons.svg")
  .replaceAll('href="dist/icons.svg', 'href="/dist/icons.svg')
  .replaceAll('src="listing-photo.webp"', 'src="/site/media/townhouse/exterior-480.webp"');
const SCRIPTS = ["strings.js", "format.js"];

const listing = ({ img = photo, facts = "", state = "", extra = "" } = {}) => `
<article id="card" class="u-card" ${state}>
  <div class="u-card__media"><img src="${img}" alt="Illustrative house" width="640" height="427" /></div>
  <div class="u-card__body">
    <div class="u-card__head"><p class="u-card__price" id="price">$425,000</p><span class="u-tag u-card__status">Pending</span></div>
    <h3 class="u-card__title"><a class="u-card__link" href="#open">12 Example Street</a></h3>
    <p class="u-card__meta">Example City</p>
    ${facts}
    <div class="u-card__actions"><span class="u-card__selected">Selected</span><button type="button" id="save" class="u-button u-button--quiet u-card__action" aria-pressed="false">Save</button></div>
    ${extra}
  </div>
</article>`;
// The icon family's sprite is served at /dist/icons.svg here; "without" points the same markup at a file that
// does not exist, which is what a page sees before the sprite arrives or when it fails to load.
const SPRITE = "/dist/icons.svg";
const icon = (name, href) =>
  `<svg class="u-icon u-icon--16" aria-hidden="true" focusable="false"><use href="${href}#u-icon-${name}"></use></svg>`;
const facts = (withSprite) =>
  `<ul class="u-card__facts" aria-label="Facts">` +
  [
    ["bed", "3", "beds"],
    ["bath", "2", "baths"],
    ["area", "1,800 sq ft", ""],
  ]
    .map(
      ([name, n, word]) =>
        `<li>${icon(name, withSprite ? SPRITE : "/missing/icons.svg")}<span>${n}${word ? ` ${word}` : ""}</span></li>`,
    )
    .join("") +
  `</ul>`;

for (const theme of ["dark", "light"])
  for (const contrast of ["", "more"])
    test(`card: no axe violations in the ${theme} theme${contrast ? " with more contrast" : ""}`, async ({
      page,
    }) => {
      await openData(page, markup, { theme, contrast });
      await page
        .locator("img")
        .evaluateAll((imgs) => Promise.all(imgs.map((i) => i.decode().catch(() => {}))));
      const { violations } = await new AxeBuilder({ page }).include("main").analyze();
      expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(" ")}`)).toEqual([]);
    });

test.describe("the whole card is the link", () => {
  test("a click anywhere on the card, even on the photo, follows the one link", async ({ page }) => {
    await openData(page, `<div id="box" style="max-inline-size:22rem">${listing()}</div>`);
    for (const target of [".u-card__media", ".u-card__body", ".u-card__price", ".u-card__meta"]) {
      await page.evaluate(() => (location.hash = ""));
      // The link's cover is what receives the point, so aim by coordinates, as a finger or a mouse does.
      const box = await page.locator(`#card ${target}`).boundingBox();
      await page.mouse.click(box.x + 6, box.y + 6);
      expect(await page.evaluate(() => location.hash), target).toBe("#open");
    }
    expect(await page.locator("#card a").count()).toBe(1);
  });

  test("the button inside stays on top: pressing it does not follow the link", async ({ page }) => {
    await openData(page, `<div id="box" style="max-inline-size:22rem">${listing()}</div>`);
    await page.evaluate(() => {
      location.hash = "";
      const save = document.getElementById("save");
      save.addEventListener("click", () =>
        save.setAttribute("aria-pressed", String(save.getAttribute("aria-pressed") !== "true")),
      );
    });
    const save = page.locator("#save");
    await save.click();
    await expect(save).toHaveAttribute("aria-pressed", "true");
    expect(await page.evaluate(() => location.hash)).toBe("");
    // It is the button that receives the point, not the cover of the link.
    const hit = await save.evaluate((el) => {
      const r = el.getBoundingClientRect();
      return document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) === el;
    });
    expect(hit).toBe(true);
    await save.click();
    await expect(save).toHaveAttribute("aria-pressed", "false");
  });

  test("the keyboard reaches the link, then the button; the ring goes around the whole card", async ({
    page,
    browserName,
  }) => {
    await openData(page, `<div id="box" style="max-inline-size:22rem">${listing()}</div>`);
    const key = browserName === "webkit" ? "Alt+Tab" : "Tab";
    await page.keyboard.press(key);
    await expect(page.locator("#card a")).toBeFocused();
    const ring = await page.locator("#card a").evaluate((a) => {
      const after = getComputedStyle(a, "::after");
      const own = getComputedStyle(a);
      return { after: after.outlineStyle, afterWidth: after.outlineWidth, ownColor: own.outlineColor };
    });
    expect(ring.after).toBe("solid");
    expect(parseFloat(ring.afterWidth)).toBeGreaterThanOrEqual(2);
    expect(ring.ownColor).toMatch(/rgba\(0, 0, 0, 0\)|transparent/);
    await page.keyboard.press(key);
    await expect(page.locator("#save")).toBeFocused();
    // Enter on the link follows it.
    await page.evaluate(() => (location.hash = ""));
    await page.locator("#card a").focus();
    await page.keyboard.press("Enter");
    expect(await page.evaluate(() => location.hash)).toBe("#open");
  });

  test("the card's accessible name is its title and the button keeps its own", async ({ page }) => {
    await openData(page, markup);
    await expect(page.getByRole("link", { name: "The Charcoal & Brick Rowhouse" })).toHaveCount(1);
    await expect(page.getByRole("button", { name: "Save The Charcoal & Brick Rowhouse" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
  });
});

test("pressing the card shows a pressed layer, and it goes when released", async ({ page }) => {
  await openData(page, `<div id="box" style="max-inline-size:22rem">${listing()}</div>`);
  const image = () => page.locator("#card").evaluate((el) => getComputedStyle(el).backgroundImage);
  expect(await image()).toBe("none");
  const box = await page.locator("#card .u-card__body").boundingBox();
  await page.mouse.move(box.x + 6, box.y + 6);
  await page.mouse.down();
  expect(await image()).toContain("gradient");
  await page.mouse.up();
  await page.evaluate(() => (location.hash = ""));
  await page.mouse.move(0, 0);
  expect(await image()).toBe("none");
});

test.describe("photo box", () => {
  test("it has its ratio before the image arrives and does not move when it loads or fails", async ({
    page,
  }) => {
    let release;
    const gate = new Promise((resolve) => (release = resolve));
    await page.route("**/gallery/img/house_exterior.jpg", async (route) => {
      await gate;
      await route.continue();
    });
    await page.route("**/missing.jpg", (route) => route.abort());
    await openData(
      page,
      `<div style="max-inline-size:22rem">${listing().replace('id="card"', 'id="a"')}${listing({ img: "/missing.jpg" }).replace('id="card"', 'id="b"').replaceAll('id="save"', 'id="save2"').replaceAll('id="price"', 'id="price2"')}</div>`,
      { wait: "domcontentloaded" },
    );
    await page.waitForFunction(
      () => getComputedStyle(document.querySelector(".u-card")).position === "relative",
    );
    const box = (id) =>
      page.locator(`#${id} .u-card__media`).evaluate((el) => el.getBoundingClientRect().toJSON());
    const before = await box("a");
    expect(before.width).toBeGreaterThan(200);
    expect(Math.abs(before.height - before.width / (4 / 3))).toBeLessThan(1);
    release();
    await page.locator("#a img").evaluate((img) => img.decode());
    const after = await box("a");
    expect(after.height).toBeCloseTo(before.height, 0);
    // A failed image keeps the box too, and the alt text is what is left in it.
    await page.waitForFunction(() => document.querySelector("#b img").complete);
    const failed = await box("b");
    expect(failed.height).toBeCloseTo(before.height, 0);
    expect(await page.locator("#b img").getAttribute("alt")).toBe("Illustrative house");
  });

  test("--u-card-ratio sets another ratio", async ({ page }) => {
    await openData(page, `<div style="max-inline-size:22rem">${listing()}</div>`, {
      head: "<style>#card{--u-card-ratio:1 / 1}</style>",
    });
    const r = await page
      .locator("#card .u-card__media")
      .evaluate((el) => el.getBoundingClientRect().toJSON());
    expect(Math.abs(r.height - r.width)).toBeLessThan(1);
  });
});

test.describe("facts row", () => {
  test("it lays out the same with the sprite and without it", async ({ page }) => {
    const measure = async (withSprite) => {
      await openData(
        page,
        `<div id="box" style="max-inline-size:22rem">${listing({ facts: facts(withSprite) })}</div>`,
      );
      await page.evaluate(() => document.fonts.ready);
      return page.locator("#card .u-card__facts li").evaluateAll((lis) =>
        lis.map((li) => {
          const r = li.getBoundingClientRect();
          const svg = li.querySelector("svg").getBoundingClientRect();
          return {
            x: Math.round(r.x),
            y: Math.round(r.y),
            w: Math.round(r.width),
            h: Math.round(r.height),
            icon: [Math.round(svg.width), Math.round(svg.height)],
          };
        }),
      );
    };
    const [with_, without] = [await measure(true), await measure(false)];
    expect(with_).toEqual(without);
    for (const item of with_) expect(item.icon[0]).toBeGreaterThan(8);
    // With the sprite the icons are drawn: the referenced symbol has a box. Without it there is nothing to draw.
    await openData(
      page,
      `<div id="box" style="max-inline-size:22rem">${listing({ facts: facts(true) })}</div>`,
    );
    const drawn = (selector) =>
      page
        .locator(selector)
        .first()
        .evaluate((svg) => svg.querySelector("use").getBoundingClientRect().width > 0);
    await expect.poll(() => drawn("#card .u-card__facts svg")).toBe(true);
    await openData(
      page,
      `<div id="box" style="max-inline-size:22rem">${listing({ facts: facts(false) })}</div>`,
    );
    expect(await drawn("#card .u-card__facts svg")).toBe(false);
  });

  test("the numbers and their words read without the icons, and the row wraps instead of overflowing", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await openData(page, `<div style="max-inline-size:12rem">${listing({ facts: facts(false) })}</div>`);
    const text = await page
      .locator("#card .u-card__facts")
      .evaluate((el) => el.textContent.replace(/\s+/g, " "));
    expect(text).toContain("3 beds");
    expect(text).toContain("2 baths");
    expect(await fitsWidth(page)).toBe(true);
    const wrapped = await page
      .locator("#card .u-card__facts li")
      .evaluateAll((lis) => new Set(lis.map((l) => Math.round(l.getBoundingClientRect().top))).size);
    expect(wrapped).toBeGreaterThan(1);
  });
});

test.describe("price and empty values", () => {
  test("UniformFormat writes the price, and an unknown price says so in words", async ({ page }) => {
    await openData(page, listing(), { scripts: SCRIPTS });
    const shown = await page.evaluate(() => {
      const el = document.getElementById("price");
      const one = UniformFormat.put(el, 425000, { as: "currency", currency: "USD", digits: 0 });
      const first = el.textContent;
      const two = UniformFormat.put(el, null);
      if (two.kind !== "value") el.dataset.uState = two.kind;
      return { first, kind: one.kind, second: el.textContent, state: el.dataset.uState };
    });
    expect(shown).toMatchObject({ first: "$425,000", kind: "value", state: "unknown" });
    expect(shown.second).toContain("Unknown");
    // An empty price is quieter and body size, not a headline.
    const [size, headline] = await page.evaluate(() => {
      const el = document.getElementById("price");
      const s = parseFloat(getComputedStyle(el).fontSize);
      delete el.dataset.uState;
      return [s, parseFloat(getComputedStyle(el).fontSize)];
    });
    expect(size).toBeLessThan(headline);
  });

  test("the price uses tabular figures", async ({ page }) => {
    await openData(page, listing());
    expect(await page.locator("#price").evaluate((el) => getComputedStyle(el).fontVariantNumeric)).toContain(
      "tabular-nums",
    );
  });
});

test.describe("states", () => {
  test("selected is a heavier edge and the word Selected, not a color alone", async ({ page }) => {
    await openData(page, `<div style="max-inline-size:22rem">${listing()}</div>`);
    const word = page.locator("#card .u-card__selected");
    await expect(word).toBeHidden();
    const plain = await page.locator("#card").evaluate((el) => getComputedStyle(el).boxShadow);
    await page.locator("#card").evaluate((el) => (el.dataset.uState = "selected"));
    await expect(word).toBeVisible();
    await expect(word).toHaveText("Selected");
    const selected = await page.locator("#card").evaluate((el) => getComputedStyle(el).boxShadow);
    expect(plain).toBe("none");
    expect(selected).not.toBe("none");
  });

  test("saved changes the look of the button and its pressed state is exposed", async ({ page }) => {
    await openData(page, `<div style="max-inline-size:22rem">${listing()}</div>`);
    const save = page.locator("#save");
    const before = await save.evaluate((el) => getComputedStyle(el).backgroundImage);
    await save.evaluate((el) => {
      el.setAttribute("aria-pressed", "true");
    });
    expect(await save.evaluate((el) => getComputedStyle(el).backgroundImage)).not.toBe(before);
    // The name does not change with the state, and the look is the pressed layer, not a ring.
    expect(await save.textContent()).toBe("Save");
    expect(await save.evaluate((el) => getComputedStyle(el).boxShadow)).toBe("none");
    await expect(page.getByRole("button", { name: "Save" })).toHaveAttribute("aria-pressed", "true");
  });

  test("unavailable mutes the photo and the status tag says why", async ({ page }) => {
    await openData(
      page,
      `<div style="max-inline-size:22rem">${listing({ state: 'data-u-state="unavailable"' }).replace(">Pending<", ">Sold<")}</div>`,
    );
    expect(await page.locator("#card img").evaluate((el) => getComputedStyle(el).opacity)).toBe("0.55");
    await expect(page.locator("#card .u-card__status")).toHaveText("Sold");
  });

  test("the status tag sits beside the price below the photo, never over it, in either direction", async ({
    page,
  }) => {
    for (const dir of ["ltr", "rtl"]) {
      await openData(page, `<div id="box" style="max-inline-size:22rem">${listing()}</div>`, { dir });
      const [media, tag] = await page.evaluate(() => [
        document.querySelector("#card .u-card__media").getBoundingClientRect().toJSON(),
        document.querySelector("#card .u-card__status").getBoundingClientRect().toJSON(),
      ]);
      expect(tag.top).toBeGreaterThanOrEqual(media.bottom - 1);
    }
  });

  test("loading keeps the word Loading in the title and is clean for axe", async ({ page }) => {
    await openData(
      page,
      `<article class="u-card" aria-busy="true"><div class="u-card__media"></div><div class="u-card__body"><h3 class="u-card__title">Loading</h3></div></article>`,
    );
    await expect(page.locator(".u-card__title")).toHaveText("Loading");
    const { violations } = await new AxeBuilder({ page }).include("main").analyze();
    expect(violations.map((v) => v.id)).toEqual([]);
  });

  test("long content wraps: a very long title and address never widen the card", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    const long = "x".repeat(120);
    await openData(
      page,
      `<div style="max-inline-size:100%">${listing().replace("12 Example Street", long).replace("Example City", long)}</div>`,
    );
    expect(await fitsWidth(page)).toBe(true);
    const over = await page.locator("#card").evaluate((el) => el.scrollWidth > el.clientWidth + 1);
    expect(over).toBe(false);
  });

  test("the horizontal card puts the photo beside the text only when there is room for two columns", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    const sideBySide = async (width) => {
      await openData(
        page,
        `<div style="max-inline-size:${width}">${listing().replace('class="u-card"', 'class="u-card u-card--horizontal"')}</div>`,
      );
      return page.evaluate(() => {
        const media = document.querySelector("#card .u-card__media").getBoundingClientRect();
        const body = document.querySelector("#card .u-card__body").getBoundingClientRect();
        return body.left >= media.right - 1 && Math.abs(body.top - media.top) < 2;
      });
    };
    expect(await sideBySide("40rem")).toBe(true);
    expect(await sideBySide("18rem")).toBe(false);
  });
});

test.describe("touch, density, forced colors and no script", () => {
  test("on a coarse pointer the button is at least 44px and the whole card is the link target", async ({
    browser,
  }) => {
    const context = await browser.newContext({ hasTouch: true, viewport: { width: 390, height: 800 } });
    const page = await context.newPage();
    await openData(page, markup);
    const save = await page.locator("button.u-card__action").first().boundingBox();
    expect(save.height).toBeGreaterThanOrEqual(44);
    const card = await page.locator(".u-card").first().boundingBox();
    expect(card.height).toBeGreaterThan(200);
    await context.close();
  });

  test("a compact container tightens the body padding", async ({ page }) => {
    const pad = async (density) => {
      await openData(
        page,
        `<div data-u-density="${density}" style="max-inline-size:22rem">${listing()}</div>`,
      );
      return page
        .locator("#card .u-card__body")
        .evaluate((el) => parseFloat(getComputedStyle(el).paddingTop));
    };
    expect(await pad("compact")).toBeLessThan(await pad("comfortable"));
  });

  test("forced colors: the card keeps its edge, selection a heavier one, and the ring remains", async ({
    page,
    browserName,
  }) => {
    await openData(
      page,
      `<div style="max-inline-size:22rem">${listing({ state: 'data-u-state="selected"' })}</div>`,
    );
    await page.emulateMedia({ forcedColors: "active" });
    test.skip(
      !(await page.evaluate(() => matchMedia("(forced-colors: active)").matches)),
      "no forced colors here",
    );
    const edge = await page.locator("#card").evaluate((el) => getComputedStyle(el).borderTopWidth);
    expect(parseFloat(edge)).toBeGreaterThanOrEqual(3);
    await page.evaluate(() => document.activeElement?.blur());
    await page.keyboard.press(browserName === "webkit" ? "Alt+Tab" : "Tab");
    await expect(page.locator("#card a")).toBeFocused();
    expect(await page.locator("#card a").evaluate((a) => getComputedStyle(a, "::after").outlineStyle)).toBe(
      "solid",
    );
  });

  test("320px: the example fits", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await openData(page, markup);
    expect(await fitsWidth(page)).toBe(true);
  });

  test("renders without JavaScript and the link still works", async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    await openData(page, `<div style="max-inline-size:22rem">${listing()}</div>`);
    await page.locator("#card .u-card__body").click({ position: { x: 4, y: 4 } });
    expect(page.url()).toContain("#open");
    await context.close();
  });
});

test("Selected sits on the same baseline as the Save button", async ({ page }) => {
  await openData(
    page,
    `<div style="max-inline-size:22rem">${listing({ state: 'data-u-state="selected"' })}</div>`,
  );
  await page.evaluate(() => document.fonts.ready);
  expect(await page.locator("#card .u-card__actions").evaluate((el) => getComputedStyle(el).alignItems)).toBe(
    "baseline",
  );
  // The first line of text of each: their bottoms agree to within the difference of their descents.
  const [word, button] = await page.evaluate(() => {
    const bottom = (el) => {
      const range = document.createRange();
      range.selectNodeContents(el);
      return range.getBoundingClientRect().bottom;
    };
    return [bottom(document.querySelector(".u-card__selected")), bottom(document.querySelector("#save"))];
  });
  expect(Math.abs(word - button)).toBeLessThan(5);
});

test("a plain record stays content-sized without listing media", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await openData(
    page,
    `<div class="u-stack" style="max-inline-size:22rem"><article class="u-card"><div class="u-card__body"><h3 class="u-card__title">Example record</h3><p class="u-card__meta">3 documents</p></div></article>${listing()}</div>`,
  );
  const [plain, listingCard] = await page
    .locator(".u-card")
    .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().height));
  expect(plain).toBeLessThan(listingCard / 2);
});

test("canonical card specimens expose the declared states without docs assets", async ({ page }) => {
  const cases = [...cardCases(markup).values()].join("\n");
  await openData(page, `<div class="u-grid">${cases}</div>`);
  await expect(page.locator(".u-card")).toHaveCount(8);
  await expect(page.locator('.u-card[data-u-state="selected"] .u-card__selected')).toBeVisible();
  await expect(page.locator('.u-card__action[aria-pressed="true"]')).toHaveAccessibleName(
    "Save The Charcoal & Brick Rowhouse",
  );
  await expect(page.locator('.u-card[data-u-state="unavailable"] .u-card__status')).toHaveText("Off market");
  await expect(page.locator('.u-card[aria-busy="true"] .u-card__title')).toHaveText("Loading listing…");
  await expect(page.locator('.u-card:has-text("Photo unavailable") .u-card__placeholder')).toContainText(
    "Photo unavailable",
  );
  for (const width of [320, 390, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await fitsWidth(page)).toBe(true);
  }
  const saved = page.locator('.u-card__action[aria-pressed="true"]');
  const geometry = await saved.evaluate((button) => {
    const control = button.getBoundingClientRect();
    const glyph = button.querySelector("svg").getBoundingClientRect();
    return Math.abs(glyph.left + glyph.width / 2 - (control.left + control.width / 2));
  });
  expect(geometry).toBeLessThan(1);
});

test("one card stage switches cases and exports only the selected specimen", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto(`${process.env.UNIFORM_SITE_URL}/docs/card/`);
  const demo = page.locator("[data-card-demo]");
  const choose = (key) => demo.locator(`input[name="card-demo-state"][value="${key}"]`).check();
  await expect(demo.getByRole("radio")).toHaveCount(8);
  const frame = await demo.evaluate((root) => {
    const stage = root.querySelector(".dp-card-stage").getBoundingClientRect();
    const caption = root.querySelector(".dp-card-caption").getBoundingClientRect();
    const price = root.querySelector(".u-card__price").getBoundingClientRect();
    const status = root.querySelector(".u-card__status").getBoundingClientRect();
    return {
      inset: Math.abs(stage.left - caption.left),
      width: Math.abs(stage.width - caption.width),
      headerOffset: Math.abs(price.top + price.height / 2 - (status.top + status.height / 2)),
    };
  });
  expect(frame.inset).toBeLessThan(1);
  expect(frame.width).toBeLessThan(1);
  expect(frame.headerOffset).toBeLessThan(1);

  const code = demo.locator("#card-demo-code");
  for (const [key] of CARD_CASES) {
    await choose(key);
    await expect(demo.locator("#card-demo-preview .u-card")).toHaveCount(1);
    const expected = cardCases(canonicalMarkup).get(key).trim();
    await expect(code).toHaveText(expected);
    await expect(code).not.toContainText("<template");
    const limit = await page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).fontSize));
    expect((await demo.locator("#card-demo-preview .u-card").boundingBox()).width).toBeLessThanOrEqual(
      limit * (key === "horizontal" ? 32 : 20) + 1,
    );
  }
  await choose("default");
  const save = demo.locator("#card-demo-preview .u-card__action");
  await save.click();
  await expect(save).toHaveAttribute("aria-pressed", "true");
  await expect(code).toContainText('aria-pressed="true"');
  await expect(demo.locator("#card-demo-caption")).toContainText("preview only");
  await choose("loading");
  await expect(demo.locator("#card-demo-preview .u-card")).toHaveAttribute("aria-busy", "true");
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await fitsWidth(page)).toBe(true);
});

test("the docs card and its HTML remain readable without scripting", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  try {
    const page = await context.newPage();
    await page.goto(`${process.env.UNIFORM_SITE_URL}/docs/card/`);
    const demo = page.locator("[data-card-demo]");
    await expect(demo.locator("#card-demo-preview .u-card")).toHaveCount(1);
    await expect(demo.locator(".dp-card-control")).toBeHidden();
    await demo.locator(".s-source__details summary").click();
    await expect(demo.locator("#card-demo-code")).toBeVisible();
    await expect(demo.locator("#card-demo-code")).toContainText("The Charcoal");
  } finally {
    await context.close();
  }
});
