import { test, expect } from "@playwright/test";
import { SITE } from "./support/browser.mjs";

// Tags are ledger tags: a neutral surface and a hairline border everywhere (table cell, list row, card,
// standalone); a status tag adds a 2px inline-start edge in its color. Tags never break inside a word, and text
// tables fit a phone.
for (const theme of ["dark", "light"]) {
  test(`tags are a hairline ledger, in a table, a list and on their own (${theme})`, async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto("/workflows/workspace.html");
    await page.evaluate((t) => document.documentElement.setAttribute("data-u-theme", t), theme);
    const tags = await page.locator(".u-tag").evaluateAll((els) =>
      els.map((el) => {
        const s = getComputedStyle(el);
        const where = el.closest("td") ? "table" : el.closest("li") ? "list" : "standalone";
        return {
          where,
          status: /u-tag--/.test(el.className),
          hairline: [s.borderTopWidth, s.borderRightWidth, s.borderBottomWidth],
          start: s.borderInlineStartWidth,
          borderColor: s.borderTopColor,
          edgeColor: s.borderInlineStartColor,
          fill: s.backgroundColor,
          text: s.color,
        };
      }),
    );
    expect(new Set(tags.map((t) => t.where))).toEqual(new Set(["table", "list", "standalone"]));
    for (const t of tags) {
      expect(t.hairline, t.where).toEqual(["1px", "1px", "1px"]);
      expect(t.borderColor, t.where).not.toBe("rgba(0, 0, 0, 0)");
      expect(t.fill, t.where).not.toBe("rgba(0, 0, 0, 0)");
      // A neutral surface, the same for every tag, never a tint of the status.
      expect(t.fill, t.where).toBe(tags[0].fill);
      expect(t.start, t.where).toBe(t.status ? "2px" : "1px");
      expect(t.edgeColor === t.borderColor, t.where).toBe(!t.status);
      expect(t.text, t.where).toBe(tags[0].text);
    }
    expect(tags.some((t) => t.status)).toBe(true);
  });
}

test("a tag in a squeezed container wraps between words and never inside one", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto("/workflows/workspace.html");
  const result = await page.evaluate(() => {
    const host = document.createElement("div");
    // Set the width through CSSOM: an inline style attribute is rejected by the fixture's CSP.
    host.style.width = "72px";
    host.innerHTML =
      '<span class="u-tag u-tag--warn">Pending</span>' + '<span class="u-tag">Two words here</span>';
    document.body.append(host);
    const [one, many] = host.querySelectorAll(".u-tag");
    const textLines = (el) => {
      const range = document.createRange();
      range.selectNodeContents(el);
      return new Set(Array.from(range.getClientRects(), (rect) => Math.round(rect.top))).size;
    };
    const out = { oneLines: textLines(one), manyLines: textLines(many) };
    host.remove();
    return out;
  });
  expect(result.oneLines).toBe(1);
  expect(result.manyLines).toBeGreaterThan(1);
  // "Two words here" wraps at most between its three words.
  expect(result.manyLines).toBeLessThanOrEqual(3);
});

for (const width of [390, 320]) {
  for (const path of ["/workflows/workspace.html", "/workflows/agent-test.html"]) {
    test(`${path} table keeps readable text columns at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 });
      await page.goto(path);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      const narrow = await page.locator(".u-table th[scope=row], .u-table td").evaluateAll((cells) =>
        cells
          .filter(
            (c) => c.getClientRects().length && c.textContent.trim().length > 6 && !c.querySelector("button"),
          )
          .map((c) => {
            const probe = document.createElement("span");
            probe.textContent = "0";
            probe.style.cssText = "position:absolute;visibility:hidden";
            c.appendChild(probe);
            const ch = probe.getBoundingClientRect().width;
            probe.remove();
            return { text: c.textContent.trim().slice(0, 24), chars: c.getBoundingClientRect().width / ch };
          })
          .filter((c) => c.chars < 6),
      );
      expect(narrow).toEqual([]);
    });
  }
}

test("a toast floats: raised fill, visible edge, elevation shadow and an enter animation", async ({
  page,
}) => {
  await page.goto(SITE + "/components/#toast");
  await page.locator("#toast-archive").click();
  const toast = page.locator(".u-toast").first();
  await expect(toast).toBeVisible();
  const s = await toast.evaluate((el) => {
    const c = getComputedStyle(el);
    return {
      shadow: c.boxShadow,
      edge: c.borderTopColor,
      fill: c.backgroundColor,
      animation: c.animationName,
    };
  });
  expect(s.shadow).not.toBe("none");
  expect(s.edge).not.toBe("rgba(0, 0, 0, 0)");
  expect(s.fill).not.toBe("rgba(0, 0, 0, 0)");
  expect(s.animation).toContain("u-overlay-in");
});

test("the playground searchable collection stacks on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(SITE + "/playground/#searchable-collection");
  await expect(
    page.frameLocator("#live-preview").getByRole("heading", { name: "Document collection", exact: true }),
  ).toBeVisible();
  const preview = page.frameLocator("#live-preview");
  const table = preview.locator(".u-table--stack").first();
  await expect(table).toBeVisible();
  expect(
    await preview.locator("body").evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  ).toBe(true);
  const border = await preview
    .locator(".u-table td .u-tag")
    .first()
    .evaluate((el) => getComputedStyle(el).borderTopColor);
  // The hairline of a ledger tag, not a transparent border.
  expect(border).not.toBe("rgba(0, 0, 0, 0)");
});

// A system-color border and edge replace the fills while all four status markers stay visible.
test("forced colors preserve tag borders and contrasting status markers", async ({ page }) => {
  await page.emulateMedia({ forcedColors: "active" });
  await page.goto("/workflows/workspace.html");
  const tags = await page.evaluate(() => {
    const host = document.createElement("div");
    host.innerHTML = ["ok", "warn", "danger", "info"]
      .map((status) => `<span class="u-tag u-tag--${status}">${status}</span>`)
      .join("");
    document.body.append(host);
    const result = Array.from(host.children, (el) => {
      const tag = getComputedStyle(el);
      const marker = getComputedStyle(el, "::before");
      return {
        border: tag.borderTopColor,
        shape: marker.clipPath,
        fill: marker.backgroundColor,
        page: getComputedStyle(document.body).backgroundColor,
        edge: tag.borderInlineStartColor,
      };
    });
    host.remove();
    return result;
  });
  for (const tag of tags) {
    expect(tag.border).not.toBe("rgba(0, 0, 0, 0)");
    expect(tag.shape).toMatch(/^polygon\(/);
    expect(tag.fill).not.toBe(tag.page);
    expect(tag.edge).not.toBe(tag.page);
  }
});
