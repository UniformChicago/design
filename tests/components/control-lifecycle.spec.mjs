import { test, expect } from "@playwright/test";
import { openControls } from "../support/controls.mjs";

test("native reset restores a range readout and clears a rejected file", async ({ page }) => {
  await openControls(page, {
    body: `<form>
      <label for="amount">Amount <output for="amount">25</output></label>
      <input class="u-slider" id="amount" type="range" min="0" max="100" value="25">
      <label for="document">Document</label>
      <input id="document" type="file" data-u-file accept=".pdf" aria-describedby="file-status">
      <span id="file-status" role="status">Choose a document.</span>
      <button type="reset">Reset</button>
    </form>`,
  });
  await page.locator("#amount").fill("80");
  await expect(page.locator("output")).toHaveText("80");
  await page.locator("#document").setInputFiles({
    name: "wrong.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("sample"),
  });
  await expect(page.locator("#document")).toHaveAttribute("aria-invalid", "true");
  await page.getByRole("button", { name: "Reset", exact: true }).click();
  await expect(page.locator("output")).toHaveText("25");
  await expect(page.locator("#file-status")).toHaveText("No file selected.");
  expect(await page.locator("#document").evaluate((el) => el.validity.customError)).toBe(false);
  await page.evaluate(() => window.__dispose());
  await expect(page.locator("#file-status")).toHaveText("Choose a document.");
});
