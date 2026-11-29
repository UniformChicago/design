import { test, expect } from "@playwright/test";
import { example, openControls } from "../support/controls.mjs";
import { eachBundle } from "../support/bundles.mjs";

eachBundle(["combobox", "popover", "search", "validation"], () => {
  // Combobox (APG combobox with a listbox popup): focus stays in the input, aria-activedescendant moves,
  // requests wait for a pause, the loading line appears only for a slow request, older replies are dropped,
  // and the empty, error and offline states are shown and announced. Without script it is a datalist input.
  const input = (page) => page.locator("#combobox-area");
  const options = (page) => page.locator("#combobox-area-listbox [role='option']");
  const open = (page, extra = {}) => openControls(page, { body: example("combobox"), ...extra });

  test("the script turns the datalist input into a combobox and dispose restores it", async ({ page }) => {
    await open(page, { mount: false });
    await expect(input(page)).toHaveAttribute("list", "combobox-area-list");
    await expect(input(page)).not.toHaveAttribute("role", "combobox");
    await page.evaluate(() => (window.__dispose = UniformInteractions.mount(document)));
    await expect(input(page)).toHaveAttribute("role", "combobox");
    await expect(input(page)).toHaveAttribute("aria-autocomplete", "list");
    await expect(input(page)).toHaveAttribute("aria-expanded", "false");
    await expect(input(page)).toHaveAttribute("aria-controls", "combobox-area-listbox");
    await expect(input(page)).not.toHaveAttribute("list", /./);
    await expect(page.locator("[data-u-combobox]")).toHaveAttribute("data-u-ready", "");
    await expect(page.locator(".u-combobox__listbox[role=listbox]")).toHaveCount(1);
    await page.evaluate(() => window.__dispose());
    await expect(input(page)).toHaveAttribute("list", "combobox-area-list");
    await expect(input(page)).not.toHaveAttribute("role", /./);
    await expect(input(page)).not.toHaveAttribute("aria-expanded", /./);
    await expect(page.locator(".u-combobox__popup")).toHaveCount(0);
    // A second mount after dispose works the same.
    await page.evaluate(() => UniformInteractions.mount(document));
    await input(page).fill("an");
    await expect(options(page)).toHaveCount(2);
  });

  test("suggestions from the datalist: arrows move the active option, Enter picks, focus never moves", async ({
    page,
  }) => {
    await open(page);
    const picks = [];
    await page.exposeFunction("__pick", (detail) => picks.push(detail));
    await page.evaluate(() =>
      document.addEventListener("uniform:combobox-select", (event) => window.__pick(event.detail)),
    );
    await input(page).focus();
    await page.keyboard.type("an");
    await expect(options(page)).toHaveText([/Canal District/, /412 Cedar Lane/]);
    await expect(input(page)).toHaveAttribute("aria-expanded", "true");
    await expect(page.locator("[data-u-combobox] [role='status']")).toHaveText("2 suggestions");
    await expect(options(page).first()).toContainText("Neighborhood");
    await page.keyboard.press("ArrowDown");
    await expect(input(page)).toHaveAttribute("aria-activedescendant", "combobox-area-listbox-0");
    await expect(options(page).nth(0)).toHaveAttribute("aria-selected", "true");
    await page.keyboard.press("ArrowDown");
    await expect(input(page)).toHaveAttribute("aria-activedescendant", "combobox-area-listbox-1");
    await expect(options(page).nth(0)).toHaveAttribute("aria-selected", "false");
    await page.keyboard.press("ArrowDown");
    await expect(input(page)).toHaveAttribute("aria-activedescendant", "combobox-area-listbox-0");
    await page.keyboard.press("ArrowUp");
    await expect(input(page)).toHaveAttribute("aria-activedescendant", "combobox-area-listbox-1");
    await expect(input(page)).toBeFocused();
    const url = page.url();
    await page.keyboard.press("Enter");
    await expect(input(page)).toHaveValue("412 Cedar Lane");
    await expect(input(page)).toHaveAttribute("aria-expanded", "false");
    await expect(input(page)).not.toHaveAttribute("aria-activedescendant", /./);
    await expect(page.locator("[data-u-combobox-value]")).toHaveValue("412 Cedar Lane");
    await expect(input(page)).toBeFocused();
    expect(page.url()).toBe(url); // Enter picked; it did not submit the form
    expect(picks).toEqual([{ value: "412 Cedar Lane", label: "412 Cedar Lane" }]);
    // The search field's clear button follows the picked value.
    await expect(page.locator(".u-search__clear")).toBeVisible();
  });

  test("Escape closes, then clears; Alt+Down opens without choosing; Tab closes; arrows in text reset", async ({
    page,
  }) => {
    await open(page);
    await input(page).focus();
    await page.keyboard.type("fo");
    await expect(options(page)).toHaveText([/Founders Square/]);
    await page.keyboard.press("Escape");
    await expect(input(page)).toHaveAttribute("aria-expanded", "false");
    await expect(input(page)).toHaveValue("fo");
    await page.keyboard.press("Alt+ArrowDown");
    await expect(input(page)).toHaveAttribute("aria-expanded", "true");
    await expect(input(page)).not.toHaveAttribute("aria-activedescendant", /./);
    await page.keyboard.press("ArrowDown");
    await expect(input(page)).toHaveAttribute("aria-activedescendant", "combobox-area-listbox-0");
    await page.keyboard.press("ArrowLeft");
    await expect(input(page)).not.toHaveAttribute("aria-activedescendant", /./);
    await page.keyboard.press("Escape");
    await page.keyboard.press("Escape");
    await expect(input(page)).toHaveValue("");
    await page.keyboard.type("ma");
    await expect(input(page)).toHaveAttribute("aria-expanded", "true");
    await page.keyboard.press("Tab");
    await expect(input(page)).toHaveAttribute("aria-expanded", "false");
  });

  test("a pointer pick keeps focus in the input", async ({ page }) => {
    await open(page);
    await input(page).focus();
    await page.keyboard.type("60");
    await expect(options(page)).toHaveText([/60614/]);
    await options(page).first().click();
    await expect(input(page)).toHaveValue("60614");
    await expect(input(page)).toBeFocused();
    await expect(page.locator(".u-combobox__popup")).toBeHidden();
  });

  test("matching ignores case and accents in the page locale", async ({ page }) => {
    await open(page);
    await input(page).fill("ÁN");
    await expect(options(page)).toHaveCount(2);
  });

  test("async: one request per pause, loading only when slow, older replies dropped", async ({ page }) => {
    await open(page);
    await page.evaluate(() => {
      window.__requests = [];
      document.addEventListener("uniform:combobox-search", (event) => {
        const { query, signal, respond } = event.detail;
        let resolve, reject;
        respond(new Promise((y, n) => ((resolve = y), (reject = n))));
        window.__requests.push({ query, resolve, reject, signal, at: performance.now() });
      });
    });
    const root = page.locator("[data-u-combobox]");
    await input(page).focus();
    await page.keyboard.type("chi", { delay: 40 });
    await expect.poll(() => page.evaluate(() => window.__requests.map((r) => r.query))).toEqual(["chi"]);
    // Not loading yet; the loading line appears only once the request has been out about 400ms.
    expect(await root.getAttribute("data-u-state")).toBeNull();
    await expect(root).toHaveAttribute("data-u-state", "loading");
    const waited = await page.evaluate(() => performance.now() - window.__requests[0].at);
    expect(waited).toBeGreaterThanOrEqual(380);
    await expect(page.locator(".u-combobox__message")).toHaveText("Searching…");
    await expect(page.locator(".u-combobox__popup")).toBeVisible();
    // A newer query aborts the older one; the older reply, when it lands, is dropped.
    await page.keyboard.type("c");
    await expect.poll(() => page.evaluate(() => window.__requests.length)).toBe(2);
    expect(await page.evaluate(() => window.__requests[0].signal.aborted)).toBe(true);
    await page.evaluate(() =>
      window.__requests[1].resolve([{ value: "c-1", label: "Chicago", detail: "City" }, "Chicago Heights"]),
    );
    await expect(options(page)).toHaveText([/ChicagoCity/, /Chicago Heights/]);
    await page.evaluate(() => window.__requests[0].resolve(["Stale reply"]));
    await page.waitForTimeout(100);
    await expect(options(page)).toHaveCount(2);
    expect(await root.getAttribute("data-u-state")).toBeNull();
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    await expect(page.locator("[data-u-combobox-value]")).toHaveValue("c-1");
    await expect(input(page)).toHaveValue("Chicago");
  });

  const hold = (page) =>
    page.evaluate(() => {
      window.__requests = [];
      document.addEventListener("uniform:combobox-search", (event) => {
        const { query, signal, respond } = event.detail;
        let resolve;
        respond(new Promise((y) => (resolve = y)));
        window.__requests.push({ query, resolve, signal });
      });
    });

  test("Escape cancels a pending request: it aborts, and a late reply never reopens the popup", async ({
    page,
  }) => {
    await open(page);
    await hold(page);
    await input(page).focus();
    await page.keyboard.type("chi");
    await expect(page.locator("[data-u-combobox]")).toHaveAttribute("data-u-state", "loading");
    await page.keyboard.press("Escape");
    expect(await page.evaluate(() => window.__requests[0].signal.aborted)).toBe(true);
    await expect(page.locator(".u-combobox__popup")).toBeHidden();
    await page.evaluate(() => window.__requests[0].resolve(["Chicago"]));
    await page.waitForTimeout(100);
    await expect(page.locator(".u-combobox__popup")).toBeHidden();
    await expect(input(page)).toHaveAttribute("aria-expanded", "false");
  });

  test("dispose while a request is pending aborts it and drops the late reply", async ({ page }) => {
    await open(page);
    await hold(page);
    await input(page).focus();
    await page.keyboard.type("chi");
    await expect.poll(() => page.evaluate(() => window.__requests.length)).toBe(1);
    await page.evaluate(() => window.__dispose());
    expect(await page.evaluate(() => window.__requests[0].signal.aborted)).toBe(true);
    await page.evaluate(() => window.__requests[0].resolve(["Chicago"]));
    await page.waitForTimeout(100);
    await expect(page.locator(".u-combobox__popup")).toHaveCount(0);
    await expect(input(page)).not.toHaveAttribute("role", "combobox");
  });

  test("an aborted request that rejects with AbortError says nothing", async ({ page }) => {
    await open(page);
    await page.evaluate(() => {
      window.__n = 0;
      document.addEventListener("uniform:combobox-search", (event) => {
        const { signal, respond } = event.detail;
        window.__n++;
        respond(
          new Promise((resolve, reject) =>
            signal.addEventListener("abort", () => reject(new DOMException("x", "AbortError"))),
          ),
        );
      });
    });
    await input(page).focus();
    await page.keyboard.type("chi");
    await expect.poll(() => page.evaluate(() => window.__n)).toBe(1);
    await page.keyboard.type("c");
    await expect.poll(() => page.evaluate(() => window.__n)).toBe(2);
    await page.waitForTimeout(100);
    await expect(page.locator("[data-u-combobox]")).not.toHaveAttribute("data-u-state", "error");
    await expect(page.locator(".u-combobox__message")).not.toHaveText(/unavailable/);
  });

  test("a fast reply never shows the loading line", async ({ page }) => {
    await open(page);
    await page.evaluate(() => {
      window.__states = [];
      const root = document.querySelector("[data-u-combobox]");
      new MutationObserver(() => window.__states.push(root.dataset.uState)).observe(root, {
        attributes: true,
        attributeFilter: ["data-u-state"],
      });
      document.addEventListener("uniform:combobox-search", (event) =>
        event.detail.respond(new Promise((resolve) => setTimeout(() => resolve(["Oak Park"]), 50))),
      );
    });
    await input(page).fill("oak");
    await expect(options(page)).toHaveText([/Oak Park/]);
    await page.waitForTimeout(500);
    expect(await page.evaluate(() => window.__states)).not.toContain("loading");
  });

  test("empty, error and offline states are shown in the popup and announced", async ({ page, context }) => {
    await open(page);
    await page.evaluate(() => {
      window.__mode = "empty";
      document.addEventListener("uniform:combobox-search", (event) =>
        event.detail.respond(window.__mode === "empty" ? [] : Promise.reject(new Error("down"))),
      );
    });
    const root = page.locator("[data-u-combobox]");
    const status = page.locator("[data-u-combobox] [role='status']");
    const message = page.locator(".u-combobox__message");
    await input(page).focus();
    await page.keyboard.type("zz");
    await expect(root).toHaveAttribute("data-u-state", "empty");
    await expect(message).toHaveText("No matches for “zz”.");
    await expect(status).toHaveText("No matches for “zz”.");
    await expect(page.locator(".u-combobox__listbox")).toBeHidden();
    await page.evaluate(() => (window.__mode = "error"));
    await page.keyboard.type("z");
    await expect(root).toHaveAttribute("data-u-state", "error");
    await expect(message).toHaveText("Suggestions are unavailable. You can still search.");
    await expect(status).toHaveText("Suggestions are unavailable. You can still search.");
    await context.setOffline(true);
    await page.keyboard.type("z");
    await expect(message).toHaveText("You are offline. Suggestions return when you reconnect.");
    await context.setOffline(false);
    // Emptying the field closes the popup and clears the state.
    await input(page).fill("");
    await expect(page.locator(".u-combobox__popup")).toBeHidden();
    expect(await root.getAttribute("data-u-state")).toBeNull();
  });

  test("the words come from the string catalog and follow the page language", async ({ page }) => {
    await open(page, {
      html: 'lang="xx"',
      options: { strings: { "combobox.count": { one: "{count} idea", other: "{count} ideas" } } },
    });
    await page.evaluate(() => UniformStrings.add("xx", { "combobox.empty": "Nothing for {query}" }));
    await input(page).fill("an");
    await expect(page.locator("[data-u-combobox] [role='status']")).toHaveText("2 ideas");
    await input(page).fill("qqq");
    await expect(page.locator(".u-combobox__message")).toHaveText("Nothing for qqq");
  });

  test("the active option is marked by more than color, and forced colors draw it in the highlight pair", async ({
    page,
  }) => {
    await open(page);
    await input(page).fill("an");
    await expect(options(page)).toHaveCount(2);
    await input(page).press("ArrowDown");
    const style = () =>
      options(page)
        .first()
        .evaluate((el) => {
          const css = getComputedStyle(el);
          return { border: css.borderInlineStartColor, background: css.backgroundColor };
        });
    const other = await options(page)
      .nth(1)
      .evaluate((el) => getComputedStyle(el).borderInlineStartColor);
    const active = await style();
    expect(active.border).not.toBe(other);
    await page.emulateMedia({ forcedColors: "active" });
    if (await page.evaluate(() => matchMedia("(forced-colors: active)").matches)) {
      const forced = await style();
      const plain = await options(page)
        .nth(1)
        .evaluate((el) => getComputedStyle(el).backgroundColor);
      expect(forced.background).not.toBe(plain);
    }
  });

  test("at the bottom of the screen the popup stays inside the visible viewport", async ({ page }) => {
    const height = page.viewportSize().height;
    await openControls(page, {
      body:
        `<div style="block-size: ${height - 130}px"></div>` +
        example("combobox") +
        `<div style="block-size: 40px"></div>`,
    });
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await input(page).fill("o");
    await expect(options(page)).toHaveCount(5);
    const fit = await page.evaluate(() => {
      const popup = document.querySelector(".u-combobox__popup").getBoundingClientRect();
      const field = document.querySelector("[data-u-combobox] .u-search").getBoundingClientRect();
      const view = window.visualViewport;
      const top = view ? view.offsetTop : 0;
      return {
        top: popup.top - top,
        bottom: popup.bottom - top,
        height: view ? view.height : innerHeight,
        above: popup.bottom <= field.top + 1,
        tall: popup.height,
      };
    });
    expect(fit.top).toBeGreaterThanOrEqual(-1);
    expect(fit.bottom).toBeLessThanOrEqual(fit.height + 1);
    // There was more room above the field, so the popup opened there and shows several options.
    expect(fit.above).toBe(true);
    expect(fit.tall).toBeGreaterThan(150);
    // Every option is reachable inside the popup.
    await page.keyboard.press("ArrowUp");
    await expect(options(page).nth(4)).toBeInViewport();
  });
});
