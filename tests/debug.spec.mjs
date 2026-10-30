import { test, expect } from "@playwright/test";
import { openKitPage, pattern, recordConsole, SCRIPTS } from "./support/kit-page.mjs";

// Debug mode: loaded only by data-u-debug on <html> or ?u-debug, it names setup problems in the console and
// never prints data. These tests seed problems and check what is reported and what is not.

const watchRequests = (page) => {
  const urls = [];
  page.on("request", (request) => urls.push(new URL(request.url()).pathname));
  return urls;
};
const patterns = () => pattern("multi-step-intake") + pattern("searchable-collection");
const mount = () => {
  UniformInteractions.mount(document);
  UniformContextMenu.mount(document);
};

test("without the flag debug.js is never requested", async ({ page }) => {
  const requests = watchRequests(page);
  await openKitPage(page, { body: patterns() });
  await page.evaluate(mount);
  // Even a failure does not load it.
  await page.evaluate(() => {
    HTMLSelectElement.prototype.checkValidity = () => {
      throw new Error("injected");
    };
  });
  await page.locator("#next").click();
  await page.waitForTimeout(300);
  expect(requests.filter((path) => path.includes("debug"))).toEqual([]);
  expect(await page.evaluate(() => typeof UniformDebug)).toBe("undefined");
});

for (const [how, options] of [
  ["data-u-debug on <html>", { htmlAttributes: 'lang="en" data-u-debug' }],
  ["?u-debug in the URL", { query: "?u-debug" }],
])
  test(`${how} loads debug.js beside the script that asked for it`, async ({ page }) => {
    const requests = watchRequests(page);
    await openKitPage(page, { body: patterns(), ...options });
    await page.evaluate(mount);
    await expect.poll(() => requests.filter((path) => path === "/dist/debug.js").length).toBe(1);
    expect(await page.evaluate(() => UniformDebug.ready.then((found) => Array.isArray(found)))).toBe(true);
  });

test("each shipped pattern mounts without debug mode reporting anything", async ({ page }) => {
  for (const name of ["multi-step-intake", "searchable-collection", "calculator", "map-list"]) {
    await openKitPage(page, {
      body: pattern(name),
      query: "?u-debug",
      stylesheets: ["design.css", "widgets.css", "map.css", "maplibre-gl.css"],
      scripts: [...SCRIPTS, "calculator.js"],
    });
    await page.evaluate(() => {
      UniformInteractions.mount(document);
      UniformContextMenu.mount(document);
      const list = document.querySelector("[data-u-map-list]");
      if (list) UniformMapList.mount(list);
    });
    expect(await page.evaluate(() => UniformDebug.scan()), name).toEqual([]);
  }
});

const SECRETS = [
  "SECRET-FORM-VALUE",
  "SECRET-TEXT",
  "SECRET-RECORD",
  "SECRET-KIND",
  "SECRET-QUERY",
  "SECRET-ERROR",
];

test("debug mode reports seeded setup problems and never logs data", async ({ page }) => {
  const messages = recordConsole(page);
  await openKitPage(page, {
    query: "?u-debug&token=SECRET-QUERY",
    htmlAttributes: 'lang="fr"',
    stylesheets: [],
    scripts: ["strings.js", "format.js", "interactions.js", "context-menu.js", "map-list.js"],
    body: `
      <div class="u-app-nav" data-theme="dark" data-note="SECRET-TEXT">SECRET-TEXT</div>
      <button class="u-button" type="button">SECRET-TEXT</button>
      <form data-u-stepper>
        <div data-u-step><input name="ssn" value="SECRET-FORM-VALUE" /></div>
      </form>
      <button type="button" data-u-dialog-open="again">Open</button>
      <dialog id="again"></dialog><div id="again"></div>
      <section data-u-map-list>
        <article data-u-record="SECRET-RECORD" data-type="SECRET-KIND" data-region="SECRET-KIND"></article>
      </section>
      <div data-u-scroll-lock>SECRET-TEXT</div>
      <p lang="fr">SECRET-TEXT</p>`,
  });
  await page.addStyleTag({ content: ".u-app-nav { color: red } .legacy { color: var(--u-bg) }" });
  await page.evaluate(() => {
    UniformStrings.add("fr", { "stepper.continue": "Continuer", "stepper.typo": "oups" });
    UniformErrors.push({ component: "interactions", error: new Error("SECRET-ERROR-MESSAGE") });
  });
  const found = await page.evaluate(() => UniformDebug.scan());
  const kinds = found.map((problem) => problem.kind);
  for (const kind of [
    "error",
    "stylesheet",
    "markup",
    "script",
    "fields",
    "strings",
    "ids",
    "scrollLock",
    "renames",
  ])
    expect(kinds, kind).toContain(kind);
  const lines = Object.fromEntries(found.map((problem) => [problem.kind, problem.items.join("\n")]));
  expect(lines.renames).toContain(".u-app-nav");
  expect(lines.renames).toContain("data-theme");
  expect(lines.renames).toContain("--u-bg");
  expect(lines.stylesheet).toContain("no kit tokens");
  expect(lines.stylesheet).toContain(".u-button");
  expect(lines.markup).toContain("[data-u-stepper]");
  expect(lines.fields).toContain("data-type");
  // The missing keys are listed in catalog order, the first twelve by name.
  expect(lines.strings).toMatch(/lacks \d+ keys: \w+\.\w+/);
  expect(lines.strings).toContain("stepper.typo");
  expect(lines.ids).toContain('"again"');
  expect(lines.error).toBe("interactions: Error");

  // Console: one collapsed group per kind, every line prefixed, and not one value from the page.
  const groups = messages.filter((message) => message.type === "startGroupCollapsed");
  expect(groups.length).toBeGreaterThanOrEqual(kinds.length);
  for (const group of groups) expect(group.text).toMatch(/^Uniform: /);
  const own = messages.filter((message) => ["log", "startGroupCollapsed"].includes(message.type));
  for (const message of own) expect(message.text).toMatch(/^Uniform: /);
  const everything = JSON.stringify([messages, found]);
  for (const secret of SECRETS) expect(everything, secret).not.toContain(secret);
});

test("debug mode reports an isolated failure when it happens after debug.js loaded", async ({ page }) => {
  const messages = recordConsole(page);
  await openKitPage(page, { body: patterns(), query: "?u-debug" });
  await page.evaluate(mount);
  await page.evaluate(() => UniformDebug.ready);
  await page.evaluate(() => {
    // Any field the first step validates: the step's controls are inputs.
    for (const Field of [HTMLSelectElement, HTMLInputElement])
      Field.prototype.checkValidity = () => {
        throw new Error("SECRET-ERROR-MESSAGE");
      };
  });
  await page.locator("#next").click();
  await expect
    .poll(() =>
      messages.some(
        (message) => message.type === "startGroupCollapsed" && /component failed/.test(message.text),
      ),
    )
    .toBe(true);
  // The kit's own console.error carries the error as usual; debug mode adds only the component and its name.
  const debugLines = messages.filter((message) => ["log", "startGroupCollapsed"].includes(message.type));
  expect(JSON.stringify(debugLines)).not.toContain("SECRET-ERROR");
});
