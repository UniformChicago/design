import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { example, openControls } from "../support/controls.mjs";
import { openKitPage } from "../support/kit-page.mjs";
import { eachBundle } from "../support/bundles.mjs";

eachBundle(["validation"], () => {
  // Form validation, the GOV.UK pattern: the summary always shows on a submit with errors (even one) and takes
  // focus; the title gets "Error: "; after the first submit an error clears while typing once fixed, but a new
  // one is added only on blur or change; error text is never a live region; the script adds novalidate;
  // numbers are parsed in the page locale and never rewritten; a busy submit ignores repeats and rotates its key.
  const form = (page) => page.locator("form[data-u-validate]");
  const summary = (page) => page.locator(".u-error-summary");
  const submit = (page) => page.getByRole("button", { name: "Send offer" });
  const open = async (page, extra = {}) => {
    await openControls(page, { body: example("forms"), ...extra });
    await page.evaluate(() => (document.title = "Offer"));
  };
  const fillValid = async (page) => {
    await page.locator("#ex-deal").fill("100 Example St");
    await page.locator("#ex-price").fill("450,000");
    await page.locator("#ex-terms").check();
  };

  test("the markup never carries novalidate; the script adds it and dispose takes it away", async ({
    page,
  }) => {
    expect(readFileSync(new URL("../../site/examples/forms.html", import.meta.url), "utf8")).not.toMatch(
      /novalidate/i,
    );
    await open(page, { mount: false });
    expect(await form(page).evaluate((el) => el.noValidate)).toBe(false);
    await page.evaluate(() => (window.__dispose = UniformInteractions.mount(document)));
    expect(await form(page).evaluate((el) => el.noValidate)).toBe(true);
    await expect(form(page)).toHaveAttribute("data-u-ready", "");
    await submit(page).click();
    await expect(summary(page)).toBeVisible();
    await page.evaluate(() => window.__dispose());
    expect(await form(page).evaluate((el) => el.noValidate)).toBe(false);
    await expect(summary(page)).toHaveCount(0);
    expect(await page.title()).toBe("Offer");
    await expect(page.locator("#ex-deal")).not.toHaveAttribute("aria-invalid", /./);
    await expect(page.locator("#ex-deal-error")).toBeHidden();
  });

  test("a submit with errors shows and focuses the summary, prefixes the title and marks each field", async ({
    page,
  }) => {
    await open(page);
    await submit(page).click();
    await expect(summary(page)).toBeVisible();
    await expect(summary(page)).toBeFocused();
    expect(await page.title()).toBe("Error: Offer");
    await expect(summary(page).getByRole("heading")).toHaveText("There is a problem");
    await expect(summary(page).getByRole("link")).toHaveText([
      "Enter the property address.",
      "Enter the offer price.",
      "Confirm that you have read the disclosure.",
    ]);
    for (const id of ["ex-deal", "ex-price", "ex-terms"]) {
      await expect(page.locator(`#${id}`)).toHaveAttribute("aria-invalid", "true");
      await expect(page.locator(`#${id}-error`)).toBeVisible();
      await expect(page.locator(`#${id}`)).toHaveAttribute(
        "aria-describedby",
        new RegExp(`\\b${id}-error\\b`),
      );
    }
    // The error text reads "Error: <message>" to a screen reader; the prefix is visually hidden.
    await expect(page.locator("#ex-deal-error")).toHaveText("Error: Enter the property address.");
    await expect(page.locator("#ex-deal-error .u-sr")).toHaveText("Error: ");
    // Never a live region.
    for (const selector of [".u-error-summary", ".u-field__error"])
      for (const el of await page.locator(selector).all()) {
        expect(await el.getAttribute("aria-live")).toBeNull();
        expect(await el.getAttribute("role")).toBeNull();
        expect(await el.locator("[aria-live], [role='alert'], [role='status']").count()).toBe(0);
      }
    // A valid field does not point at a hidden error.
    await expect(page.locator("#ex-category")).toHaveAttribute("aria-describedby", "ex-category-hint");
  });

  test("the summary shows for a single error too, and its link moves focus to the field", async ({
    page,
  }) => {
    await open(page);
    await page.locator("#ex-deal").fill("100 Example St");
    await page.locator("#ex-terms").check();
    await submit(page).click();
    await expect(summary(page)).toBeFocused();
    await expect(summary(page).getByRole("link")).toHaveText(["Enter the offer price."]);
    await summary(page).getByRole("link").click();
    await expect(page.locator("#ex-price")).toBeFocused();
  });

  test("after the first submit errors clear while typing, but new errors wait for blur or change", async ({
    page,
  }) => {
    await open(page);
    // Before any submit nothing is flagged on blur.
    await page.locator("#ex-deal").focus();
    await page.locator("#ex-price").focus();
    await expect(page.locator("#ex-deal")).not.toHaveAttribute("aria-invalid", /./);
    await submit(page).click();
    await expect(summary(page).getByRole("link")).toHaveCount(3);
    await page.locator("#ex-deal").focus();
    await page.keyboard.type("1");
    // Cleared live, without leaving the field.
    await expect(page.locator("#ex-deal")).toBeFocused();
    await expect(page.locator("#ex-deal")).not.toHaveAttribute("aria-invalid", /./);
    await expect(page.locator("#ex-deal-error")).toBeHidden();
    await expect(page.locator("#ex-deal")).not.toHaveAttribute("aria-describedby", /ex-deal-error/);
    await expect(summary(page).getByRole("link")).toHaveCount(2);
    // Emptying it again adds no error while typing ...
    await page.keyboard.press("Backspace");
    await page.waitForTimeout(100);
    await expect(page.locator("#ex-deal")).not.toHaveAttribute("aria-invalid", /./);
    await expect(summary(page).getByRole("link")).toHaveCount(2);
    // ... only when the field is left.
    await page.locator("#ex-notes").focus();
    await expect(page.locator("#ex-deal")).toHaveAttribute("aria-invalid", "true");
    await expect(summary(page).getByRole("link")).toHaveCount(3);
    // Fix everything: the summary goes and the title loses its prefix.
    await fillValid(page);
    await page.locator("#ex-notes").focus();
    await expect(summary(page)).toBeHidden();
    expect(await page.title()).toBe("Offer");
  });

  test("numbers are parsed in the page locale, ambiguous text is flagged and nothing is rewritten", async ({
    page,
  }) => {
    await open(page);
    await fillValid(page);
    const price = page.locator("#ex-price");
    const rate = page.locator("#ex-rate");
    await expect(price).toHaveAttribute("inputmode", "numeric");
    await expect(rate).toHaveAttribute("inputmode", "decimal");
    await price.fill("450.000");
    await rate.fill("6,5");
    await submit(page).click();
    await expect(summary(page).getByRole("link")).toHaveText([
      "This could be read two ways. Enter it like 450,000.",
      "This could be read two ways. Enter it like 6.25.",
    ]);
    await expect(price).toHaveValue("450.000");
    await expect(rate).toHaveValue("6,5");
    await price.fill("four hundred");
    await price.blur();
    await expect(page.locator("#ex-price-error")).toHaveText("Error: Enter a number, like 450,000.");
    await expect(price).toHaveValue("four hundred");
    await price.fill("450,000");
    await rate.fill("6.5");
    await rate.blur();
    await expect(summary(page)).toBeHidden();
    await expect(price).toHaveValue("450,000");
  });

  test("a German page reads 450.000 as a whole number", async ({ page }) => {
    await open(page, { html: 'lang="de"' });
    await page.locator("#ex-deal").fill("Beispielstraße 1");
    await page.locator("#ex-terms").check();
    await page.locator("#ex-price").fill("450.000");
    await page.evaluate(() =>
      document.addEventListener("uniform:submit", (e) => e.detail.waitUntil(new Promise(() => {}))),
    );
    await submit(page).click();
    await expect(summary(page)).toBeHidden();
    await expect(page.locator("#ex-price")).not.toHaveAttribute("aria-invalid", /./);
  });

  test("a busy submit keeps focus, ignores repeats, then rotates the attempt key", async ({ page }) => {
    await open(page);
    const key = page.locator("[data-u-attempt-key]");
    const first = await key.inputValue();
    expect(first).toMatch(/^[\w-]{8,}$/);
    await page.evaluate(() => {
      window.__submits = [];
      document.addEventListener("uniform:submit", (event) => {
        window.__submits.push(event.detail.key);
        event.detail.waitUntil(new Promise((resolve) => (window.__finish = resolve)));
      });
    });
    await fillValid(page);
    const url = page.url();
    await submit(page).focus();
    await page.keyboard.press("Enter");
    await expect(submit(page)).toHaveAttribute("aria-busy", "true");
    await expect(submit(page)).toHaveAttribute("aria-disabled", "true");
    expect(await submit(page).evaluate((el) => el.disabled)).toBe(false);
    await expect(submit(page)).toBeFocused();
    await expect(page.locator("form [role='status']")).toHaveText("Sending your offer…");
    await page.keyboard.press("Enter");
    await submit(page).click({ force: true });
    await submit(page).dispatchEvent("click");
    expect(await page.evaluate(() => window.__submits)).toEqual([first]);
    await page.evaluate(() => window.__finish());
    await expect(submit(page)).not.toHaveAttribute("aria-busy", /./);
    await expect(submit(page)).not.toHaveAttribute("aria-disabled", /./);
    await expect(page.locator("form [role='status']")).toHaveText("");
    const second = await key.inputValue();
    expect(second).not.toBe(first);
    expect(page.url()).toBe(url);
    await submit(page).click();
    expect(await page.evaluate(() => window.__submits)).toEqual([first, second]);
  });

  test("a failed submit says so where the user acted and tells the application", async ({ page }) => {
    await open(page);
    await page.evaluate(() => {
      document.addEventListener("uniform:submit", (event) =>
        event.detail.waitUntil(Promise.reject(new Error("503"))),
      );
      document.addEventListener(
        "uniform:submit-error",
        (event) => (window.__failed = event.detail.error.message),
      );
    });
    await fillValid(page);
    const key = await page.locator("[data-u-attempt-key]").inputValue();
    await submit(page).click();
    await expect(page.locator("form [role='status']")).toHaveText("Something went wrong. Try again.");
    expect(await page.evaluate(() => window.__failed)).toBe("503");
    await expect(submit(page)).not.toHaveAttribute("aria-busy", /./);
    // The same attempt is retried with the same key.
    expect(await page.locator("[data-u-attempt-key]").inputValue()).toBe(key);
  });

  test("wait() is the deprecated name for waitUntil() and behaves the same", async ({ page }) => {
    await open(page);
    await page.evaluate(() => {
      window.__submits = 0;
      document.addEventListener("uniform:submit", (event) => {
        window.__submits++;
        event.detail.wait(new Promise((resolve) => (window.__finish = resolve)));
      });
    });
    await fillValid(page);
    await submit(page).click();
    await expect(submit(page)).toHaveAttribute("aria-busy", "true");
    await submit(page).click({ force: true });
    expect(await page.evaluate(() => window.__submits)).toBe(1);
    await page.evaluate(() => window.__finish());
    await expect(submit(page)).not.toHaveAttribute("aria-busy", /./);
  });

  test("every promise handed to waitUntil() is waited for; one rejection fails the submit", async ({
    page,
  }) => {
    await open(page);
    await page.evaluate(() => {
      document.addEventListener("uniform:submit", (event) => {
        event.detail.waitUntil(new Promise((resolve) => (window.__a = resolve)));
        event.detail.waitUntil(new Promise((resolve, reject) => (window.__b = { resolve, reject })));
      });
    });
    await fillValid(page);
    await submit(page).click();
    await page.evaluate(() => window.__a());
    await page.waitForTimeout(50);
    await expect(submit(page)).toHaveAttribute("aria-busy", "true");
    await page.evaluate(() => window.__b.reject(new Error("late")));
    await expect(page.locator("form [role='status']")).toHaveText("Something went wrong. Try again.");
    await expect(submit(page)).not.toHaveAttribute("aria-busy", /./);
  });

  test("Escape does not cancel a pending submit; the button stays busy until it settles", async ({
    page,
  }) => {
    await open(page);
    await page.evaluate(() =>
      document.addEventListener("uniform:submit", (event) =>
        event.detail.waitUntil(new Promise((resolve) => (window.__finish = resolve))),
      ),
    );
    await fillValid(page);
    await submit(page).click();
    await page.keyboard.press("Escape");
    await expect(submit(page)).toHaveAttribute("aria-busy", "true");
    await page.evaluate(() => window.__finish());
    await expect(submit(page)).not.toHaveAttribute("aria-busy", /./);
  });

  test("dispose while pending releases the button; a late result changes nothing and tells nobody", async ({
    page,
  }) => {
    for (const outcome of ["resolve", "reject"]) {
      await open(page);
      await page.evaluate(() => {
        window.__errors = 0;
        document.addEventListener("uniform:submit-error", () => window.__errors++);
        document.addEventListener("uniform:submit", (event) =>
          event.detail.waitUntil(new Promise((resolve, reject) => (window.__settle = { resolve, reject }))),
        );
      });
      await fillValid(page);
      const key = await page.locator("[data-u-attempt-key]").inputValue();
      await submit(page).click();
      await expect(submit(page)).toHaveAttribute("aria-busy", "true");
      await page.evaluate(() => window.__dispose());
      await expect(submit(page)).not.toHaveAttribute("aria-busy", /./);
      await expect(page.locator("form [role='status']")).toHaveText("");
      await page.evaluate(
        (how) => (how === "resolve" ? window.__settle.resolve() : window.__settle.reject(new Error("x"))),
        outcome,
      );
      await page.waitForTimeout(80);
      await expect(page.locator("form [role='status']")).toHaveText("");
      expect(await page.evaluate(() => window.__errors)).toBe(0);
      expect(await page.locator("[data-u-attempt-key]").inputValue()).toBe(key);
    }
  });

  test("a page the server rendered with errors focuses its summary, and the errors clear live", async ({
    page,
  }) => {
    const body = example("forms")
      .replace(
        "<form data-u-validate",
        '<div class="u-error-summary" data-u-error-summary aria-labelledby="server-title"><h2 class="u-error-summary__title" id="server-title">There is a problem</h2><ul class="u-error-summary__list"><li><a href="#ex-deal">Enter the property address.</a></li></ul></div><form data-u-validate',
      )
      .replace(
        'name="deal" type="text" required',
        'name="deal" type="text" required aria-invalid="true" aria-describedby="ex-deal-error"',
      )
      .replace('id="ex-deal-error" hidden', 'id="ex-deal-error"');
    // The summary sits inside the form in this kit; move it in, as a server template would render it.
    await openControls(page, {
      body: body.replace(
        /(<div class="u-error-summary"[\s\S]*?<\/div>)(<form data-u-validate[^>]*>)/,
        "$2$1",
      ),
    });
    await expect(summary(page)).toBeFocused();
    await page.locator("#ex-deal").fill("1 Example St");
    await expect(page.locator("#ex-deal")).not.toHaveAttribute("aria-invalid", /./);
    await expect(summary(page)).toBeHidden();
  });

  test("the words come from the string catalog", async ({ page }) => {
    await open(page, {
      options: { strings: { "validation.summary": "Fix these", "validation.title": "Problem – {title}" } },
    });
    await submit(page).click();
    await expect(summary(page).getByRole("heading")).toHaveText("Fix these");
    expect(await page.title()).toBe("Problem – Offer");
  });

  test("the error summary and invalid fields have no axe violations in both themes", async ({ page }) => {
    const { default: AxeBuilder } = await import("@axe-core/playwright");
    for (const theme of ["light", "dark"]) {
      await open(page, { html: `lang="en" data-u-theme="${theme}"` });
      await submit(page).click();
      await expect(summary(page)).toBeVisible();
      const { violations } = await new AxeBuilder({ page }).include("main").analyze();
      expect(violations.map((v) => v.id)).toEqual([]);
    }
  });

  test("a submit that leaves the page stays busy until it has left: no second request", async ({ page }) => {
    test.setTimeout(30_000);
    let posts = 0;
    await page.route("**/slow-post", async (route) => {
      posts++;
      await new Promise((resolve) => setTimeout(resolve, 8000));
      await route.fulfill({ contentType: "text/html", body: "<p>done</p>" }).catch(() => {});
    });
    await openControls(page, {
      body:
        '<form data-u-validate method="post" action="/slow-post"><input type="hidden" name="k" data-u-attempt-key />' +
        '<input id="n" name="n" required value="x" /><button type="submit">Send</button><p role="status"></p></form>',
    });
    const send = page.getByRole("button", { name: "Send" });
    const box = await send.boundingBox();
    // Clicked from the page, so the test does not wait for the navigation the click starts; the page cannot
    // be queried while that navigation is pending, so the busy state is read in the same step.
    expect(
      await send.evaluate((button) => {
        button.click();
        return [button.getAttribute("aria-busy"), button.getAttribute("aria-disabled")];
      }),
    ).toEqual(["true", "true"]);
    // Well past any fixed release time, a real second press on the still-displayed page sends nothing.
    await page.waitForTimeout(5500);
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await page.waitForTimeout(500);
    expect(posts).toBe(1);
  });

  test("debug mode reports number fields when format.js is missing", async ({ page }) => {
    await openKitPage(page, {
      query: "?u-debug",
      scripts: ["strings.js", "interactions.js"],
      body: '<form data-u-validate><input data-u-number="whole" inputmode="numeric" /></form>',
    });
    await page.waitForFunction(() => globalThis.UniformDebug);
    const found = await page.evaluate(() => UniformDebug.scan());
    expect(JSON.stringify(found)).toContain("data-u-number fields need format.js");
  });
});

// The multi-step form is held to the same assertions as the one-page form, through the same part: the stepper
// validates the shown step by calling it, so a failed step looks and behaves exactly like a failed page.
eachBundle(["validation", "stepper"], () => {
  const body = `<main><form id="intake" data-u-stepper action="/intake-post" method="post">
    <p data-u-step-count></p>
    <div data-u-step><h2 tabindex="-1">One</h2>
      <div class="u-field"><label for="s-name">Name</label><input id="s-name" name="name" required aria-describedby="s-name-error" />
      <span class="u-field__error" id="s-name-error" hidden>Enter your name.</span></div>
      <div class="u-field"><label for="s-note">Note</label><input id="s-note" name="note" /></div></div>
    <div data-u-step><h2 tabindex="-1">Two</h2>
      <div class="u-field"><label for="s-mail">Email</label><input id="s-mail" name="mail" type="email" required />
      </div></div>
    <div class="u-form-footer"><button type="button" data-u-back data-u-needs-js disabled>Back</button>
    <button type="submit" id="s-next" data-u-next data-u-final-label="Send" data-u-busy="Sending now">Send</button></div>
    <p role="status"></p>
    <ol data-u-step-list><li>One</li><li>Two</li></ol>
  </form></main>`;
  const open = async (page) => {
    await openControls(page, { body });
    await page.evaluate(() => (document.title = "Intake"));
  };
  const summary = (page) => page.locator(".u-error-summary");
  const next = (page) => page.locator("#s-next");

  test("a failed step shows and focuses the summary, prefixes the title and marks only that step", async ({
    page,
  }) => {
    await open(page);
    await next(page).click();
    await expect(summary(page)).toBeVisible();
    await expect(summary(page)).toBeFocused();
    expect(await page.title()).toBe("Error: Intake");
    await expect(summary(page).getByRole("heading")).toHaveText("There is a problem");
    await expect(summary(page).getByRole("link")).toHaveText(["Enter your name."]);
    await expect(page.locator("#s-name")).toHaveAttribute("aria-invalid", "true");
    await expect(page.locator("#s-name")).toHaveAttribute("aria-describedby", /\bs-name-error\b/);
    await expect(page.locator("#s-name-error")).toHaveText("Error: Enter your name.");
    // A field that was not checked, or is valid, carries no aria-invalid and does not point at a hidden error.
    await expect(page.locator("#s-note")).not.toHaveAttribute("aria-invalid", /./);
    await expect(page.locator("#s-mail")).not.toHaveAttribute("aria-invalid", /./);
    await expect(page.locator("#s-name-error")).toBeVisible();
    for (const el of await page.locator(".u-error-summary, .u-field__error").all())
      expect(await el.getAttribute("aria-live")).toBeNull();
    // The summary link moves focus to the field; typing clears the error live.
    await summary(page).getByRole("link").click();
    await expect(page.locator("#s-name")).toBeFocused();
    await page.keyboard.type("A");
    await expect(page.locator("#s-name")).not.toHaveAttribute("aria-invalid", /./);
    await expect(page.locator("#s-name")).not.toHaveAttribute("aria-describedby", /./);
    await expect(summary(page)).toBeHidden();
    expect(await page.title()).toBe("Intake");
  });

  test("a valid step advances, clears the summary, and Back and the progress list keep working", async ({
    page,
  }) => {
    await open(page);
    await next(page).click();
    await expect(summary(page)).toBeVisible();
    await page.locator("#s-name").fill("Ada");
    await next(page).click();
    await expect(summary(page)).toBeHidden();
    expect(await page.title()).toBe("Intake");
    await expect(page.locator("#s-mail")).toBeVisible();
    await expect(page.locator("#s-name")).toBeHidden();
    await expect(page.locator("[data-u-step-count]")).toHaveText("Step 2 of 2");
    await expect(page.locator("[data-u-step-list] li").nth(1)).toHaveAttribute("aria-current", "step");
    await expect(page.locator("[data-u-step-list] li").first()).toHaveAttribute("data-u-complete", "true");
    await expect(page.locator("#s-mail")).not.toHaveAttribute("aria-invalid", /./);
    // An error on step two goes when Back is pressed, and the earlier value is kept.
    await next(page).click();
    await expect(summary(page)).toBeVisible();
    expect(await page.title()).toBe("Error: Intake");
    await page.locator("[data-u-back]").click();
    await expect(summary(page)).toBeHidden();
    expect(await page.title()).toBe("Intake");
    await expect(page.locator("#s-name")).toHaveValue("Ada");
    await expect(page.locator("[data-u-step-count]")).toHaveText("Step 1 of 2");
  });

  test("the last step fires uniform:submit with waitUntil(), busy like a one-page form, and rotates nothing else", async ({
    page,
  }) => {
    await open(page);
    await page.evaluate(() => {
      window.__events = [];
      document.addEventListener("uniform:submit", (event) => {
        window.__events.push(Object.keys(event.detail).sort().join());
        event.detail.waitUntil(new Promise((resolve) => (window.__finish = resolve)));
      });
    });
    await page.locator("#s-name").fill("Ada");
    await next(page).click();
    expect(await page.evaluate(() => window.__events.length)).toBe(0); // advancing is not a submit
    await page.locator("#s-mail").fill("ada@example.com");
    await next(page).click();
    expect(await page.evaluate(() => window.__events)).toEqual(["key,wait,waitUntil"]);
    await expect(next(page)).toHaveAttribute("aria-busy", "true");
    await expect(next(page)).toHaveAttribute("aria-disabled", "true");
    await expect(page.locator("[role=status]")).toHaveText("Sending now");
    await next(page).click({ force: true });
    expect(await page.evaluate(() => window.__events.length)).toBe(1);
    await page.evaluate(() => window.__finish());
    await expect(next(page)).not.toHaveAttribute("aria-busy", /./);
    await expect(page.locator("[role=status]")).toHaveText("");
  });

  test("a rejected waitUntil dispatches uniform:submit-error and shows the failed string", async ({
    page,
  }) => {
    await open(page);
    await page.evaluate(() => {
      window.__errors = [];
      document.addEventListener("uniform:submit-error", (e) => window.__errors.push(String(e.detail.error)));
      document.addEventListener("uniform:submit", (e) =>
        e.detail.waitUntil(Promise.reject(new Error("offline"))),
      );
    });
    await page.locator("#s-name").fill("Ada");
    await next(page).click();
    await page.locator("#s-mail").fill("ada@example.com");
    await next(page).click();
    await expect(page.locator("[role=status]")).toHaveText("Something went wrong. Try again.");
    expect(await page.evaluate(() => window.__errors)).toEqual(["Error: offline"]);
  });

  test("without waitUntil() the browser submits with POST and no data lands in the URL", async ({ page }) => {
    const requests = [];
    await page.route("**/intake-post*", async (route) => {
      requests.push({ method: route.request().method(), url: route.request().url() });
      await route.fulfill({ contentType: "text/html", body: "<p>done</p>" });
    });
    await open(page);
    await page.locator("#s-name").fill("Ada");
    await next(page).click();
    await page.locator("#s-mail").fill("ada@example.com");
    await next(page).click();
    await expect.poll(() => requests.length).toBe(1);
    expect(requests[0].method).toBe("POST");
    expect(requests[0].url).not.toMatch(/[?]|Ada|example\.com/);
  });

  test("dispose restores the form: no summary, no title prefix, no aria-invalid", async ({ page }) => {
    await open(page);
    await next(page).click();
    await expect(summary(page)).toBeVisible();
    await page.evaluate(() => window.__dispose());
    await expect(summary(page)).toHaveCount(0);
    expect(await page.title()).toBe("Intake");
    await expect(page.locator("#s-name")).not.toHaveAttribute("aria-invalid", /./);
  });
});

// The form writes its busy and failure messages to its own status (the footer's), never to a status a field or
// file row owns, even when that one comes first in the form.
test("submit messages go to the form's own status, not a file row's", async ({ page }) => {
  await openKitPage(page, {
    body: `<form data-u-validate>
      <div class="u-field"><label for="doc">Proof of funds</label><input id="doc" type="file" />
        <p class="u-file-row" role="status" id="doc-row">statement.pdf uploaded</p></div>
      <div class="u-form-footer"><p class="u-hint" role="status" id="form-status"></p>
        <button class="u-button" type="submit">Send documents</button></div>
    </form>`,
  });
  await page.evaluate(() => {
    UniformInteractions.mount(document);
    document.addEventListener("uniform:submit", (event) => event.detail.waitUntil(new Promise(() => {})));
  });
  await page.getByRole("button", { name: "Send documents" }).click();
  await expect(page.locator("#form-status")).not.toHaveText("");
  await expect(page.locator("#doc-row")).toHaveText("statement.pdf uploaded");
});
