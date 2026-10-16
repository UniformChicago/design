import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { openKitPage, recordConsole } from "./support/kit-page.mjs";
import { eachBundle } from "./support/bundles.mjs";

// The behavior layer as one file (dist/interactions.js) or as dist/behaviors/core.js plus one file per part.
// A page that loads the core and only the parts it uses behaves as the all-in file does for those parts; a
// part without the core says so once and does nothing; a part loaded after mount() sets up at once.
const catalog = JSON.parse(readFileSync(new URL("../dist/catalog.json", import.meta.url), "utf8"));
const dialogMarkup = catalog.components.find((entry) => entry.id === "dialog").markup;
// A strict policy: scripts and styles from this origin only, so the per-part files prove CSP-safe.
const POLICY = `<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self'; style-src 'self'" />`;
const open = (page, scripts, body = dialogMarkup) =>
  openKitPage(page, { body, stylesheets: ["design.css"], scripts: [POLICY, ...scripts] });
const trigger = (page) => page.getByRole("button", { name: "Review action" });
const dialog = (page) => page.locator("#example-dialog");
// Loads one more kit script after the page has settled, as a late <script> or a lazy loader would.
const addScript = (page, name) =>
  page.evaluate(
    (src) =>
      new Promise((resolve, reject) => {
        const script = Object.assign(document.createElement("script"), { src });
        script.onload = resolve;
        script.onerror = reject;
        document.head.append(script);
      }),
    `/dist/${name}`,
  );

eachBundle(["dialog"], () => {
  test("the dialog opens, returns its value and focus, and dispose and a second mount behave", async ({
    page,
  }) => {
    const messages = recordConsole(page);
    await open(page, ["interactions.js"]);
    await page.evaluate(() => {
      window.__closed = [];
      document.addEventListener("uniform:dialog-close", (event) => window.__closed.push(event.detail.value));
      window.__dispose = UniformInteractions.mount(document);
    });
    await trigger(page).click();
    await expect(dialog(page)).toBeVisible();
    await dialog(page).getByRole("button", { name: "Confirm" }).click();
    await expect(dialog(page)).toBeHidden();
    await expect(trigger(page)).toBeFocused();
    await expect.poll(() => page.evaluate(() => window.__closed)).toEqual(["confirmed"]);
    await page.evaluate(() => window.__dispose());
    await expect(trigger(page)).toBeHidden();
    await page.evaluate(() => UniformInteractions.mount(document));
    await trigger(page).click();
    await expect(dialog(page)).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog(page)).toBeHidden();
    expect(messages.filter((m) => m.type === "error")).toEqual([]);
  });
});

test("a part loaded without the core reports one clear console error and does nothing", async ({ page }) => {
  const messages = recordConsole(page);
  await open(page, ["behaviors/dialog.js"]);
  const errors = messages.filter((m) => m.type === "error");
  expect(errors).toHaveLength(1);
  expect(errors[0].text).toContain("Uniform: dialog failed");
  expect(errors[0].text).toContain("behaviors/dialog.js needs behaviors/core.js, loaded before it");
  expect(
    await page.evaluate(() => ({
      api: typeof globalThis.UniformInteractions,
      errors: (globalThis.UniformErrors || []).map((entry) => entry.component),
    })),
  ).toEqual({ api: "undefined", errors: ["dialog"] });
  await trigger(page).click();
  await expect(dialog(page)).toBeHidden();
});

test("a part loaded after mount() sets up in the mounted scope; after dispose it waits for the next mount", async ({
  page,
}) => {
  await open(page, ["behaviors/core.js"]);
  await page.evaluate(() => (window.__dispose = UniformInteractions.mount(document)));
  await trigger(page).click();
  await expect(dialog(page)).toBeHidden();
  await addScript(page, "behaviors/dialog.js");
  await trigger(page).click();
  await expect(dialog(page)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog(page)).toBeHidden();
  // Disposed: a part that arrives now attaches nothing until the page mounts again.
  await page.evaluate(() => window.__dispose());
  await expect(trigger(page)).toBeHidden();
  await addScript(page, "behaviors/progress.js");
  expect(await page.evaluate(() => typeof UniformInteractions.setProgress)).toBe("function");
  await page.evaluate(() => UniformInteractions.mount(document));
  await trigger(page).click();
  await expect(dialog(page)).toBeVisible();
});

test("parts load in any order, a second copy of the core changes nothing, and the API matches the all-in file", async ({
  page,
}) => {
  await open(page, [
    "behaviors/core.js",
    "behaviors/progress.js",
    "behaviors/dialog.js",
    "behaviors/core.js",
  ]);
  const split = await page.evaluate(() => {
    const api = UniformInteractions;
    const before = api.setProgress;
    api.setProgress = null; // read-only: ignored outside strict mode
    return { keys: Object.keys(api), kept: api.setProgress === before, frozen: Object.isFrozen(api) };
  });
  expect(split).toEqual({ keys: ["mount", "setProgress"], kept: true, frozen: false });
  await page.evaluate(() => UniformInteractions.mount(document));
  await trigger(page).click();
  await expect(dialog(page)).toBeVisible();
  // The all-in file offers the same members, frozen.
  await open(page, ["interactions.js"]);
  const all = await page.evaluate(() => ({
    keys: Object.keys(UniformInteractions),
    frozen: Object.isFrozen(UniformInteractions),
  }));
  expect(all.frozen).toBe(true);
  expect(all.keys).toEqual(expect.arrayContaining(split.keys));
});
