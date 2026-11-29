import AxeBuilder from "@axe-core/playwright";
import { expect } from "@playwright/test";
import { example, openData, fitsWidth } from "./data.mjs";

// Helpers for the navigation and feedback family specs: a page around catalog examples with the kit's
// stylesheets and interactions, mounted the way an adopter mounts it.
export { example, fitsWidth };
export const SCRIPTS = ["strings.js", "interactions.js"];

export async function openKit(page, body, { mount = true, ...options } = {}) {
  await openData(page, body, { scripts: SCRIPTS, ...options });
  if (mount) await page.evaluate(() => (globalThis.dispose = UniformInteractions.mount(document)));
}

// axe on <main> (and anything the script moved to the body), as "rule: targets" lines.
export async function axe(page, include = "body") {
  const { violations } = await new AxeBuilder({ page }).include(include).analyze();
  return violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(" ")}`);
}

// The smallest box of the matched, visible elements, in CSS pixels.
export async function smallestTarget(locator) {
  const boxes =
    (await locator.evaluateAll((all) =>
      all
        .filter((el) => el.getClientRects().length)
        .map((el) => {
          const r = el.getBoundingClientRect();
          return [r.width, r.height];
        }),
    )) || [];
  expect(boxes.length).toBeGreaterThan(0);
  return { width: Math.min(...boxes.map((b) => b[0])), height: Math.min(...boxes.map((b) => b[1])) };
}

// A strict CSP like an adopter's: same-origin scripts and styles only, no inline anything.
export const CSP =
  "<meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self'\" />";
