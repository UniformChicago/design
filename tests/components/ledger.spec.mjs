import { test, expect } from "@playwright/test";
import { openKit, axe } from "../support/nav-feedback.mjs";

// The blueprint ledger as one grammar: the same edge scale (2px inline, 3px block) and the shared marker on
// the neutral tag, a meaningful panel, an inline error, a warning, an upload row and a fact without a value.
const BODY = `
<span class="u-tag u-tag--neutral">Neutral</span>
<div class="u-panel u-panel--warning"><p class="u-heading">Heads up</p><p>Body.</p></div>
<div class="u-field"><label for="a">Rate</label><input id="a" aria-describedby="a-e" aria-invalid="true" />
  <span class="u-field__error" id="a-e">Enter the rate.</span>
  <span class="u-field__error" id="a-w" data-u-state="warning">Unusually high rate.</span></div>
<span class="u-file-row" data-u-state="needed" role="status">Needed</span>
<span class="u-file-row" data-u-state="in-review" role="status">In review</span>
<span class="u-file-row" data-u-state="rejected" role="status">Wrong type</span>
<dl class="u-facts"><dt>Tax</dt><dd data-u-state="withheld">Withheld</dd></dl>`;

const read = (locator, pseudo) =>
  locator.evaluate((el, p) => {
    const s = getComputedStyle(el, p);
    return p
      ? { clip: s.clipPath, fill: s.backgroundColor }
      : { edge: s.borderInlineStartWidth, color: s.borderInlineStartColor, text: s.color };
  }, pseudo);

test("ledger hosts share the edge scale and marker, and neutral states draw no marker", async ({ page }) => {
  await openKit(page, BODY);
  const edge = async (sel) => (await read(page.locator(sel).first())).edge;
  expect(await edge(".u-tag--neutral")).toBe("2px");
  expect(await edge(".u-facts dd")).toBe("2px");
  for (const sel of [".u-panel--warning", ".u-field__error", ".u-file-row"])
    expect(await edge(sel), sel).toBe("3px");
  expect((await read(page.locator(".u-tag--neutral"), "::before")).clip).toBe("none");
  expect((await read(page.locator(".u-file-row[data-u-state=needed]"), "::before")).clip).toBe("none");
  expect((await read(page.locator(".u-facts dd"), "::before")).clip).toBe("none");
  const warning = await read(page.locator(".u-field__error[data-u-state=warning]"), "::before");
  const danger = await read(page.locator("#a-e"), "::before");
  const review = await read(page.locator(".u-file-row[data-u-state=in-review]"), "::before");
  expect(warning.clip).toMatch(/polygon/);
  expect(danger.clip).toMatch(/polygon/);
  expect(warning.clip).not.toBe(danger.clip);
  expect(warning.fill).toBe(review.fill);
  expect((await read(page.locator("#a-e"))).text).toBe((await read(page.locator("#a-w"))).text);
  expect(await axe(page)).toEqual([]);
});
