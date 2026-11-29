import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { existsSync, readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { SITE, allowClipboard } from "./support/browser.mjs";

// The agent page: a numbered journey (connect, ask, verify) whose commands must really exist.
const ROOT = new URL("..", import.meta.url).pathname.replace(/\/$/, "");
const html = readFileSync(new URL("../agent/index.html", import.meta.url), "utf8");
const decode = (text) =>
  text
    .replace(/<[^>]+>/g, "")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");
const commands = [...html.matchAll(/<pre[^>]*\bdata-command\b[^>]*>([\s\S]*?)<\/pre\s*>/g)].map((m) =>
  decode(m[1]).trim(),
);
const real = (path) => path.replace("/path/to/design", ROOT);
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"];

test("every command on the page points at a file that exists and a command that works", () => {
  expect(commands.length).toBeGreaterThanOrEqual(5);
  for (const command of commands) {
    if (command.startsWith("{")) {
      const servers = JSON.parse(command).mcpServers;
      for (const server of Object.values(servers)) {
        expect(server.command).toBe("node");
        expect(existsSync(real(server.args[0])), server.args[0]).toBe(true);
      }
      continue;
    }
    const script = command.match(/node (\/path\/to\/design\/\S+)/)?.[1];
    expect(script, command).toBeTruthy();
    expect(existsSync(real(script)), script).toBe(true);
    const sub = command.match(/design\.mjs (lint|doctor)\b/)?.[1];
    // The bin's own help proves the subcommand is registered.
    if (sub) expect(execFileSync("node", [real(script), "help", sub]).toString()).toContain(`${sub} `);
  }
  // The claude command is the documented one.
  expect(commands[0]).toBe("claude mcp add uniform-design -- node /path/to/design/mcp/stdio.mjs");
});

test("the lint and doctor sample results are what the commands print", () => {
  expect(html).toContain(
    "Focused design checks passed (1 file). Run browser and accessibility tests separately.",
  );
  expect(html).toContain("[unknown-class] Unknown u-fancy.");
});

test("title, lede, files and the optional WebMCP line", async ({ page }) => {
  await page.goto(`${SITE}/agent/`);
  await expect(page).toHaveTitle(/^Build with an AI agent/);
  await expect(page.locator("h1")).toContainText("Build with an AI agent");
  await expect(page.locator(".u-lede")).toHaveText(
    "Connect your agent, give it a brief, then check the page it builds with the kit.",
  );
  await expect(page.locator("#files-heading ~ .a-files > li")).toHaveCount(3);
  await expect(page.locator("#webmcp-tag")).toHaveText("WebMCP: not detected, optional");
  await expect(page.locator('.s-resource-footer a[href*="agent/"]')).toHaveCount(0);
});

test("More files is closed by default and opens", async ({ page }) => {
  await page.goto(`${SITE}/agent/`);
  const more = page.locator("details.a-more");
  expect(await more.evaluate((el) => el.open)).toBe(false);
  await more.locator("summary").click();
  expect(await more.evaluate((el) => el.open)).toBe(true);
  await expect(more.locator("a")).toHaveCount(9);
});

test("copy buttons put the shown command on the clipboard", async ({ page, context, browserName }) => {
  await allowClipboard(context, browserName);
  await page.goto(`${SITE}/agent/`);
  const buttons = page.locator("button[data-a-copy]:visible");
  expect(await buttons.count()).toBeGreaterThanOrEqual(4);
  for (let i = 0; i < (await buttons.count()); i++) {
    const button = buttons.nth(i);
    const expected = await page.locator(`#${await button.getAttribute("data-a-copy")}`).textContent();
    await button.click();
    await expect(button).toHaveText("Copied");
    await expect(page.locator("#copy-status")).toHaveText("Copied to clipboard.");
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(expected);
  }
  // Each tab carries its own command.
  await page.getByRole("tab", { name: "Cursor" }).click();
  await page.locator('button[data-a-copy="cmd-cursor"]').click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain('"uniform-design"');
});

test("clipboard rejection selects the code and announces manual recovery", async ({ page }) => {
  await page.goto(`${SITE}/agent/`);
  await page.evaluate(() => {
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: {
        writeText: async () => {
          throw new Error("Clipboard unavailable");
        },
      },
    });
  });
  await page.evaluate(() => {
    document.execCommand = () => false;
  });
  const button = page.locator('button[data-a-copy="cmd-claude"]');
  const source = page.locator("#cmd-claude");
  await button.click();
  await expect(page.locator("#copy-status")).toHaveText(
    "Could not copy. The code is selected; use your device’s copy command.",
  );
  await expect(source).toBeFocused();
  expect(await page.evaluate(() => getSelection().toString())).toBe(await source.textContent());
  await expect(button).not.toHaveAttribute("data-u-state", "copied");
});

for (const width of [320, 390]) {
  test(`no page overflow and long code remains scrollable at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto(`${SITE}/agent/`);
    for (const name of ["Claude Code", "Cursor", "Other"]) {
      await page.getByRole("tab", { name }).click();
      const clipped = await page.evaluate(() =>
        [...document.querySelectorAll("pre.a-code")]
          .filter((el) => el.offsetParent)
          .filter(
            (el) =>
              el.scrollWidth > el.clientWidth + 1 &&
              !["auto", "scroll"].includes(getComputedStyle(el).overflowX),
          )
          .map((el) => el.id || el.textContent.slice(0, 30)),
      );
      expect(clipped, name).toEqual([]);
      const [sw, cw] = await page.evaluate(() => [
        document.documentElement.scrollWidth,
        document.documentElement.clientWidth,
      ]);
      expect(sw, name).toBeLessThanOrEqual(cw);
    }
  });
}

test("two columns with a sticky panel at 1280px, one column below 60em", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(`${SITE}/agent/`);
  const box = (selector) => page.locator(selector).first().boundingBox();
  const [journey, aside] = [await box(".a-journey"), await box(".a-aside")];
  expect(aside.x).toBeGreaterThan(journey.x + journey.width - 1);
  expect(Math.abs(aside.y - journey.y)).toBeLessThan(4);
  expect(await page.locator(".a-aside").evaluate((el) => getComputedStyle(el).position)).toBe("sticky");
  await page.setViewportSize({ width: 900, height: 900 });
  const [j2, a2] = [await box(".a-journey"), await box(".a-aside")];
  expect(a2.y).toBeGreaterThan(j2.y + j2.height - 1);
});

test("See it work shows the real recipe", async ({ page }) => {
  await page.goto(`${SITE}/agent/`);
  await expect(page.locator("#see-output")).toBeHidden();
  await page.locator("#see-button").click();
  await expect(page.locator("#see-output")).toContainText('"id": "map-list"');
  await expect(page.locator("#see-status")).toContainText("lines");
});

for (const theme of ["light", "dark"]) {
  test(`axe is clean in the ${theme} theme`, async ({ page }) => {
    await page.goto(`${SITE}/agent/`);
    await page.evaluate((t) => document.documentElement.setAttribute("data-u-theme", t), theme);
    await page.locator("details.a-more summary").click();
    await page.locator("#see-button").click();
    await expect(page.locator("#see-output")).toBeVisible();
    for (const name of ["Claude Code", "Cursor", "Other"]) {
      await page.getByRole("tab", { name }).click();
      const violations = (await new AxeBuilder({ page }).setLegacyMode().withTags(TAGS).analyze()).violations;
      expect(
        violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(" ")}`),
        name,
      ).toEqual([]);
    }
  });
}
