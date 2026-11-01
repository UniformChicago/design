import { test, expect } from "@playwright/test";
import { example, openKit, axe, smallestTarget } from "../support/nav-feedback.mjs";
import { eachBundle } from "../support/bundles.mjs";

// Agent review: effects stated before acting, apply plus Undo through the toast part, diff marks that are not
// color, provenance time through Intl, and the needs-review marker.
const markup = example("review");

for (const theme of ["dark", "light"])
  for (const contrast of ["", "more"])
    test(`review: no axe violations in the ${theme} theme${contrast ? " with more contrast" : ""}`, async ({
      page,
    }) => {
      await openKit(page, markup, { theme, contrast });
      expect(await axe(page)).toEqual([]);
    });

test("without the script the page renders and every action names its effect", async ({ page }) => {
  await openKit(page, markup, { mount: false });
  await expect(page.locator(".u-review")).toBeVisible();
  for (const [name, effect] of [
    ["Approve", /sends the email to 3 recipients/],
    ["Edit", /nothing is sent/],
    ["Reject", /discards the draft/],
  ]) {
    const button = page.getByRole("button", { name, exact: true });
    await expect(button).toHaveAccessibleDescription(effect);
    await expect(page.locator(`#review-${name.toLowerCase()}`)).toBeVisible();
  }
});

test("review actions stay grouped on a wide surface", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openKit(page, markup, { mount: false });
  await page.locator(".u-review").evaluate((el) => {
    el.style.inlineSize = "1200px";
  });
  const columns = await page
    .locator(".u-review__action")
    .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().width));
  expect(columns.length).toBe(3);
  expect(Math.max(...columns)).toBeLessThanOrEqual(288);
});

test("diff marks are glyph plus text label plus line style, not color alone", async ({ page }) => {
  await openKit(page, markup, { mount: false });
  const ins = page.locator(".u-diff__ins").first();
  const del = page.locator(".u-diff__del").first();
  await expect(ins).toContainText("Added:");
  await expect(del).toContainText("Removed:");
  expect(await ins.evaluate((el) => getComputedStyle(el, "::before").content)).toContain("+");
  expect(await del.evaluate((el) => getComputedStyle(el, "::before").content)).toContain("−");
  expect(await ins.evaluate((el) => getComputedStyle(el).textDecorationLine)).toBe("underline");
  expect(await del.evaluate((el) => getComputedStyle(el).textDecorationLine)).toBe("line-through");
});

test("split diff is two columns wide and stacks on a phone; nothing scrolls sideways", async ({ page }) => {
  await page.setViewportSize({ width: 900, height: 800 });
  await openKit(page, markup, { mount: false });
  const sides = page.locator(".u-diff--split .u-diff__side");
  const [a, b] = await sides.evaluateAll((all) => all.map((el) => el.getBoundingClientRect()));
  expect(Math.abs(a.top - b.top)).toBeLessThan(2);
  await page.setViewportSize({ width: 360, height: 800 });
  const [c, d] = await sides.evaluateAll((all) => all.map((el) => el.getBoundingClientRect()));
  expect(d.top).toBeGreaterThan(c.bottom - 1);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth),
  ).toBe(true);
});

test("needs-review is its own attribute with a glyph and words, scoped to blocks that opt in", async ({
  page,
}) => {
  await openKit(page, markup, { mount: false });
  const row = page.locator("[data-u-needs-review]").first();
  await expect(row.locator(".u-review-mark")).toHaveText("Needs review");
  // The glyph is the shared status marker: a drawn line icon (a clip-path shape filled in the status color),
  // never a typed character.
  const marker = await row.locator(".u-review-mark").evaluate((el) => {
    const s = getComputedStyle(el, "::before");
    return { clip: s.clipPath, width: parseFloat(s.width), fill: s.backgroundColor };
  });
  expect(marker.clip).toContain("polygon");
  expect(marker.width).toBeGreaterThan(0);
  expect(marker.fill).not.toBe("rgba(0, 0, 0, 0)");
  expect(await row.evaluate((el) => getComputedStyle(el).borderInlineStartWidth)).toBe("3px");
  // No state class and no data-u-state: card and field states are not touched by it.
  expect(await page.locator('[data-u-state="needs-review"]').count()).toBe(0);
  // An element outside the opted-in blocks gets no edge, and a card's own state is not read as needs-review.
  await page.evaluate(() => {
    document.body.insertAdjacentHTML(
      "beforeend",
      '<div id="loose" data-u-needs-review>Loose</div><div id="card" class="u-card" data-u-state="needs-review">Card</div>',
    );
  });
  expect(await page.locator("#loose").evaluate((el) => getComputedStyle(el).borderInlineStartWidth)).toBe(
    "0px",
  );
  expect(await page.locator("#card").evaluate((el) => getComputedStyle(el).borderInlineStartColor)).not.toBe(
    await row.evaluate((el) => getComputedStyle(el).borderInlineStartColor),
  );
});

eachBundle(["toast", "review"], () => {
  test("provenance time is formatted with Intl in the page language", async ({ page }) => {
    await openKit(page, markup, { lang: "de" });
    const expected = await page.evaluate(() =>
      new Intl.DateTimeFormat("de", { dateStyle: "medium", timeStyle: "short" }).format(
        new Date("2026-10-26T14:05:00Z"),
      ),
    );
    await expect(page.locator(".u-review .u-provenance__time")).toHaveText(expected);
  });

  test("Approve applies at once, the toast offers Undo for the stated window, and Undo restores", async ({
    page,
  }) => {
    await openKit(page, markup);
    await page.evaluate(() => {
      globalThis.events = [];
      document.addEventListener("uniform:review", (e) => globalThis.events.push(e.detail));
    });
    await page.getByRole("button", { name: "Approve", exact: true }).click();
    const bar = page.locator(".u-review");
    await expect(bar).toHaveAttribute("data-u-state", "approved");
    await expect(page.locator(".u-review__actions")).toBeHidden();
    await expect(page.locator(".u-toast")).toContainText("waits 10 seconds");
    await expect(page.locator(".u-review__status")).toBeFocused();
    await page.getByRole("button", { name: "Undo" }).click();
    await expect(bar).toHaveAttribute("data-u-state", "pending");
    await expect(page.getByRole("button", { name: "Approve", exact: true })).toBeFocused();
    const events = await page.evaluate(() => globalThis.events);
    expect(events.map((e) => e.decision)).toEqual(["approve", "undo"]);
    expect(events[0].key).toBeTruthy();
    expect(events[1].key).not.toBe(events[0].key);
  });

  test("a canceled uniform:review applies nothing; Reject and Edit behave as stated", async ({ page }) => {
    await openKit(page, markup);
    await page.evaluate(() =>
      document.addEventListener(
        "uniform:review",
        (e) => e.detail.decision === "approve" && e.preventDefault(),
      ),
    );
    await page.getByRole("button", { name: "Approve", exact: true }).click();
    await expect(page.locator(".u-review")).toHaveAttribute("data-u-state", "pending");
    await expect(page.locator(".u-toast")).toHaveCount(0);
    await page.getByRole("button", { name: "Edit", exact: true }).click();
    await expect(page.locator(".u-review")).toHaveAttribute("data-u-state", "pending");
    await page.getByRole("button", { name: "Reject", exact: true }).click();
    await expect(page.locator(".u-review")).toHaveAttribute("data-u-state", "rejected");
    await expect(page.locator(".u-review__status")).toContainText("Nothing was applied");
  });

  test("the bar fits a 320px screen and its buttons meet the 24px minimum", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 700 });
    await openKit(page, markup);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth),
    ).toBe(true);
    const size = await smallestTarget(page.locator(".u-review__action > .u-button"));
    expect(size.height).toBeGreaterThanOrEqual(24);
  });

  test("after a decision focus is on the status line, and Dismiss keeps it in the bar", async ({ page }) => {
    await openKit(page, markup);
    await page.getByRole("button", { name: "Approve", exact: true }).click();
    const status = page.locator(".u-review__status");
    await expect(status).toBeFocused();
    await page.getByRole("button", { name: "Dismiss" }).click();
    await expect(page.locator(".u-toast")).toHaveCount(0);
    await expect(status).toBeFocused();
    await expect(page.locator(".u-review")).toHaveAttribute("data-u-state", "approved");
    // The same by keyboard, after Reject.
    await openKit(page, markup);
    await page.getByRole("button", { name: "Reject", exact: true }).focus();
    await page.keyboard.press("Enter");
    await expect(status).toBeFocused();
    await page.getByRole("button", { name: "Dismiss" }).focus();
    await page.keyboard.press("Enter");
    await expect(status).toBeFocused();
  });

  for (const dir of ["ltr", "rtl"])
    test(`the toast is anchored to the window, bottom-center, in ${dir}`, async ({ page }) => {
      await page.setViewportSize({ width: 1000, height: 800 });
      await openKit(page, markup, { dir });
      await page.getByRole("button", { name: "Approve", exact: true }).click();
      await expect(page.locator(".u-toast")).toBeVisible();
      await expect(page.locator(".u-toaster")).not.toHaveAttribute("data-u-state", "placed");
      const t = await page.locator(".u-toast").evaluate((el) => {
        const r = el.getBoundingClientRect();
        return { left: r.left, right: r.right, bottom: r.bottom };
      });
      expect(Math.abs((t.left + t.right) / 2 - 500)).toBeLessThan(2);
      expect(800 - t.bottom).toBeLessThanOrEqual(40);
    });

  test("Reject offers the same Undo toast, and Undo returns the bar to pending", async ({ page }) => {
    await openKit(page, markup);
    await page.evaluate(() => {
      globalThis.events = [];
      document.addEventListener("uniform:review", (e) => globalThis.events.push(e.detail.decision));
    });
    await page.getByRole("button", { name: "Reject", exact: true }).click();
    await expect(page.locator(".u-review")).toHaveAttribute("data-u-state", "rejected");
    await expect(page.locator(".u-toast")).toContainText("Nothing was applied");
    await page.getByRole("button", { name: "Undo" }).click();
    await expect(page.locator(".u-review")).toHaveAttribute("data-u-state", "pending");
    await expect(page.getByRole("button", { name: "Reject", exact: true })).toBeFocused();
    expect(await page.evaluate(() => globalThis.events)).toEqual(["reject", "undo"]);
  });

  test("the default applied text is Approved. and waitUntil confirms before anything applies", async ({
    page,
  }) => {
    await openKit(page, markup.replace(/ data-u-applied="[^"]*"/, ""));
    await page.evaluate(() => {
      globalThis.keys = [];
      document.addEventListener("uniform:review", (e) => {
        if (e.detail.decision !== "approve") return;
        globalThis.keys.push(e.detail.key);
        e.detail.waitUntil(
          new Promise((resolve, reject) => {
            globalThis.settle = { resolve, reject };
          }),
        );
      });
    });
    const bar = page.locator(".u-review");
    await page.getByRole("button", { name: "Approve", exact: true }).click();
    await expect(bar).toHaveAttribute("data-u-state", "applying");
    await expect(bar).toHaveAttribute("aria-busy", "true");
    await expect(page.locator(".u-toast")).toHaveCount(0);
    await page.evaluate(() => globalThis.settle.reject(new Error("offline")));
    await expect(bar).toHaveAttribute("data-u-state", "pending");
    await expect(page.locator(".u-review__status")).toContainText("Nothing changed");
    await expect(page.getByRole("button", { name: "Approve", exact: true })).toBeFocused();
    // The retry repeats the key of the attempt that failed; the next one confirms.
    await page.getByRole("button", { name: "Approve", exact: true }).click();
    await page.evaluate(() => globalThis.settle.resolve());
    await expect(bar).toHaveAttribute("data-u-state", "approved");
    await expect(page.locator(".u-toast")).toContainText("Approved.");
    await expect(page.locator(".u-review__status")).toHaveText("Approved.");
    const keys = await page.evaluate(() => globalThis.keys);
    expect(keys[1]).toBe(keys[0]);
  });

  // A listener that confirms each decision with a promise the test settles by hand.
  const confirm = (page, only) =>
    page.evaluate((only) => {
      globalThis.keys = [];
      globalThis.calls = [];
      document.addEventListener("uniform:review", (e) => {
        if (only && !only.includes(e.detail.decision)) return;
        globalThis.keys.push(e.detail.key);
        globalThis.calls.push(e.detail.decision);
        e.detail.waitUntil(
          new Promise((resolve, reject) => {
            globalThis.settle = { resolve, reject };
          }),
        );
      });
    }, only);
  const approved = async (page) => {
    await page.getByRole("button", { name: "Approve", exact: true }).click();
    await page.evaluate(() => globalThis.settle.resolve());
    await expect(page.locator(".u-review")).toHaveAttribute("data-u-state", "approved");
  };

  test("async Undo keeps the decision until the app confirms, then returns to pending", async ({ page }) => {
    await openKit(page, markup);
    await confirm(page);
    const bar = page.locator(".u-review");
    await approved(page);
    await page.getByRole("button", { name: "Undo" }).click();
    await expect(bar).toHaveAttribute("data-u-state", "applying");
    await expect(bar).toHaveAttribute("aria-busy", "true");
    await expect(page.locator(".u-review__status")).toHaveText("Undoing…");
    await expect(page.locator(".u-review__status")).not.toContainText("undone");
    // A repeat press while pending sends nothing.
    await page.locator('[data-u-review="approve"]').evaluate((el) => el.click());
    expect(await page.evaluate(() => globalThis.calls)).toEqual(["approve", "undo"]);
    await page.evaluate(() => globalThis.settle.resolve());
    await expect(bar).toHaveAttribute("data-u-state", "pending");
    await expect(bar).not.toHaveAttribute("aria-busy", /./);
    await expect(page.locator(".u-review__status")).toHaveText("Decision undone.");
    await expect(page.getByRole("button", { name: "Approve", exact: true })).toBeFocused();
  });

  test("a failed async Undo returns to the decided state, says so, and offers Undo again with the same key", async ({
    page,
  }) => {
    await openKit(page, markup);
    await confirm(page);
    const bar = page.locator(".u-review");
    await approved(page);
    await page.getByRole("button", { name: "Undo" }).click();
    await expect(bar).toHaveAttribute("data-u-state", "applying");
    await page.evaluate(() => globalThis.settle.reject(new Error("offline")));
    await expect(bar).toHaveAttribute("data-u-state", "approved");
    await expect(bar).not.toHaveAttribute("aria-busy", /./);
    await expect(page.locator(".u-toast")).toContainText("Could not undo that. The decision stands.");
    await expect(page.locator(".u-review__status")).toBeFocused();
    await page.getByRole("button", { name: "Undo" }).click();
    await page.evaluate(() => globalThis.settle.resolve());
    await expect(bar).toHaveAttribute("data-u-state", "pending");
    const keys = await page.evaluate(() => globalThis.keys);
    expect(keys[2]).toBe(keys[1]); // the retried Undo repeats the key of the failed one
  });

  test("a repeat press while applying sends nothing, and Escape does not cancel it", async ({ page }) => {
    await openKit(page, markup);
    await confirm(page);
    const bar = page.locator(".u-review");
    await page.getByRole("button", { name: "Approve", exact: true }).click();
    await page.locator('[data-u-review="reject"]').evaluate((el) => el.click());
    await page.locator('[data-u-review="approve"]').evaluate((el) => el.click());
    await page.keyboard.press("Escape");
    await expect(bar).toHaveAttribute("data-u-state", "applying");
    expect(await page.evaluate(() => globalThis.calls)).toEqual(["approve"]);
  });

  test("dispose while applying restores the bar, and a late settle changes nothing", async ({ page }) => {
    for (const how of ["resolve", "reject"]) {
      await openKit(page, markup);
      await confirm(page);
      const bar = page.locator(".u-review");
      await page.getByRole("button", { name: "Approve", exact: true }).click();
      await expect(bar).toHaveAttribute("data-u-state", "applying");
      await page.evaluate(() => globalThis.dispose());
      await expect(bar).toHaveAttribute("data-u-state", "pending");
      await expect(bar).not.toHaveAttribute("aria-busy", /./);
      await page.evaluate((how) => globalThis.settle[how](new Error("x")), how);
      await page.waitForTimeout(80);
      await expect(bar).toHaveAttribute("data-u-state", "pending");
      await expect(page.locator(".u-toast")).toHaveCount(0);
    }
  });

  test("dispose while an Undo is pending puts the decision back", async ({ page }) => {
    await openKit(page, markup);
    await confirm(page);
    const bar = page.locator(".u-review");
    await approved(page);
    await page.getByRole("button", { name: "Undo" }).click();
    await expect(bar).toHaveAttribute("data-u-state", "applying");
    await page.evaluate(() => globalThis.dispose());
    await expect(bar).toHaveAttribute("data-u-state", "approved");
    await page.evaluate(() => globalThis.settle.resolve());
    await page.waitForTimeout(80);
    await expect(bar).toHaveAttribute("data-u-state", "approved");
  });

  test("the status line is not live while the toast announces, and drops Undo when the window closes", async ({
    page,
  }) => {
    await page.clock.install();
    await openKit(page, markup);
    const status = page.locator(".u-review__status");
    await page.getByRole("button", { name: "Approve", exact: true }).click();
    await page.clock.runFor(200);
    await expect(page.locator(".u-toast")).toContainText("you can undo it");
    await expect(status).toHaveAttribute("aria-live", "off");
    await expect(status).toContainText("undo");
    // The window is the stated 10 seconds.
    await page.clock.runFor(9000);
    await expect(page.locator(".u-toast")).toHaveCount(1);
    await page.clock.runFor(1200);
    await expect(page.locator(".u-toast")).toHaveCount(0);
    await expect(status).toHaveText("Approved.");
    await expect(page.locator(".u-review")).toHaveAttribute("data-u-state", "approved");
  });

  test("the Undo window waits while keyboard focus is in the bar or the toast", async ({ page }) => {
    await page.clock.install();
    await openKit(page, markup);
    await page.getByRole("button", { name: "Approve", exact: true }).focus();
    await page.keyboard.press("Enter");
    await page.clock.runFor(200);
    await expect(page.locator(".u-review__status")).toBeFocused();
    await page.clock.runFor(30000);
    await expect(page.locator(".u-toast")).toHaveCount(1);
    // Focus leaves: the full window starts again from what was left.
    await page.evaluate(() => document.activeElement.blur());
    await page.clock.runFor(9000);
    await expect(page.locator(".u-toast")).toHaveCount(1);
    await page.clock.runFor(1500);
    await expect(page.locator(".u-toast")).toHaveCount(0);
    // Focus inside the toast holds it too.
    await openKit(page, markup);
    await page.getByRole("button", { name: "Approve", exact: true }).click();
    await page.clock.runFor(200);
    await page.getByRole("button", { name: "Undo" }).focus();
    await page.clock.runFor(30000);
    await expect(page.locator(".u-toast")).toHaveCount(1);
  });
});
