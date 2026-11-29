import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";
import { SITE } from "./support/browser.mjs";
import { DEMO_SPECS, componentCases } from "../build/component-demo.mjs";

const catalog = JSON.parse(readFileSync(new URL("../dist/catalog.json", import.meta.url), "utf8"));
const ids = [...catalog.foundations, ...catalog.components, ...catalog.patterns].map((e) => e.id);
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"];
const overflow = (page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

test("every catalog entry has a page, with no overflow at 320 and 1280 and axe clean in both themes", async ({
  page,
}) => {
  test.setTimeout(600_000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  for (const id of [...ids, ""]) {
    const response = await page.goto(`${SITE}/docs/${id ? id + "/" : ""}`);
    expect(response.status(), id).toBe(200);
    await expect(page.locator("h1"), id).toHaveCount(1);
    for (const width of [320, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      expect(await overflow(page), `${id} at ${width}`).toBeLessThanOrEqual(0);
    }
    await page.evaluate(async () => {
      const anims = Array.from(document.querySelectorAll("[data-u-arrive] *")).flatMap((el) =>
        el.getAnimations(),
      );
      await Promise.all(anims.map((a) => a.finished));
    });
    for (const theme of ["light", "dark"]) {
      await page.evaluate((t) => document.documentElement.setAttribute("data-u-theme", t), theme);
      const found = (await new AxeBuilder({ page }).setLegacyMode().withTags(TAGS).analyze()).violations.map(
        (v) => `${v.id}: ${v.nodes.length}`,
      );
      expect(found, `${id} (${theme})`).toEqual([]);
    }
  }
  expect(errors).toEqual([]);
});

test("the docs home links each section to its page", async ({ page }) => {
  await page.goto(SITE + "/components/");
  const link = page.locator("#tags .s-ref a");
  await expect(link).toHaveText(/Full reference/);
  await expect(link).toHaveAttribute("href", "../docs/status/");
  await expect(page.locator(".s-side li a[href='../docs/']")).toHaveCount(1);
});

test("a page shows the demo, its HTML closed with a visible Copy, tests and related", async ({ page }) => {
  await page.goto(SITE + "/docs/status/");
  await expect(page.locator(".s-example .dp-demo-stage .u-tag").first()).toBeVisible();
  expect(await page.locator(".s-example details").evaluate((d) => d.open)).toBe(false);
  await expect(page.locator(".s-example .s-source__copy")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Tests" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Related" })).toBeVisible();
});

const searchBox = (page) =>
  page.locator(".s-search--header input, .s-search--sheet input").filter({ visible: true });

for (const route of ["/components/", "/docs/button/"]) {
  test(`command shortcut uses shared search on ${route}`, async ({ page, isMobile }) => {
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto(SITE + route);
    await page.waitForFunction(() => document.documentElement.dataset.sSearch === "on");
    if (!isMobile) await page.locator(".s-brand").focus();
    await page.keyboard.press("ControlOrMeta+k");
    const input = searchBox(page);
    await expect(input).toBeFocused();
    await input.fill("button");
    await expect(page.locator(".s-results__option").filter({ visible: true }).first()).toHaveAttribute(
      "href",
      /\/docs\/button\/$/,
    );
    await page.keyboard.press("Escape");
    if (!isMobile) await expect(page.locator(".s-brand")).toBeFocused();
    expect(errors).toEqual([]);
    await expect(page.locator("#s-palette-backdrop")).toHaveCount(0);
  });
}

test("shared search recovers after its index fails to load", async ({ page }) => {
  await page.route("**/docs/search.json", (route) => route.abort());
  await page.goto(SITE + "/components/");
  await page.waitForFunction(() => document.documentElement.dataset.sSearch === "on");
  await page.keyboard.press("ControlOrMeta+k");
  const input = searchBox(page);
  await input.fill("button");
  await expect(page.locator(".s-results__none").filter({ visible: true })).toContainText("unavailable");
  await page.unroute("**/docs/search.json");
  await input.fill("buttons");
  await expect(page.locator(".s-results__option").filter({ visible: true }).first()).toHaveAttribute(
    "href",
    /\/docs\/button\/$/,
  );
  await input.fill("zzzznothingmatches");
  await expect(page.locator(".s-results__none").filter({ visible: true })).toContainText("Nothing matches");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(SITE + "/components/");
});

test("search: '/' focuses it, 'listing status' finds Tags, arrows and Enter pick a result", async ({
  page,
  isMobile,
}) => {
  await page.goto(SITE + "/docs/button/");
  await page.waitForFunction(() => document.documentElement.dataset.sSearch === "on");
  if (isMobile) {
    await page.getByRole("link", { name: "Contents" }).click();
  } else {
    await page.keyboard.press("/");
    await expect(searchBox(page).first()).toBeFocused();
  }
  const input = searchBox(page).first();
  await input.fill("listing status");
  const options = page.locator(".s-results:visible [role=option]");
  await expect(options.first()).toContainText("Tag and status");
  await expect(options.first()).toHaveAttribute("aria-selected", "true");
  // Results are grouped, and the arrow keys move through them.
  expect(await page.locator(".s-results:visible [role=group]").count()).toBeGreaterThan(0);
  if ((await options.count()) > 1) {
    await input.press("ArrowDown");
    await expect(options.nth(1)).toHaveAttribute("aria-selected", "true");
    await input.press("ArrowUp");
    await expect(options.first()).toHaveAttribute("aria-selected", "true");
  }
  await input.press("Enter");
  await expect(page).toHaveURL(/\/docs\/status\/$/);
});

test("search: Escape closes the results, then clears the field", async ({ page, isMobile }) => {
  await page.goto(SITE + "/docs/");
  await page.waitForFunction(() => document.documentElement.dataset.sSearch === "on");
  const input = page.locator(isMobile ? ".s-search--page input" : ".s-search--header input");
  await input.fill("photo");
  await expect(page.locator(".s-results:visible")).toHaveCount(1);
  await input.press("Escape");
  await expect(page.locator(".s-results:visible")).toHaveCount(0);
  await input.press("Escape");
  await expect(input).toHaveValue("");
});

test("on the docs home '/' reaches the site search", async ({ page, isMobile }) => {
  test.skip(isMobile, "a phone opens Contents instead");
  await page.goto(SITE + "/");
  await page.waitForFunction(() => document.documentElement.dataset.sSearch === "on");
  await page.keyboard.press("/");
  await expect(page.locator(".s-search--header input")).toBeFocused();
});

// Reference pages show selection guidance; the full catalog remains available to agents.
const COMPLETE = ["card", "dialog", "field", "status", "map-list", "layout"];
for (const id of COMPLETE) {
  test(`the ${id} page renders selection guidance`, async ({ page }) => {
    const entry = [...catalog.foundations, ...catalog.components, ...catalog.patterns].find(
      (e) => e.id === id,
    );
    await page.goto(`${SITE}/docs/${id}/`);
    const guide = page.locator("#dp-guide");
    await expect(page.getByRole("heading", { name: "When to use it" })).toBeVisible();
    await expect(guide.locator("dl.u-facts")).toBeVisible();
    for (const term of ["Use when", "Use instead", "When not to use it"])
      await expect(guide.locator("dt", { hasText: term })).toBeVisible();
    await expect(guide).toContainText(entry.useWhen);
    for (const line of entry.whenNotToUse) await expect(guide).toContainText(line);
    // Each alternative is a link to its page, with the reason to pick it.
    for (const alt of entry.useInstead) {
      await expect(guide.locator(`a[href$="/docs/${alt.id}/"]`).first()).toBeVisible();
      await expect(guide).toContainText(alt.when);
    }
    expect(await overflow(page)).toBeLessThanOrEqual(0);
  });
}

test("every reference page shows selection guidance", async ({ page }) => {
  // Every entry has guidance; no page is silently exempted.
  expect(ids.length).toBeGreaterThan(0);
  for (const id of ids) {
    await page.goto(`${SITE}/docs/${id}/`);
    const guide = page.locator("#dp-guide");
    for (const term of ["Use when", "When not to use"])
      await expect(guide.locator("dt", { hasText: term }), `${id}: ${term}`).toBeVisible();
  }
});

test("component demos switch cases and keep exported HTML synchronized without demo chrome", async ({
  page,
}) => {
  test.setTimeout(300_000);
  const demoIds = Object.keys(DEMO_SPECS);
  expect(demoIds).toHaveLength(43);
  for (const id of demoIds) {
    await page.goto(`${SITE}/docs/${id}/`);
    const demo = page.locator(`[data-component-demo="${id}"]`);
    await expect(demo, id).toBeVisible();
    const control = demo.locator(".dp-card-control");
    const radios = demo.locator(`input[name="${id}-demo-state"]`);
    const count = await radios.count();
    expect(count, `${id}: a useful default`).toBeGreaterThanOrEqual(1);
    if (count > 1) await expect(control, `${id}: toolbar visible`).toBeVisible();
    else await expect(control).toBeHidden();

    const code = demo.locator(`#${id}-demo-code`);
    const firstHtml = await code.textContent();
    expect(firstHtml, `${id}: non-empty initial source`).toBeTruthy();
    expect(firstHtml, `${id}: no rebased paths in source`).not.toContain("../../");
    expect(firstHtml, `${id}: no demo chrome in source`).not.toContain("dp-card-toolbar");

    for (let index = 1; index < count; index++) {
      await radios.nth(index).check();
      const secondHtml = await code.textContent();
      expect(secondHtml, `${id}: source updates on case switch`).toBeTruthy();
      expect(secondHtml, `${id}: no rebased paths in second case`).not.toContain("../../");
      expect(await overflow(page), `${id}: no overflow after case switch`).toBeLessThanOrEqual(0);
    }
  }
});

test("B01 (button, field, select): every case, textarea sync, validation recovery, failure/retry and attempt-key lifecycle", async ({
  page,
}) => {
  test.setTimeout(180_000);

  // 1. Every B01 case at phone/desktop widths in both themes; the page smoke test also covers 320px.
  for (const scheme of ["light", "dark"]) {
    await page.emulateMedia({ colorScheme: scheme });
    for (const id of ["button", "field", "select"]) {
      for (const width of [390, 1440]) {
        await page.setViewportSize({ width, height: 800 });
        await page.goto(`${SITE}/docs/${id}/`);
        const demo = page.locator(`[data-component-demo="${id}"]`);
        const radios = demo.locator(`input[name="${id}-demo-state"]`);
        const count = await radios.count();
        expect(count).toBeGreaterThan(0);
        for (let i = 0; i < count; i++) {
          const radio = radios.nth(i);
          const val = await radio.getAttribute("value");
          await radio.check();
          await expect(demo.locator(`#${id}-demo-preview`)).toHaveAttribute("data-demo-case", val);
          const src = await demo.locator(`#${id}-demo-code`).textContent();
          expect(src, `${id}/${val} at ${width}px: non-empty source`).toBeTruthy();
          expect(src).not.toContain("../../");
          expect(src).not.toContain("dp-card-toolbar");
          expect(await overflow(page), `${id}/${val} at ${width}px: zero overflow`).toBeLessThanOrEqual(0);
        }
      }
    }
  }

  await page.setViewportSize({ width: 1280, height: 800 });

  // 2. Button (/docs/button/): pressed toggle, busy focusability, and failure -> preserved key -> retry -> rotated key
  await page.goto(`${SITE}/docs/button/`);
  const btnDemo = page.locator('[data-component-demo="button"]');
  const btnCode = btnDemo.locator("#button-demo-code");
  await btnDemo.locator('input[name="button-demo-state"][value="default"]').check();
  await expect(btnDemo.locator("#button-demo-preview button")).toHaveCount(2);
  await expect(btnDemo.getByRole("button", { name: "Save changes", exact: true })).toBeVisible();
  await btnDemo.locator('input[name="button-demo-state"][value="icon-overlay"]').check();
  await expect(btnCode).toContainText('aria-pressed="false"');
  await btnDemo.locator("#button-demo-preview [aria-pressed]").first().click();
  await expect(btnCode).toContainText('aria-pressed="true"');

  await btnDemo.locator('input[name="button-demo-state"][value="busy"]').check();
  const busyBtn = btnDemo.locator('#button-demo-preview button[aria-busy="true"]');
  await busyBtn.focus();
  await expect(busyBtn).toBeFocused();
  expect(await busyBtn.evaluate((el) => el.disabled)).toBe(false);

  await btnDemo.locator('input[name="button-demo-state"][value="retry"]').check();
  const btnRetryKey = btnDemo.locator("#button-demo-preview [data-u-attempt-key]");
  expect(await btnRetryKey.inputValue()).toBe("attempt-showing-01");
  await expect(btnCode).toContainText('value="attempt-showing-01"');

  const sendShowing = btnDemo.getByRole("button", { name: "Send showing request" });
  await sendShowing.click();
  // First attempt fails and preserves attempt-showing-01
  await expect(btnDemo.locator("#button-retry-status")).toHaveText("Something went wrong. Try again.");
  expect(await btnRetryKey.inputValue()).toBe("attempt-showing-01");
  await expect(btnCode).toContainText("Something went wrong. Try again.");
  await expect(btnCode).toContainText('value="attempt-showing-01"');

  // Second attempt (retry) succeeds and rotates the attempt key
  await sendShowing.click();
  await expect(btnDemo.locator("#button-retry-status")).toHaveText("");
  const rotatedBtnKey = await btnRetryKey.inputValue();
  expect(rotatedBtnKey).toBeTruthy();
  expect(rotatedBtnKey).not.toBe("attempt-showing-01");
  await expect(btnCode).toContainText(`value="${rotatedBtnKey}"`);

  // 3. Field (/docs/field/): textarea textContent sync, empty submit error summary, and failure/retry input + key preservation
  await page.goto(`${SITE}/docs/field/`);
  const fieldDemo = page.locator('[data-component-demo="field"]');
  const fieldCode = fieldDemo.locator("#field-demo-code");
  await fieldDemo.locator('input[name="field-demo-state"][value="default"]').check();

  // Textarea edits synchronize as textContent, never as a value="" attribute
  await fieldDemo.locator("#ex-notes").fill("Closing requested before June 30.");
  await expect(fieldCode).toContainText(
    '<textarea id="ex-notes" name="notes" rows="3">Closing requested before June 30.</textarea>',
  );
  expect(await fieldCode.textContent()).not.toMatch(/<textarea[^>]*\bvalue=/i);

  // Empty submit triggers error summary, aria-invalid, and syncs to exported HTML
  await fieldDemo.getByRole("button", { name: "Send offer" }).click();
  const summary = fieldDemo.locator("[data-u-error-summary]");
  await expect(summary).toBeVisible();
  await expect(summary).toBeFocused();
  await expect(fieldCode).toContainText('aria-invalid="true"');
  await summary.getByRole("link", { name: "Enter the property address." }).click();
  await expect(fieldDemo.locator("#ex-deal")).toBeFocused();
  await fieldDemo.locator("#ex-deal").fill("412 Cedar Lane");
  await expect(fieldDemo.locator("#ex-deal")).not.toHaveAttribute("aria-invalid", /./);

  // Controlled failure & retry case on /docs/field/
  await fieldDemo.locator('input[name="field-demo-state"][value="retry-recovery"]').check();
  const offerKeyInput = fieldDemo.locator("#field-demo-preview [data-u-attempt-key]");
  expect(await offerKeyInput.inputValue()).toBe("attempt-offer-01");
  await fieldDemo.locator("#retry-price").fill("650,000");
  await fieldDemo.locator("#retry-notes").fill("Include radon mitigation credit of $1,500.");
  await expect(fieldCode).toContainText(
    '<textarea id="retry-notes" name="notes" rows="2">Include radon mitigation credit of $1,500.</textarea>',
  );
  expect(await fieldCode.textContent()).not.toMatch(/<textarea[^>]*\bvalue=/i);

  const sendOffer = fieldDemo.getByRole("button", { name: "Send offer" });
  await sendOffer.click();
  // First submit fails: inputs, textarea and attempt key are all preserved
  await expect(fieldDemo.locator("#field-demo-preview .u-form-footer [role='status']")).toHaveText(
    "Something went wrong. Try again.",
  );
  expect(await fieldDemo.locator("#retry-deal").inputValue()).toBe("412 Cedar Lane");
  expect(await fieldDemo.locator("#retry-price").inputValue()).toBe("650,000");
  expect(await fieldDemo.locator("#retry-notes").inputValue()).toBe(
    "Include radon mitigation credit of $1,500.",
  );
  expect(await offerKeyInput.inputValue()).toBe("attempt-offer-01");
  await expect(fieldCode).toContainText("Something went wrong. Try again.");
  await expect(fieldCode).toContainText('value="attempt-offer-01"');
  await expect(fieldCode).toContainText(
    '<textarea id="retry-notes" name="notes" rows="2">Include radon mitigation credit of $1,500.</textarea>',
  );

  // Retry succeeds: error clears, inputs and textarea stay preserved, and attempt key rotates
  await sendOffer.click();
  await expect(fieldDemo.locator("#field-demo-preview .u-form-footer [role='status']")).toHaveText("");
  const rotatedOfferKey = await offerKeyInput.inputValue();
  expect(rotatedOfferKey).toBeTruthy();
  expect(rotatedOfferKey).not.toBe("attempt-offer-01");
  await expect(fieldCode).toContainText(`value="${rotatedOfferKey}"`);
  await expect(fieldCode).toContainText(
    '<textarea id="retry-notes" name="notes" rows="2">Include radon mitigation credit of $1,500.</textarea>',
  );

  // Error summary case clears live when fixed
  await fieldDemo.locator('input[name="field-demo-state"][value="error-summary"]').check();
  await fieldDemo.locator("#field-demo-preview [data-u-error-summary] a").click();
  await expect(fieldDemo.locator("#field-summary-deal")).toBeFocused();
  await fieldDemo.locator("#field-summary-deal").fill("1842 Ridgewood Lane");
  await expect(fieldDemo.locator("#field-summary-deal")).not.toHaveAttribute("aria-invalid", /./);
  await expect(fieldDemo.locator("#field-demo-preview [data-u-error-summary]")).toBeHidden();
  await expect(fieldCode).toContainText('value="1842 Ridgewood Lane"');

  // 4. Select (/docs/select/): option sync, required validation, live clear, and submit key rotation
  await page.goto(`${SITE}/docs/select/`);
  const selectDemo = page.locator('[data-component-demo="select"]');
  const selectCode = selectDemo.locator("#select-demo-code");
  await selectDemo.locator("#example-status").selectOption({ label: "Under contract" });
  const exportedSelect = (selector) =>
    selectCode.evaluate((node, selector) => {
      const element = new DOMParser().parseFromString(node.textContent, "text/html").querySelector(selector);
      return { value: element.value, readonly: element.hasAttribute("readonly") };
    }, selector);
  await expect
    .poll(() => exportedSelect("#example-status"))
    .toEqual({ value: "Under contract", readonly: false });

  await selectDemo.locator('input[name="select-demo-state"][value="required"]').check();
  const selectKeyInput = selectDemo.locator("#select-demo-preview [data-u-attempt-key]");
  expect(await selectKeyInput.inputValue()).toBe("attempt-packet-01");
  await selectDemo.getByRole("button", { name: "Generate packet" }).click();
  await expect(selectDemo.locator("#select-property-type")).toHaveAttribute("aria-invalid", "true");
  await expect(selectCode).toContainText('aria-invalid="true"');

  await selectDemo.locator("#select-property-type").selectOption("single-family");
  await expect(selectDemo.locator("#select-property-type")).not.toHaveAttribute("aria-invalid", /./);
  await selectDemo.getByRole("button", { name: "Generate packet" }).click();
  await expect(selectDemo.locator("#select-demo-preview .u-form-footer [role='status']")).toHaveText("");
  const rotatedSelectKey = await selectKeyInput.inputValue();
  expect(rotatedSelectKey).not.toBe("attempt-packet-01");
  await expect(selectCode).toContainText(`value="${rotatedSelectKey}"`);

  await selectDemo.locator('input[name="select-demo-state"][value="invalid"]').check();
  await expect(selectDemo.locator("#select-financing")).toHaveAttribute("aria-invalid", "true");
  await selectDemo.locator("#select-financing").selectOption("cash");
  await expect(selectDemo.locator("#select-financing")).not.toHaveAttribute("aria-invalid", /./);
  await expect.poll(() => exportedSelect("#select-financing")).toEqual({ value: "cash", readonly: false });

  // 5. Toast (/docs/toast/): exported script wiring and working Undo callback
  await page.goto(`${SITE}/docs/toast/`);
  const toastDemo = page.locator('[data-component-demo="toast"]');
  const toastCode = toastDemo.locator("#toast-demo-code");
  await expect(toastCode).toContainText('src="toast-example.js"');
  await expect(toastDemo.locator("#toast-demo-js")).toContainText("mountToastExample");
  await toastDemo.locator("#toast-archive").click();
  await expect(toastDemo.locator("#toast-status")).toHaveText("Listing archived.");
  await expect(toastCode).toContainText("Listing archived.");
  await page.locator(".u-toast").getByRole("button", { name: "Undo" }).click();
  await expect(toastDemo.locator("#toast-status")).toHaveText("Listing restored to active.");
  await expect(toastCode).toContainText("Listing restored to active.");
});

test("a settled submission cannot overwrite a newly selected demo case", async ({ page }) => {
  await page.goto(`${SITE}/docs/button/`);
  const expected = await page.evaluate(() => {
    const demo = document.querySelector('[data-component-demo="button"]');
    const stage = demo.querySelector("#button-demo-preview");
    stage.dispatchEvent(
      new CustomEvent("uniform:submit", {
        detail: {
          waitUntil: (pending) => {
            window.__oldDemoSubmission = pending;
          },
        },
      }),
    );
    const radio = demo.querySelector('input[value="disabled"]');
    radio.checked = true;
    radio.dispatchEvent(new Event("change", { bubbles: true }));
    return {
      caption: demo.querySelector("#button-demo-caption").textContent,
      source: demo.querySelector("#button-demo-code").textContent,
    };
  });
  await page.evaluate(async () => {
    await window.__oldDemoSubmission;
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
  const demo = page.locator('[data-component-demo="button"]');
  await expect(demo.locator("#button-demo-caption")).toHaveText(expected.caption);
  await expect(demo.locator("#button-demo-code")).toHaveText(expected.source);
  await expect(demo.locator("#button-demo-preview")).toHaveAttribute("data-demo-case", "disabled");
});

test("sorted table HTML preserves both row order and the announced sort direction", async ({ page }) => {
  await page.goto(`${SITE}/docs/table/`);
  const demo = page.locator('[data-component-demo="table"]');
  await demo.locator('input[value="sortable"]').check();
  const table = demo.locator("#table-demo-preview table");
  await table.getByRole("button", { name: "Broker" }).click();
  const rows = (await table.locator('tbody th[scope="row"]').allTextContents()).map((text) => text.trim());
  await expect(table.locator("thead th").first()).toHaveAttribute("aria-sort", "descending");
  const exported = () =>
    demo.locator("#table-demo-code").evaluate((code) => {
      const doc = new DOMParser().parseFromString(code.textContent, "text/html");
      return {
        sort: doc.querySelector("thead th").getAttribute("aria-sort"),
        rows: [...doc.querySelectorAll('tbody th[scope="row"]')].map((row) => row.textContent.trim()),
      };
    });
  await expect.poll(exported).toEqual({ sort: "descending", rows });
});

test("copied toast HTML and its external script work under script-src self", async ({ page }) => {
  const script = readFileSync(new URL("../site/toast-example.js", import.meta.url), "utf8");
  const html = componentCases("toast").get("default").html;
  await page.addInitScript(() => {
    window.__toastPolicyViolations = [];
    document.addEventListener("securitypolicyviolation", (event) =>
      window.__toastPolicyViolations.push(event.violatedDirective),
    );
  });
  await page.route(`${SITE}/copied-toast/**`, (route) => {
    if (new URL(route.request().url()).pathname.endsWith("toast-example.js")) {
      return route.fulfill({ contentType: "text/javascript", body: script });
    }
    return route.fulfill({
      contentType: "text/html",
      headers: {
        "Content-Security-Policy":
          "default-src 'self'; script-src 'self'; style-src 'self'; font-src 'self'; object-src 'none'; base-uri 'none'",
      },
      body: `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Copied toast</title><link rel="stylesheet" href="../dist/design.css"><script src="../dist/interactions.js" defer></script></head><body class="u-root"><main><h1>Copied toast</h1>${html}</main></body></html>`,
    });
  });
  await page.goto(`${SITE}/copied-toast/index.html`);
  await page.getByRole("button", { name: "Show toast with Undo" }).click();
  await expect(page.locator("#toast-status")).toHaveText("Listing archived.");
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(page.locator("#toast-status")).toHaveText("Listing restored to active.");
  expect(await page.evaluate(() => window.__toastPolicyViolations)).toEqual([]);
});

test("review decisions and Undo keep the exported specimen synchronized", async ({ page }) => {
  await page.goto(`${SITE}/docs/review/`);
  const demo = page.locator('[data-component-demo="review"]');
  const source = demo.locator("#review-demo-code");
  await demo.getByRole("button", { name: "Approve draft", exact: true }).click();
  await expect(demo.locator(".u-review")).toHaveAttribute("data-u-state", "approved");
  await expect(source).toContainText('data-u-state="approved"');
  await page.locator(".u-toast").getByRole("button", { name: "Undo", exact: true }).click();
  await expect(demo.locator(".u-review")).toHaveAttribute("data-u-state", "pending");
  await expect(source).toContainText('data-u-state="pending"');
});

test("long select values stay bounded and a new choice updates the copied markup", async ({ page }) => {
  await page.goto(`${SITE}/docs/select/`);
  const demo = page.locator('[data-component-demo="select"]');
  await demo.locator('input[name="select-demo-state"][value="long-option"]').check();
  const select = demo.locator("#select-long-status");
  for (const width of [320, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(select).toHaveCSS("overflow-x", "hidden");
    const geometry = await select.evaluate((el) => ({
      control: el.getBoundingClientRect().width,
      host: el.parentElement.getBoundingClientRect().width,
    }));
    expect(geometry.control).toBeLessThanOrEqual(geometry.host + 1);
    expect(await overflow(page)).toBeLessThanOrEqual(0);
  }
  await select.selectOption({ index: 2 });
  await expect(demo.locator("#select-demo-code")).toContainText('selected="">Clear to close');
});

test("clipboard refusal opens and selects the active demo source for manual copying", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: () => Promise.reject(new Error("Clipboard refused")) },
    });
    document.execCommand = () => false;
  });
  await page.goto(`${SITE}/docs/select/`);
  const demo = page.locator('[data-component-demo="select"]');
  await demo.locator(".s-source__copy").click();
  await expect(demo.locator(".s-source__details")).toHaveAttribute("open", "");
  await expect(demo.locator("pre")).toBeFocused();
  expect(await page.evaluate(() => getSelection().toString())).toBe(
    await demo.locator("#select-demo-code").textContent(),
  );
  await expect(page.locator("#s-status")).toContainText("The code is selected");
});
