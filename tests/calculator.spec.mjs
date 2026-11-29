import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { SITE } from "./support/browser.mjs";
import "../interactions/format.js";
import { loadBehavior } from "./support/behaviors.mjs";

loadBehavior("calculator");

const { breakdown } = globalThis.UniformCalculator;

const PAGE = `${SITE}/playground/examples/calculator.html`;
const PREVIEW = `${SITE}/playground/previews/calculator.html`;
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"];
const DEFAULTS = {
  price: 450000,
  downPercent: 20,
  rate: 6.5,
  years: 30,
  taxRate: 1.2,
  insurance: 1000,
  pmiRate: 0.5,
  hoa: 250,
  includeTaxes: true,
};
const money = (value) => `$${value.toLocaleString("en-US")}`;
const cell = (page, part, kind) => page.locator(`[data-u-part="${part}"] [data-u-cell="${kind}"]`);

async function setDown(page, value) {
  await page.locator("#calc-down").evaluate((input, next) => {
    input.value = next;
    input.dispatchEvent(new Event("input", { bubbles: true }));
  }, String(value));
}

test.describe("assumptions", () => {
  test("every assumption is a labeled, editable input and its value sits beside the result", async ({
    page,
  }) => {
    await page.goto(PAGE);
    for (const [label, value] of [
      [/Property tax rate/, "1.2"],
      [/Home insurance per year/, "1,000"],
      [/Mortgage insurance rate/, "0.5"],
    ]) {
      const input = page.getByLabel(label);
      await expect(input).toBeVisible();
      await expect(input).toHaveValue(value);
      await expect(input).toBeEditable();
    }
    await expect(page.getByText(/example values for demonstration, not quotes/)).toBeVisible();
    await expect(cell(page, "tax", "assumption")).toHaveText("1.2% of the home price per year");
    await expect(cell(page, "insurance", "assumption")).toHaveText("$1,000 per year");
    await expect(cell(page, "pmi", "assumption")).toContainText("20% or more");

    await page.getByLabel(/Property tax rate/).fill("2");
    await page.getByLabel(/Home insurance per year/).fill("2400");
    await expect(cell(page, "tax", "assumption")).toHaveText("2% of the home price per year");
    await expect(cell(page, "tax", "amount")).toHaveText(money(750));
    await expect(cell(page, "insurance", "assumption")).toHaveText("$2,400 per year");
    await expect(cell(page, "insurance", "amount")).toHaveText(money(200));
  });

  test("mortgage insurance appears below 20% down and not at 20%", async ({ page }) => {
    await page.goto(PAGE);
    await expect(cell(page, "pmi", "amount")).toHaveText("Not applicable");
    await setDown(page, 19);
    const expected = breakdown({ ...DEFAULTS, downPercent: 19 });
    expect(expected.parts.pmi).toBeGreaterThan(0);
    await expect(cell(page, "pmi", "amount")).toHaveText(money(expected.parts.pmi));
    await expect(cell(page, "pmi", "assumption")).toHaveText(
      "0.5% of the loan per year, because the down payment is under 20%",
    );
    await setDown(page, 20);
    await expect(cell(page, "pmi", "amount")).toHaveText("Not applicable");
    await expect(cell(page, "pmi", "assumption")).toContainText("Not applied");
    await setDown(page, 21);
    await expect(cell(page, "pmi", "amount")).toHaveText("Not applicable");
    await page.getByLabel(/Mortgage insurance rate/).fill("1");
    await setDown(page, 5);
    const five = breakdown({ ...DEFAULTS, downPercent: 5, pmiRate: 1 });
    await expect(cell(page, "pmi", "amount")).toHaveText(money(five.parts.pmi));
  });

  test("switching off tax and insurance excludes those rows, not mortgage insurance", async ({ page }) => {
    await page.goto(PAGE);
    await setDown(page, 10);
    await page.getByLabel("Include property tax and home insurance").uncheck();
    await expect(cell(page, "tax", "amount")).toHaveText("Not applicable");
    await expect(cell(page, "insurance", "amount")).toHaveText("Not applicable");
    await expect(cell(page, "tax", "assumption")).toHaveText("Not included");
    await expect(cell(page, "insurance", "assumption")).toHaveText("Not included");
    await expect(page.locator("[data-u-calculator]")).not.toContainText("$0");
    await expect(page.locator('[data-u-part="tax"]')).toHaveAttribute("data-u-state", "excluded");
    expect(Number((await cell(page, "pmi", "amount").innerText()).replace(/\D/g, ""))).toBeGreaterThan(0);
  });
});

test.describe("numeric input", () => {
  test("fields are text inputs with the right keyboard hint, never type=number", async ({ page }) => {
    await page.goto(PAGE);
    expect(await page.locator("[data-u-calculator] input[type=number]").count()).toBe(0);
    for (const id of ["calc-price", "calc-hoa-input", "calc-insurance"]) {
      await expect(page.locator(`#${id}`)).toHaveAttribute("type", "text");
      await expect(page.locator(`#${id}`)).toHaveAttribute("inputmode", "numeric");
    }
    for (const id of ["calc-rate", "calc-tax-rate", "calc-pmi-rate"]) {
      await expect(page.locator(`#${id}`)).toHaveAttribute("type", "text");
      await expect(page.locator(`#${id}`)).toHaveAttribute("inputmode", "decimal");
    }
  });

  for (const [id, text, reason] of [
    ["calc-price", "abc", "unreadable"],
    ["calc-price", "450.000", "ambiguous"],
    ["calc-price", "450,00", "bad grouping"],
    ["calc-price", "-5", "negative"],
    ["calc-price", "0", "not above zero"],
    ["calc-price", "", "empty"],
    ["calc-price", "2000000000000", "too large"],
    ["calc-rate", "6,5", "ambiguous decimal comma"],
    ["calc-rate", "6.5.5", "two separators"],
    ["calc-rate", "101", "too large"],
    ["calc-insurance", "1.5", "fraction in a whole field"],
  ])
    test(`${id} "${text}" is flagged (${reason}) and left as typed`, async ({ page }) => {
      await page.goto(PAGE);
      const input = page.locator(`#${id}`);
      await input.fill(text);
      await expect(input).toHaveAttribute("aria-invalid", "true");
      const message = page.locator(`#${id}-error`);
      await expect(message).toBeVisible();
      await expect(message).not.toHaveText("");
      expect(await input.getAttribute("aria-describedby")).toContain(`${id}-error`);
      // Errors are announced through the description, never a live region.
      expect(await page.locator("[data-u-calculator] [aria-live] #calc-payment").count()).toBe(1);
      expect(
        await page.locator("[data-u-calculator] [aria-live], [data-u-calculator] [role=alert]").count(),
      ).toBe(1);
      await input.blur();
      await expect(input).toHaveValue(text);
      // The total cannot be worked out: it says Unknown in words anyone can see, muted, with no stray dash.
      await expect(page.locator("#calc-payment")).toHaveText("Unknown");
      await expect(page.locator("#calc-payment")).toHaveAttribute("data-u-state", "unknown");
      await expect(page.locator("#calc-payment .u-sr, #calc-payment [aria-hidden=true]")).toHaveCount(0);
      // Fixing the value clears the error and the results return.
      await input.fill(id === "calc-rate" ? "6.5" : "1000");
      await input.blur();
      await expect(input).not.toHaveAttribute("aria-invalid", "true");
      await expect(message).toBeHidden();
      await expect(page.locator("#calc-payment")).toHaveText(/^\$[\d,]+$/);
      await expect(page.locator("#calc-payment")).not.toHaveAttribute("data-u-state", /./);
    });

  test("a price of 0 is invalid with a plain message, and the blocked total names the field", async ({
    page,
  }) => {
    await page.goto(PAGE);
    await page.locator("#calc-price").fill("0");
    await expect(page.locator("#calc-price-error")).toHaveText("Enter a price above $0.");
    await expect(page.locator("#calc-payment")).toHaveText("Unknown");
    await expect(page.locator("[aria-live]", { has: page.locator("#calc-payment") })).toContainText(
      "Add a home price to see your payment.",
    );
    await expect(cell(page, "pi", "amount")).not.toContainText("none");
    await page.locator("#calc-price").fill("");
    await page.locator("#calc-rate").fill("");
    await expect(page.locator("[aria-live]", { has: page.locator("#calc-payment") })).toContainText(
      "Add a home price to see your payment.",
    );
    await page.locator("#calc-price").fill("450000");
    await expect(page.locator("[aria-live]", { has: page.locator("#calc-payment") })).toContainText(
      "Add an interest rate to see your payment.",
    );
  });

  test("a 100% down payment needs no loan and reads as words", async ({ page }) => {
    await page.goto(PAGE);
    await setDown(page, 100);
    await expect(cell(page, "pi", "amount")).toHaveText("No loan needed");
    await expect(cell(page, "pi", "amount")).not.toHaveAttribute("data-u-state", /./);
    await setDown(page, 20);
    await expect(cell(page, "pi", "amount")).toHaveText(money(breakdown(DEFAULTS).parts.pi));
  });

  test("a rate of 0 warns and still computes; a rate above 20 warns too", async ({ page }) => {
    await page.goto(PAGE);
    const rate = page.locator("#calc-rate");
    await rate.fill("0");
    await expect(rate).not.toHaveAttribute("aria-invalid", "true");
    await expect(page.locator("#calc-rate-error")).toHaveText("0% rate: the payment includes no interest.");
    await expect(cell(page, "pi", "amount")).toHaveText(money(breakdown({ ...DEFAULTS, rate: 0 }).parts.pi));
    await rate.fill("25");
    await expect(rate).not.toHaveAttribute("aria-invalid", "true");
    await expect(page.locator("#calc-rate-error")).toHaveText("Unusually high rate; check it.");
    await expect(cell(page, "pi", "amount")).toHaveText(money(breakdown({ ...DEFAULTS, rate: 25 }).parts.pi));
    await rate.fill("6.5");
    await expect(page.locator("#calc-rate-error")).toBeHidden();
  });

  for (const [id, text, shown] of [
    ["calc-rate", "6.5%", "6.5"],
    ["calc-rate", " 6.5 % ", "6.5"],
    ["calc-price", "$450,000", "450,000"],
    ["calc-price", " 450000 ", "450,000"],
  ])
    test(`${id} "${text}" is accepted and shown as ${shown} on blur`, async ({ page }) => {
      await page.goto(PAGE);
      const input = page.locator(`#${id}`);
      await input.fill(text);
      await expect(input).not.toHaveAttribute("aria-invalid", "true");
      await input.blur();
      await expect(input).toHaveValue(shown);
      await expect(page.locator("#calc-payment")).toHaveText(money(breakdown(DEFAULTS).total));
    });

  test("aria-invalid is present only while a field is invalid", async ({ page }) => {
    await page.goto(PAGE);
    const price = page.locator("#calc-price");
    await expect(price).not.toHaveAttribute("aria-invalid", /.*/);
    await price.fill("abc");
    await expect(price).toHaveAttribute("aria-invalid", "true");
    await price.fill("0");
    await expect(price).toHaveAttribute("aria-invalid", "true");
    await price.fill("450000");
    await expect(price).not.toHaveAttribute("aria-invalid", /.*/);
  });

  test("one invalid field blanks only the parts that depend on it, and says so", async ({ page }) => {
    await page.goto(PAGE);
    await page.locator("#calc-tax-rate").fill("abc");
    // Property tax depends on the bad rate; the total depends on property tax.
    await expect(cell(page, "tax", "amount")).toHaveText("Unknown");
    await expect(cell(page, "tax", "amount")).toHaveAttribute("data-u-state", "unknown");
    await expect(page.locator("#calc-payment")).toHaveText("Unknown");
    // Everything that does not depend on it keeps its figure and its assumption.
    const expected = breakdown(DEFAULTS);
    for (const part of ["pi", "insurance", "hoa"])
      await expect(cell(page, part, "amount")).toHaveText(money(expected.parts[part]));
    await expect(cell(page, "pi", "assumption")).toHaveText("6.5% over 30 years, $360,000 borrowed");
    await expect(cell(page, "insurance", "assumption")).toHaveText("$1,000 per year");
    await expect(cell(page, "hoa", "assumption")).toHaveText("$250 per month, as entered");
    await expect(cell(page, "pmi", "amount")).toHaveText("Not applicable");
    // A bad price blanks what is computed from the price, not the HOA fee or the insurance premium.
    await page.locator("#calc-tax-rate").fill("1.2");
    await page.locator("#calc-price").fill("abc");
    await expect(cell(page, "pi", "amount")).toHaveText("Unknown");
    await expect(cell(page, "tax", "amount")).toHaveText("Unknown");
    await expect(cell(page, "tax", "assumption")).toHaveText("1.2% of the home price per year");
    await expect(cell(page, "hoa", "amount")).toHaveText(money(250));
    await expect(cell(page, "insurance", "amount")).toHaveText(money(83));
    // No cell is left as a bare dash: an unknown figure is the word, never a dash.
    for (const text of await page.locator("[data-u-calculator] [data-u-cell], #calc-payment").allInnerTexts())
      expect(text).not.toContain("—");
  });

  test("valid input is formatted for the page locale only after it is committed", async ({ page }) => {
    await page.goto(PAGE);
    const input = page.locator("#calc-price");
    await input.fill("500000");
    await expect(input).toHaveValue("500000");
    await input.blur();
    await expect(input).toHaveValue("500,000");
    await expect(cell(page, "pi", "assumption")).toContainText("$400,000 borrowed");
    const rate = page.locator("#calc-rate");
    await rate.fill("7.25");
    await rate.blur();
    await expect(rate).toHaveValue("7.25");
  });

  test("the page locale decides how numbers are read and written", async ({ page }) => {
    await page.goto(PAGE);
    await page.evaluate(() => {
      document.documentElement.lang = "de";
      window.UniformCalculatorStrings = {};
    });
    // Connect again against the German page.
    await page.evaluate(() => UniformCalculator.connect(document.querySelector("[data-u-calculator]")));
    await expect(page.locator("#calc-price")).toHaveValue("450.000");
    await expect(page.locator("#calc-rate")).toHaveValue("6,5");
    await expect(page.locator("#calc-payment")).toHaveText(/^3\.\d{3}\s\$$/);
    await page.locator("#calc-price").fill("450,000");
    await expect(page.locator("#calc-price")).toHaveAttribute("aria-invalid", "true");
    await page.locator("#calc-price").fill("500.000");
    await expect(page.locator("#calc-price")).not.toHaveAttribute("aria-invalid", "true");
    await page.locator("#calc-rate").fill("7,5");
    await expect(page.locator("#calc-rate")).not.toHaveAttribute("aria-invalid", "true");
    await page.locator("#calc-rate").fill("7.5");
    await expect(page.locator("#calc-rate")).toHaveAttribute("aria-invalid", "true");
  });
});

test.describe("breakdown", () => {
  test("the table values equal the computed parts and add up to the total", async ({ page }) => {
    await page.goto(PAGE);
    const cases = [
      {},
      { downPercent: 10 },
      { downPercent: 19 },
      { rate: 0 },
      { years: 15, price: 1250000, hoa: 0 },
      { includeTaxes: false, downPercent: 5 },
    ];
    for (const change of cases) {
      const input = { ...DEFAULTS, ...change };
      await page.locator("#calc-price").fill(String(input.price));
      await page.locator("#calc-rate").fill(String(input.rate));
      await page.locator("#calc-hoa-input").fill(String(input.hoa));
      await page.locator("#calc-term").selectOption(String(input.years));
      await page.locator("#calc-taxes").setChecked(input.includeTaxes);
      await setDown(page, input.downPercent);
      const expected = breakdown(input);
      for (const part of ["pi", "tax", "insurance", "pmi", "hoa"]) {
        const applies =
          part === "pmi"
            ? expected.pmiApplies
            : part === "tax" || part === "insurance"
              ? expected.included
              : true;
        // A real zero keeps its amount on screen and is announced as "$0, none".
        if (applies && expected.parts[part] === 0) {
          await expect(cell(page, part, "amount").locator("[aria-hidden=true]")).toHaveText("$0");
          await expect(cell(page, part, "amount").locator(".u-sr")).toHaveText("$0, none");
        } else
          await expect(cell(page, part, "amount")).toHaveText(
            applies ? money(expected.parts[part]) : "Not applicable",
          );
      }
      await expect(page.locator("#calc-payment")).toHaveText(money(expected.total));
      const shown = await page
        .locator('[data-u-cell="amount"]')
        .evaluateAll((cells) => cells.map((item) => Number(item.textContent.replace(/\D/g, ""))));
      expect(shown.reduce((sum, value) => sum + value, 0)).toBe(expected.total);
    }
  });

  test("the down payment label states the amount in currency", async ({ page }) => {
    await page.goto(PAGE);
    await setDown(page, 25);
    await expect(page.locator("#calc-down-percent")).toHaveText("25% ($112,500)");
  });

  test("the first scripted render matches the static markup", async ({ page, browser }) => {
    const plain = await browser.newContext({ javaScriptEnabled: false });
    const bare = await plain.newPage();
    await bare.goto(PAGE);
    const staticText = await bare.locator("[data-u-calculator] table").innerText();
    const staticTotal = await bare.locator("#calc-payment").innerText();
    const staticInputs = await bare
      .locator("[data-u-calculator] input[type=text]")
      .evaluateAll((items) => items.map((item) => item.value));
    await plain.close();
    await page.goto(PAGE);
    await expect(page.locator("#calc-payment")).toHaveText(staticTotal);
    expect((await page.locator("[data-u-calculator] table").innerText()).replace(/\s+/g, " ")).toBe(
      staticText.replace(/\s+/g, " "),
    );
    await expect(page.locator("#calc-payment")).toHaveText(staticTotal);
    expect(
      await page
        .locator("[data-u-calculator] input[type=text]")
        .evaluateAll((items) => items.map((item) => item.value)),
    ).toEqual(staticInputs);
  });

  test("the shipped files alone run the calculator, with no workflow page script", async ({ page }) => {
    // The pattern markup plus dist/format.js and dist/calculator.js: what an adopter loads.
    await page.goto("/dist/patterns/calculator.html");
    await expect(page.locator("#calc-payment")).toHaveText(money(breakdown(DEFAULTS).total));
    await page.addScriptTag({ url: "/dist/format.js" });
    await page.addScriptTag({ url: "/dist/calculator.js" });
    await page.locator("#calc-price").fill("abc");
    await expect(page.locator("#calc-price")).toHaveAttribute("aria-invalid", "true");
    await expect(page.locator("#calc-payment")).toHaveText("Unknown");
    await page.locator("#calc-price").fill("500000");
    await expect(page.locator("#calc-payment")).toHaveText(
      money(breakdown({ ...DEFAULTS, price: 500000 }).total),
    );
  });

  test("script text comes from the strings object and can be overridden", async ({ page }) => {
    await page.goto(PAGE);
    await page.evaluate(() =>
      UniformCalculator.connect(document.querySelector("[data-u-calculator]"), {
        strings: { notIncluded: "Omitted", empty: "Required" },
      }),
    );
    await page.locator("#calc-taxes").uncheck();
    await expect(cell(page, "tax", "assumption")).toHaveText("Omitted");
    await page.locator("#calc-price").fill("");
    await expect(page.locator("#calc-price-error")).toHaveText("Required");
  });
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("the static breakdown lists every part, assumption and total", async ({ page }) => {
    await page.goto(PAGE);
    const expected = breakdown(DEFAULTS);
    for (const part of ["pi", "tax", "insurance", "hoa"])
      await expect(cell(page, part, "amount")).toHaveText(money(expected.parts[part]));
    await expect(cell(page, "pmi", "amount")).toHaveText("Not applicable");
    await expect(page.locator("#calc-payment")).toHaveText(money(expected.total));
    await expect(cell(page, "tax", "assumption")).toHaveText("1.2% of the home price per year");
    await expect(page.getByLabel(/Mortgage insurance rate/)).toHaveValue("0.5");
    await expect(page.locator("[data-u-calculator] .u-table")).toBeVisible();
    expect(await page.locator(".u-donut-chart").count()).toBe(0);
  });
});

test.describe("accessibility", () => {
  for (const [name, url] of [
    ["page", PAGE],
    ["preview", PREVIEW],
  ])
    for (const theme of ["dark", "light"])
      test(`${name} has no axe violations in the ${theme} theme, valid and invalid`, async ({ page }) => {
        await page.goto(url);
        await page.evaluate((value) => (document.documentElement.dataset.uTheme = value), theme);
        const run = async () =>
          (await new AxeBuilder({ page }).setLegacyMode().withTags(TAGS).analyze()).violations.map(
            (v) => `${v.id}: ${v.nodes.length} node(s)`,
          );
        expect(await run()).toEqual([]);
        await page.locator("#calc-price").fill("abc");
        await setDown(page, 10);
        await expect(page.locator("#calc-price")).toHaveAttribute("aria-invalid", "true");
        expect(await run()).toEqual([]);
      });
});

test("a rate warning is drawn in the warning role, never as an error", async ({ page }) => {
  await page.goto(SITE + "/playground/examples/calculator.html");
  const rate = page.locator("#calc-rate");
  await rate.fill("0");
  await rate.blur();
  const slot = page.locator("#calc-rate-error");
  await expect(slot).toHaveAttribute("data-u-state", "warning");
  await expect(rate).not.toHaveAttribute("aria-invalid", "true");
  await rate.fill("abc");
  await rate.blur();
  await expect(slot).not.toHaveAttribute("data-u-state", "warning");
  await expect(rate).toHaveAttribute("aria-invalid", "true");
});
