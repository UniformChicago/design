import { test, expect } from "@playwright/test";
import { example, openControls, roleColor } from "../support/controls.mjs";

// Fields, select, slider, dates and file selection.

test("a field's long label wraps, and invalid and disabled fields differ by more than color", async ({
  page,
}) => {
  await openControls(page, {
    body:
      '<div style="inline-size: 200px"><div class="u-field"><label for="long">Name of the title company or closing attorney handling the transaction</label>' +
      '<input id="long" aria-invalid="true" /></div><div class="u-field"><label for="off">Off</label><input id="off" disabled /></div></div>',
  });
  const label = await page.locator("label[for=long]").boundingBox();
  expect(label.width).toBeLessThanOrEqual(201);
  expect(label.height).toBeGreaterThan(30);
  const look = (id) =>
    page.locator(`#${id}`).evaluate((el) => {
      const css = getComputedStyle(el);
      return { color: css.borderTopColor, shadow: css.boxShadow, style: css.borderTopStyle };
    });
  const invalid = await look("long");
  expect(invalid.color).toBe(await roleColor(page, "--u-color-danger"));
  expect(invalid.shadow).toContain("inset");
  expect((await look("off")).style).toBe("dashed");
});

test("the select uses the customizable picker where supported and the native menu elsewhere", async ({
  page,
}) => {
  await openControls(page, { body: example("select") });
  const select = page.locator("#example-status");
  const supported = await page.evaluate(() => CSS.supports("appearance", "base-select"));
  expect(await select.evaluate((el) => getComputedStyle(el).appearance)).toBe(
    supported ? "base-select" : "none",
  );
  // The caret is drawn by CSS (no data: URI) and the long option is truncated rather than overflowing.
  expect(
    await page
      .locator(".u-select")
      .first()
      .evaluate((el) => getComputedStyle(el, "::after").content),
  ).toBe('""');
  await select.selectOption({ index: 3 });
  const box = await select.boundingBox();
  const field = await page.locator(".u-field").first().boundingBox();
  expect(box.width).toBeLessThanOrEqual(field.width + 1);
  await expect(page.locator("#example-county")).toBeDisabled();
  const coarse = await page.evaluate(() => matchMedia("(any-pointer: coarse)").matches);
  expect(box.height).toBeGreaterThanOrEqual(coarse ? 43.5 : 23.5);
});

test("without base-select support the native fallback still draws the field and caret", async ({ page }) => {
  await page.route("**/dist/design.css", async (route) => {
    const response = await route.fetch();
    const css = await response.text();
    expect(css).toContain("@supports (appearance: base-select)");
    await route.fulfill({
      response,
      body: css.replaceAll("@supports (appearance: base-select)", "@supports (not-a-property: none)"),
    });
  });
  await openControls(page, { body: example("select") });
  const select = page.locator("#example-status");
  expect(await select.evaluate((el) => getComputedStyle(el).appearance)).toBe("none");
  expect(await select.evaluate((el) => getComputedStyle(el).borderTopStyle)).toBe("solid");
  await select.selectOption("Active");
  await expect(select).toHaveValue("Active");
});

test("the slider fill follows the value and mirrors right to left; disabled is not draggable", async ({
  page,
}) => {
  await openControls(page, { body: example("sliders") });
  const slider = page.locator("#slider-demo");
  await slider.fill("80");
  expect(await slider.evaluate((el) => el.style.getPropertyValue("--u-slider-progress"))).toBe("80%");
  await expect(page.locator("#slider-disabled")).toBeDisabled();
  const coarse = await page.evaluate(() => matchMedia("(any-pointer: coarse)").matches);
  expect((await slider.boundingBox()).height).toBeGreaterThanOrEqual(coarse ? 43.5 : 23.5);
  await slider.focus();
  await page.keyboard.press("ArrowRight");
  await expect(slider).toHaveValue("81");
});

test("date range: each end limits the other, and dispose restores the authored limits", async ({ page }) => {
  await openControls(page, { body: example("date") });
  const from = page.locator("#date-from");
  const to = page.locator("#date-to");
  await expect(page.locator("[data-u-date-range]")).toHaveAttribute("data-u-ready", "");
  await from.fill("2026-05-10");
  await expect(to).toHaveAttribute("min", "2026-05-10");
  await to.fill("2026-05-12");
  await expect(from).toHaveAttribute("max", "2026-05-12");
  // An end before the start is refused by validation, never silently swapped.
  await to.fill("2026-05-01");
  expect(await to.evaluate((el) => el.validity.rangeUnderflow)).toBe(true);
  await expect(to).toHaveValue("2026-05-01");
  await page.evaluate(() => window.__dispose());
  await expect(to).not.toHaveAttribute("min", /./);
  await expect(from).not.toHaveAttribute("max", /./);
  // The single date keeps its authored min.
  await expect(page.locator("#date-closing")).toHaveAttribute("min", "2026-01-01");
});

test("date range only tightens the author's limits", async ({ page }) => {
  await openControls(page, {
    body: example("date")
      .replace('id="date-to" name="to" type="date"', 'id="date-to" name="to" type="date" min="2026-06-01"')
      .replace(
        'id="date-from" name="from" type="date"',
        'id="date-from" name="from" type="date" max="2026-12-31"',
      ),
  });
  const from = page.locator("#date-from");
  const to = page.locator("#date-to");
  await expect(to).toHaveAttribute("min", "2026-06-01");
  await from.fill("2026-05-10");
  await expect(to).toHaveAttribute("min", "2026-06-01");
  await from.fill("2026-07-04");
  await expect(to).toHaveAttribute("min", "2026-07-04");
  await to.fill("2027-03-01");
  await expect(from).toHaveAttribute("max", "2026-12-31");
  await to.fill("2026-08-01");
  await expect(from).toHaveAttribute("max", "2026-08-01");
  await from.fill("");
  await expect(to).toHaveAttribute("min", "2026-06-01");
  await page.evaluate(() => window.__dispose());
  await expect(to).toHaveAttribute("min", "2026-06-01");
  await expect(from).toHaveAttribute("max", "2026-12-31");
});

test("date range sits side by side in a wide container and stacks in a narrow one", async ({ page }) => {
  for (const [width, side] of [
    [600, true],
    [300, false],
  ]) {
    await openControls(page, { body: `<div style="inline-size: ${width}px">${example("date")}</div>` });
    const from = await page.locator("#date-from").boundingBox();
    const to = await page.locator("#date-to").boundingBox();
    if (side) expect(Math.abs(from.y - to.y)).toBeLessThan(2);
    else expect(to.y).toBeGreaterThan(from.y + from.height);
  }
});

test("file selection: metadata only, a wrong type is flagged and announced", async ({ page }) => {
  await openControls(page, { body: example("file") });
  const input = page.locator("#example-file");
  const status = page.locator("#example-file-status");
  await input.setInputFiles({
    name: "offer.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("%PDF-1.7"),
  });
  await expect(status).toContainText("offer.pdf");
  await expect(status).toContainText("Selected locally, not uploaded");
  await expect(input).toHaveAttribute("aria-invalid", "false");
  await input.setInputFiles({ name: "notes.txt", mimeType: "text/plain", buffer: Buffer.from("x") });
  await expect(input).toHaveAttribute("aria-invalid", "true");
  await expect(status).toHaveText(
    "Choose a file (PDF) no larger than 5 MB. File contents have not been validated.",
  );
  expect(await input.evaluate((el) => el.validity.customError)).toBe(true);
});

// The accepted types come from the input's accept attribute and the limit from data-u-max-bytes, so a photo ID
// taken on a phone can be chosen; the message names what the field takes.
test("file selection follows accept and data-u-max-bytes, and says what it takes", async ({ page }) => {
  await openControls(page, {
    body: `<div class="u-field"><label for="id-photo">Photo ID</label>
      <input id="id-photo" type="file" accept="image/*,.pdf" data-u-file data-u-max-bytes="10485760"
        aria-describedby="id-photo-status" />
      <p class="u-file-row" id="id-photo-status" role="status" data-u-state="needed">No file selected.</p></div>`,
  });
  const input = page.locator("#id-photo");
  const status = page.locator("#id-photo-status");
  await input.setInputFiles({
    name: "license.jpg",
    mimeType: "image/jpeg",
    buffer: Buffer.alloc(6 * 1024 * 1024),
  });
  await expect(input).toHaveAttribute("aria-invalid", "false");
  await expect(status).toHaveAttribute("data-u-state", "selected");
  await input.setInputFiles({
    name: "license.heic.zip",
    mimeType: "application/zip",
    buffer: Buffer.from("x"),
  });
  await expect(input).toHaveAttribute("aria-invalid", "true");
  await expect(status).toHaveText(
    "Choose a file (image or PDF) no larger than 10 MB. File contents have not been validated.",
  );
  await input.setInputFiles({
    name: "big.png",
    mimeType: "image/png",
    buffer: Buffer.alloc(11 * 1024 * 1024),
  });
  await expect(input).toHaveAttribute("aria-invalid", "true");
});

test("select text has balanced vertical space at both densities", async ({ page }) => {
  await openControls(page, { body: example("select") });
  const select = page.locator("#example-status");
  for (const density of ["comfortable", "compact"]) {
    await select.evaluate(
      (el, density) => el.closest(".u-field").setAttribute("data-u-density", density),
      density,
    );
    const geometry = await select.evaluate((el) => {
      const css = getComputedStyle(el);
      const available =
        el.getBoundingClientRect().height -
        parseFloat(css.borderTopWidth) -
        parseFloat(css.borderBottomWidth);
      return {
        top: parseFloat(css.paddingTop),
        bottom: parseFloat(css.paddingBottom),
        expected: Math.max(0, (available - parseFloat(css.lineHeight)) / 2),
      };
    });
    expect(Math.abs(geometry.top - geometry.bottom)).toBeLessThan(1);
    expect(Math.abs(geometry.top - geometry.expected)).toBeLessThan(1);
  }
});
