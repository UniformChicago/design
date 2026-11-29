import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { readPng } from "../support/png.mjs";
import { contrast } from "../../build/color.mjs";
import { example, openData, fitsWidth } from "../support/data.mjs";
import { eachBundle } from "../support/bundles.mjs";

// Table: the two narrow-screen choices (scroll with a visible affordance, stack with header labels), sticky
// parts, number columns, sorting, status rows, right-to-left, forced colors and the keyboard.
const markup = example("table");

// Six number columns with headers that do not wrap: wider than any phone.
const wide = (extra = "") => {
  const heads = Array.from(
    { length: 6 },
    (_, i) => `<th scope="col" class="u-table__num">Quarter ${i + 1} revenue</th>`,
  );
  const cells = (n) => Array.from({ length: 6 }, (_, i) => `<td class="u-table__num">$${n}${i},000.00</td>`);
  return (
    `<div id="w" class="u-table ${extra}" tabindex="0" role="region" aria-label="Wide registry"><table>` +
    `<thead><tr><th scope="col">Name</th>${heads.join("")}</tr></thead><tbody>` +
    [1, 2, 3].map((n) => `<tr><th scope="row">Row ${n}</th>${cells(n).join("")}</tr>`).join("") +
    `</tbody></table></div>`
  );
};

test.describe("axe", () => {
  for (const theme of ["dark", "light"])
    for (const width of [390, 1280])
      test(`the example is clean in the ${theme} theme at ${width}px`, async ({ page }) => {
        await page.setViewportSize({ width, height: 900 });
        await openData(page, markup, { theme });
        const { violations } = await new AxeBuilder({ page }).include("main").analyze();
        expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(" ")}`)).toEqual([]);
      });

  test("a wide table has a focusable named region (scrollable-region-focusable)", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    await openData(page, wide());
    const { violations } = await new AxeBuilder({ page }).include("main").analyze();
    expect(violations.map((v) => v.id)).toEqual([]);
    expect(await page.locator("#w").evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true);
  });
});

test.describe("scroll (the default)", () => {
  test("a wide table scrolls inside its region, never the page, and the keyboard can scroll it", async ({
    page,
    browserName,
  }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    await openData(page, wide());
    expect(await fitsWidth(page)).toBe(true);
    const region = page.locator("#w");
    await expect(region).toHaveAttribute("role", "region");
    await expect(region).toHaveAttribute("aria-label", "Wide registry");
    await region.focus();
    await expect(region).toBeFocused();
    expect(await region.evaluate((el) => el.scrollLeft)).toBe(0);
    // Playwright's WebKit does not run the default action of an arrow key on a focused scroller; Safari does,
    // and that is a device check (see the catalog's verification).
    if (browserName !== "webkit") {
      await page.keyboard.press("ArrowRight");
      await expect.poll(() => region.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0);
    }
    // The focus ring is drawn.
    expect(await region.evaluate((el) => getComputedStyle(el).outlineStyle)).not.toBe("none");
  });

  test("the edge that has more to scroll to shows a shadow, and it goes at the end", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    // Text and rules are made invisible so only the wrapper's own background is sampled.
    await openData(page, wide(), {
      head: "<style>#w th,#w td{color:transparent;border-color:transparent}body{margin:0}</style>",
    });
    const region = page.locator("#w");
    const edge = async () => {
      const box = await region.boundingBox();
      const shot = readPng(
        await page.screenshot({
          clip: { x: box.x + box.width - 3, y: box.y + box.height / 2, width: 2, height: 1 },
        }),
      );
      return shot.pixel(1, 0);
    };
    const bg = await page.evaluate(() => {
      const probe = document.createElement("div");
      probe.style.background = "var(--u-color-surface)";
      document.body.append(probe);
      const color = getComputedStyle(probe).backgroundColor;
      probe.remove();
      return color
        .match(/\d+/g)
        .slice(0, 3)
        .map((v) => Number(v) / 255);
    });
    const distance = (a, b) => Math.max(...a.map((v, i) => Math.abs(v - b[i])));
    expect(distance(await edge(), bg), "shadow at the end that has more").toBeGreaterThan(0.03);
    await region.evaluate((el) => (el.scrollLeft = el.scrollWidth));
    await expect.poll(async () => distance(await edge(), bg)).toBeLessThan(0.012);
  });

  test("the first column stays in view while the rest scrolls (u-table--sticky-col)", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    await openData(page, wide("u-table--sticky-col"));
    const region = page.locator("#w");
    await region.evaluate((el) => (el.scrollLeft = el.scrollWidth));
    const [wrapper, first] = await Promise.all([
      region.boundingBox(),
      page.locator("#w tbody th").first().boundingBox(),
    ]);
    expect(Math.abs(first.x - wrapper.x)).toBeLessThan(2);
  });

  test("the header stays in view while the body scrolls (u-table--sticky-head)", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    const rows = Array.from({ length: 30 }, (_, i) => `<tr><th scope="row">Row ${i}</th><td>Value</td></tr>`);
    await openData(
      page,
      `<div id="w" class="u-table u-table--sticky-head" tabindex="0" role="region" aria-label="Long"><table><thead><tr><th scope="col">Name</th><th scope="col">Value</th></tr></thead><tbody>${rows.join("")}</tbody></table></div>`,
    );
    const region = page.locator("#w");
    await region.evaluate((el) => (el.scrollTop = 400));
    const [wrapper, head] = await Promise.all([
      region.boundingBox(),
      page.locator("#w thead th").first().boundingBox(),
    ]);
    expect(Math.abs(head.y - wrapper.y)).toBeLessThan(2);
  });

  test("a long unbroken word never widens the page", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    await openData(
      page,
      `<div class="u-table" tabindex="0" role="region" aria-label="Long"><table><thead><tr><th scope="col">Name</th><th scope="col">Link</th></tr></thead><tbody><tr><th scope="row">A</th><td>${"x".repeat(200)}</td></tr></tbody></table></div>`,
    );
    expect(await fitsWidth(page)).toBe(true);
  });
});

test.describe("stack (u-table--stack)", () => {
  const stack = () =>
    `<div class="u-table u-table--stack" tabindex="0" role="region" aria-label="Stacked"><table role="table"><thead role="rowgroup"><tr role="row"><th role="columnheader" scope="col">Name</th><th role="columnheader" scope="col">Role</th><th role="columnheader" scope="col" class="u-table__num">Open files</th><th role="columnheader" scope="col">Status</th></tr></thead><tbody role="rowgroup"><tr role="row"><th role="rowheader" scope="row">Jordan Rivera</th><td role="cell" data-u-label="Role">Example role</td><td role="cell" data-u-label="Open files" class="u-table__num">12</td><td role="cell" data-u-label="Status"><span class="u-tag">Active</span></td></tr></tbody></table></div>`;
  const box = (width, html) => `<div id="box" style="max-inline-size:${width}">${html}</div>`;

  test("below 40rem of its own width each row is a block, labeled from the header text", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await openData(page, box("24rem", stack()));
    const table = page.locator("#box .u-table--stack").first();
    // The container, not the viewport, chose: the viewport is 1280 wide.
    expect(
      await table
        .locator("tbody tr")
        .first()
        .evaluate((el) => getComputedStyle(el).display),
    ).toBe("block");
    const cell = table.locator("tbody td").first();
    expect(await cell.evaluate((el) => getComputedStyle(el, "::before").content)).toMatch(/Role/);
    expect(await cell.evaluate((el) => getComputedStyle(el).display)).toBe("grid");
    // The header row is still there for assistive technology, and takes no room.
    const head = await table.locator("thead").evaluate((el) => {
      const r = el.getBoundingClientRect();
      return { w: r.width, h: r.height, clip: getComputedStyle(el).clipPath };
    });
    expect(head.w).toBeLessThanOrEqual(1);
    expect(head.h).toBeLessThanOrEqual(1);
    await expect(table.locator("thead th")).toHaveCount(4);
    expect(await fitsWidth(page)).toBe(true);
  });

  test("with room it is an ordinary table", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await openData(page, box("60rem", stack()));
    const table = page.locator("#box .u-table--stack").first();
    expect(
      await table
        .locator("tbody tr")
        .first()
        .evaluate((el) => getComputedStyle(el).display),
    ).toBe("table-row");
    expect(
      await table
        .locator("tbody td")
        .first()
        .evaluate((el) => getComputedStyle(el, "::before").content),
    ).toMatch(/none|normal/);
  });

  test("a status row in a stacked table carries no label", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    await openData(
      page,
      `<div class="u-table u-table--stack" tabindex="0" role="region" aria-label="S"><table role="table"><thead role="rowgroup"><tr role="row"><th role="columnheader" scope="col">Name</th></tr></thead><tbody role="rowgroup"><tr role="row" class="u-table__status" data-u-state="empty"><td role="cell" colspan="1">No records.</td></tr></tbody></table></div>`,
    );
    const td = page.locator("td");
    expect(await td.evaluate((el) => getComputedStyle(el).display)).toBe("block");
    expect(await td.evaluate((el) => getComputedStyle(el, "::before").content)).toMatch(/none|normal/);
  });

  test("the stacked layout keeps table semantics in the browser's accessibility tree", async ({
    page,
    browserName,
  }) => {
    test.skip(browserName !== "chromium", "reads the Chromium accessibility tree");
    await page.setViewportSize({ width: 390, height: 800 });
    await openData(page, stack());
    const client = await page.context().newCDPSession(page);
    const { nodes } = await client.send("Accessibility.getFullAXTree");
    const roles = nodes.map((n) => n.role?.value);
    for (const role of ["table", "row", "cell", "columnheader", "rowheader"])
      expect(roles, role).toContain(role);
  });

  test("the stacked page fits at 320px, a 400% zoom of a desktop window", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await openData(page, markup);
    expect(await fitsWidth(page)).toBe(true);
  });
});

test.describe("numbers and empty values", () => {
  test("a number column is tabular and aligned at the end, mirrored in right-to-left", async ({ page }) => {
    for (const dir of ["ltr", "rtl"]) {
      await openData(page, markup, { dir });
      const cell = page.locator(".u-table__num").nth(1);
      const style = await cell.evaluate((el) => {
        const css = getComputedStyle(el);
        return { align: css.textAlign, numeric: css.fontVariantNumeric, wrap: css.whiteSpace };
      });
      expect(["end", dir === "ltr" ? "right" : "left"], dir).toContain(style.align);
      expect(style.numeric).toContain("tabular-nums");
      expect(style.wrap).toBe("nowrap");
    }
  });

  test("an unknown value keeps its place, is muted, and reads as Unknown", async ({ page }) => {
    await openData(page, markup);
    const cell = page.locator('td[data-u-state="unknown"]').first();
    expect(await cell.innerText()).toContain("—");
    expect(await cell.evaluate((el) => el.textContent)).toContain("Unknown");
    expect(await cell.locator(".u-sr").textContent()).toBe("Unknown");
  });
});

test("the example's status is the marker with a shape and its word, not a colored tag", async ({ page }) => {
  await openData(page, markup);
  expect(await page.locator(".u-tag--ok").count()).toBe(0);
  const marks = await page
    .locator(".u-status")
    .evaluateAll((els) => els.map((el) => getComputedStyle(el, "::before").content));
  expect(marks.length).toBeGreaterThan(2);
  for (const content of marks) expect(content).not.toMatch(/none|normal/);
  await expect(page.locator("td", { hasText: "Active" }).first()).toContainText("Active");
});

test.describe("status rows", () => {
  test("loading, empty and error each say what happened in words", async ({ page }) => {
    await openData(page, markup);
    const rows = page.locator(".u-table__status");
    expect(await rows.count()).toBe(3);
    await expect(page.locator('[aria-busy="true"] [role="status"]')).toHaveText("Loading the registry");
    await expect(page.locator('[data-u-state="empty"] td')).toHaveText("No records match these filters.");
    await expect(page.locator('[data-u-state="error"] td')).toContainText("could not be loaded");
    // The row spans every column.
    for (const row of await rows.all()) {
      const [cols, span] = await row.evaluate((tr) => [
        tr.closest("table").tHead.rows[0].cells.length,
        tr.cells[0].colSpan,
      ]);
      expect(span).toBe(cols);
    }
  });

  test("the action in an error row goes under the sentence at 390px", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    await openData(page, markup);
    const [text, button] = await page
      .locator('[data-u-state="error"] td')
      .evaluate((td) => [
        td.getBoundingClientRect().toJSON(),
        td.querySelector("button").getBoundingClientRect().toJSON(),
      ]);
    expect(button.top).toBeGreaterThanOrEqual(text.top + 20);
    const sentenceBottom = await page.locator('[data-u-state="error"] td').evaluate((td) => {
      const range = document.createRange();
      range.selectNodeContents(td.firstChild);
      return range.getBoundingClientRect().bottom;
    });
    expect(button.top).toBeGreaterThanOrEqual(sentenceBottom - 1);
  });

  test("partial and offline rows sit under the loaded rows and read in words", async ({ page }) => {
    await openData(
      page,
      `<div class="u-table" tabindex="0" role="region" aria-label="P"><table><thead><tr><th scope="col">Name</th></tr></thead><tbody><tr><th scope="row">A</th></tr><tr class="u-table__status" data-u-state="partial"><td>Some records could not be loaded.</td></tr><tr class="u-table__status" data-u-state="offline"><td>You are offline. Showing saved records.</td></tr></tbody></table></div>`,
    );
    const partial = page.locator('[data-u-state="partial"] td');
    expect(await partial.evaluate((el) => getComputedStyle(el).borderInlineStartWidth)).toBe("3px");
    await expect(page.locator('[data-u-state="offline"] td')).toContainText("offline");
  });
});

eachBundle(["table"], () =>
  test.describe("sorting", () => {
    const sortable = (rows) =>
      `<div class="u-table" tabindex="0" role="region" aria-label="Sortable"><table data-u-sortable><thead><tr><th scope="col" data-u-sort>Name</th><th scope="col" class="u-table__num" data-u-sort>Amount</th></tr></thead><tbody>${rows}</tbody></table></div>`;
    const names = (page) => page.locator("tbody th").allTextContents();

    test("pressing a header sorts the rows and sets aria-sort; unknown values stay last", async ({
      page,
    }) => {
      await openData(
        page,
        sortable(
          `<tr><th scope="row">Bravo</th><td class="u-table__num" data-u-value="10">$10</td></tr>` +
            `<tr><th scope="row">Alpha</th><td class="u-table__num" data-u-state="unknown"><span aria-hidden="true">—</span><span class="u-sr">Unknown</span></td></tr>` +
            `<tr><th scope="row">Charlie</th><td class="u-table__num" data-u-value="9">$9</td></tr>` +
            `<tr><th scope="row">Delta 10</th><td class="u-table__num" data-u-value="100">$100</td></tr>` +
            `<tr><th scope="row">Delta 9</th><td class="u-table__num" data-u-value="1">$1</td></tr>`,
        ),
        { scripts: ["strings.js", "interactions.js"] },
      );
      // Without mount() the headers are plain text.
      await expect(page.locator("th button")).toHaveCount(0);
      await page.evaluate(() => UniformInteractions.mount());
      await expect(page.locator("th button.u-sort")).toHaveCount(2);
      await expect(page.locator("table")).toHaveAttribute("data-u-ready", "");
      const name = page.getByRole("button", { name: "Name" });
      await name.click();
      await expect(page.locator("th", { hasText: "Name" })).toHaveAttribute("aria-sort", "ascending");
      expect(await names(page)).toEqual(["Alpha", "Bravo", "Charlie", "Delta 9", "Delta 10"]);
      await name.click();
      await expect(page.locator("th", { hasText: "Name" })).toHaveAttribute("aria-sort", "descending");
      expect(await names(page)).toEqual(["Delta 10", "Delta 9", "Charlie", "Bravo", "Alpha"]);
      // Numbers sort as numbers, the unknown value is last in both directions, and the other header resets.
      const amount = page.getByRole("button", { name: "Amount" });
      await amount.click();
      await expect(page.locator("th", { hasText: "Name" })).not.toHaveAttribute("aria-sort", /.+/);
      expect(await names(page)).toEqual(["Delta 9", "Charlie", "Bravo", "Delta 10", "Alpha"]);
      await amount.click();
      expect(await names(page)).toEqual(["Delta 10", "Bravo", "Charlie", "Delta 9", "Alpha"]);
    });

    test("the keyboard sorts, focus stays on the button, and status rows stay at the end", async ({
      page,
      browserName,
    }) => {
      await openData(
        page,
        sortable(
          `<tr><th scope="row">B</th><td class="u-table__num">2</td></tr><tr><th scope="row">A</th><td class="u-table__num">1</td></tr>` +
            `<tr class="u-table__status" data-u-state="partial"><td colspan="2">Some rows are missing.</td></tr>`,
        ),
        { scripts: ["strings.js", "interactions.js"] },
      );
      await page.evaluate(() => UniformInteractions.mount());
      const button = page.getByRole("button", { name: "Name" });
      await button.focus();
      await page.keyboard.press("Enter");
      await expect(button).toBeFocused();
      expect(await names(page)).toEqual(["A", "B"]);
      expect(await page.locator("tbody tr").last().getAttribute("data-u-state")).toBe("partial");
      await page.keyboard.press("Space");
      expect(await names(page)).toEqual(["B", "A"]);
      void browserName;
    });

    test("a header that already says it is sorted is sorted when the script mounts", async ({ page }) => {
      await openData(
        page,
        `<div class="u-table" tabindex="0" role="region" aria-label="Sorted"><table data-u-sortable><thead><tr><th scope="col" data-u-sort aria-sort="ascending">Name</th></tr></thead><tbody><tr><th scope="row">Charlie</th></tr><tr><th scope="row">Alpha</th></tr><tr><th scope="row">Bravo</th></tr></tbody></table></div>`,
        { scripts: ["strings.js", "interactions.js"] },
      );
      await page.evaluate(() => UniformInteractions.mount());
      expect(await names(page)).toEqual(["Alpha", "Bravo", "Charlie"]);
      await expect(page.locator("thead th")).toHaveAttribute("aria-sort", "ascending");
    });

    test("the catalog example's aria-sort is true before and after the script", async ({ page }) => {
      await openData(page, markup, { scripts: ["strings.js", "interactions.js"] });
      const first = () => page.locator("table[data-u-sortable] tbody th").allTextContents();
      const before = await first();
      expect(before).toEqual([...before].sort((a, b) => a.localeCompare(b)));
      await page.evaluate(() => UniformInteractions.mount());
      expect(await first()).toEqual(before);
    });

    test("a sortable header is the same height before and after the buttons are added", async ({ page }) => {
      await openData(page, markup, { scripts: ["strings.js", "interactions.js"] });
      const heights = () =>
        page
          .locator("table[data-u-sortable] th[data-u-sort]")
          .evaluateAll((ths) => ths.map((th) => Math.round(th.getBoundingClientRect().height)));
      const before = await heights();
      await page.evaluate(() => UniformInteractions.mount());
      await expect(page.locator("th button.u-sort").first()).toBeVisible();
      expect(await heights()).toEqual(before);
    });

    test("dispose restores plain headers and a second mount works", async ({ page }) => {
      await openData(page, sortable(`<tr><th scope="row">B</th><td>1</td></tr>`), {
        scripts: ["strings.js", "interactions.js"],
      });
      for (let i = 0; i < 2; i++) {
        const dispose = await page.evaluateHandle(() => UniformInteractions.mount());
        await expect(page.locator("th button")).toHaveCount(2);
        await dispose.evaluate((fn) => fn());
        await expect(page.locator("th button")).toHaveCount(0);
        await expect(page.locator("th", { hasText: "Name" })).toHaveText("Name");
        await expect(page.locator("table")).not.toHaveAttribute("data-u-ready", "");
      }
    });

    test("a sort button shows a pressed layer while it is pressed", async ({ page }) => {
      await openData(page, sortable(`<tr><th scope="row">B</th><td>1</td></tr>`), {
        scripts: ["strings.js", "interactions.js"],
      });
      await page.evaluate(() => UniformInteractions.mount());
      const button = page.getByRole("button", { name: "Name" });
      const bg = () => button.evaluate((el) => getComputedStyle(el).backgroundColor);
      const idle = await bg();
      const box = await button.boundingBox();
      await page.mouse.move(box.x + 4, box.y + 4);
      await page.mouse.down();
      expect(await bg()).not.toBe(idle);
      await page.mouse.up();
    });

    test("the sort arrow shows the state as a shape, and the button is a touch target", async ({ page }) => {
      await openData(page, markup, { scripts: ["strings.js", "interactions.js"] });
      await page.evaluate(() => UniformInteractions.mount());
      const shape = (selector) =>
        page
          .locator(selector)
          .first()
          .evaluate((el) => {
            const css = getComputedStyle(el, "::after");
            return `${css.clipPath}|${css.opacity}`;
          });
      const up = await shape('th[aria-sort="ascending"] .u-sort');
      const none = await shape("th[data-u-sort]:not([aria-sort]) .u-sort");
      expect(up).not.toBe(none);
      await page.getByRole("button", { name: "Open files" }).click();
      const down = await shape('th[aria-sort="ascending"] .u-sort');
      expect(down).toBe(up);
      await page.getByRole("button", { name: "Open files" }).click();
      expect(await shape('th[aria-sort="descending"] .u-sort')).not.toBe(up);
      const height = await page
        .locator(".u-sort")
        .first()
        .evaluate((el) => el.getBoundingClientRect().height);
      expect(height).toBeGreaterThanOrEqual(44);
    });
  }),
);

test.describe("right-to-left, forced colors and increased contrast", () => {
  test("the sticky column sticks to the start edge in right-to-left", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    await openData(page, wide("u-table--sticky-col"), { dir: "rtl" });
    const region = page.locator("#w");
    await region.evaluate((el) => (el.scrollLeft = -el.scrollWidth));
    const [wrapper, first] = await Promise.all([
      region.boundingBox(),
      page.locator("#w tbody th").first().boundingBox(),
    ]);
    expect(Math.abs(first.x + first.width - (wrapper.x + wrapper.width))).toBeLessThan(2);
  });

  test("in forced colors the arrow, the focus ring and the stacked layout remain", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    await openData(page, markup, { scripts: ["strings.js", "interactions.js"] });
    await page.evaluate(() => UniformInteractions.mount());
    await page.emulateMedia({ forcedColors: "active" });
    test.skip(
      !(await page.evaluate(() => matchMedia("(forced-colors: active)").matches)),
      "no forced colors here",
    );
    const arrow = await page
      .locator("th[aria-sort] .u-sort")
      .first()
      .evaluate((el) => {
        const css = getComputedStyle(el, "::after");
        return { bg: css.backgroundColor, opacity: css.opacity };
      });
    expect(arrow.opacity).toBe("1");
    expect(arrow.bg).not.toBe("rgba(0, 0, 0, 0)");
    const region = page.locator(".u-table").first();
    await region.focus();
    expect(await region.evaluate((el) => getComputedStyle(el).outlineStyle)).not.toBe("none");
    expect(
      await page
        .locator(".u-table--stack tbody tr")
        .first()
        .evaluate((el) => getComputedStyle(el).display),
    ).toBe("block");
  });

  test("with more contrast the rules between rows are at least 3:1 against the surface", async ({ page }) => {
    for (const theme of ["dark", "light"]) {
      await openData(page, markup, { theme, contrast: "more" });
      const [border, surface] = await page.evaluate(() => {
        const probe = document.createElement("div");
        probe.style.color = "var(--u-color-surface)";
        document.body.append(probe);
        const surface = getComputedStyle(probe).color;
        probe.remove();
        return [getComputedStyle(document.querySelector(".u-table td")).borderBottomColor, surface];
      });
      const rgb = (css) =>
        css
          .match(/\d+/g)
          .slice(0, 3)
          .map((v) => Number(v) / 255);
      expect(contrast(rgb(border), rgb(surface)), theme).toBeGreaterThanOrEqual(3);
    }
  });
});

test.describe("no JavaScript", () => {
  test("the example renders, the region is focusable and nothing depends on a script", async ({
    browser,
  }) => {
    const context = await browser.newContext({
      javaScriptEnabled: false,
      viewport: { width: 390, height: 800 },
    });
    const p = await context.newPage();
    await openData(p, markup);
    await expect(p.locator(".u-table--stack")).toBeVisible();
    expect(await p.locator("th[data-u-sort] button").count()).toBe(0);
    expect(await fitsWidth(p)).toBe(true);
    await context.close();
  });
});
