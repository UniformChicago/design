import { test, expect } from "@playwright/test";
import { SITE } from "./support/browser.mjs";

// Tags are a soft fill with no outline anywhere (table cell, list row, card, standalone), never break inside
// a word, and text tables fit a phone.
for (const theme of ["dark", "light"]) {
  test(`tags are filled, not outlined, in a table, a list and on their own (${theme})`, async ({ page }) => {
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
          borderColor: s.borderTopColor,
          fill: s.backgroundColor,
          text: s.color,
        };
      }),
    );
    expect(new Set(tags.map((t) => t.where))).toEqual(new Set(["table", "list", "standalone"]));
    for (const t of tags) {
      expect(t.borderColor, t.where).toBe("rgba(0, 0, 0, 0)");
      expect(t.fill, t.where).not.toBe("rgba(0, 0, 0, 0)");
      expect(t.fill, t.where).not.toBe(t.text);
    }
    // A status wash differs from the plain one, so the fill carries the status too.
    const fills = new Set(tags.filter((t) => t.status).map((t) => t.fill));
    expect(fills.size).toBeGreaterThanOrEqual(2);
    expect(fills.has(tags.find((t) => !t.status).fill)).toBe(false);
  });
}

test("a tag in a squeezed table cell wraps between words and never inside one", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto("/workflows/workspace.html");
  const result = await page.evaluate(() => {
    const host = document.createElement("div");
    host.className = "u-table";
    host.innerHTML =
      '<table style="inline-size:40px"><tbody><tr><td><span class="u-tag u-tag--warn">Pending</span></td>' +
      '<td><span class="u-tag">Two words here</span></td></tr></tbody></table>';
    document.body.append(host);
    const [one, many] = host.querySelectorAll(".u-tag");
    const line = parseFloat(getComputedStyle(one).lineHeight);
    const out = {
      oneLines: Math.round((one.getBoundingClientRect().height - 10) / line),
      manyLines: Math.round((many.getBoundingClientRect().height - 10) / line),
    };
    host.remove();
    return out;
  });
  expect(result.oneLines).toBe(1);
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
  await page.goto(SITE + "/#toast");
  await page.locator("#toast-archive").click();
  const toast = page.locator(".u-toast").first();
  await expect(toast).toBeVisible();
  const s = await toast.evaluate((el) => {
    const c = getComputedStyle(el);
    return {
      shadow: c.boxShadow,
      edge: c.borderTopColor,
      image: c.backgroundImage,
      animation: c.animationName,
    };
  });
  expect(s.shadow).not.toBe("none");
  expect(s.edge).not.toBe("rgba(0, 0, 0, 0)");
  expect(s.image).not.toBe("none");
  expect(s.animation).toContain("u-toast-in");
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
  expect(border).toBe("rgba(0, 0, 0, 0)");
});
