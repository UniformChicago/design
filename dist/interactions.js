// Optional, dependency-free enhancements. No networking or automatic mounting on import.
(function (root) {
  // guard:begin (kept equal in every behavior file; see docs/debugging.md)
  const guard = (name, fn, undo) =>
    function (...args) {
      const fail = (error) => {
        const list = (globalThis.UniformErrors ??= []);
        if (!list.some((e) => e.component == name && e.error?.name == error?.name)) {
          console.error(`Uniform: ${name} failed`, error);
          list.push({ component: name, error });
        }
        try {
          undo?.(...args);
        } catch {}
      };
      try {
        const result = fn.apply(this, args);
        return result?.then ? result.catch(fail) : result;
      } catch (error) {
        fail(error);
      }
    };
  const script = globalThis.document?.currentScript?.src;
  if (
    script &&
    (/[?&]u-debug(=|&|$)/.test(location.search) || globalThis.document.documentElement.dataset.uDebug != null)
  )
    import(new URL("debug.js", script));
  // guard:end
  // Every user-visible string this file writes. Add a language with UniformStrings.add(locale, { key: text })
  // or override a key for one mount with mount(scope, { strings }); markup attributes still win for the
  // stepper's final and busy labels.
  const EN = {};
  // The catalog when strings.js is loaded; otherwise the built-in English with the same placeholders and plurals.
  const translate = (element, options = {}) => {
    if (root.UniformStrings) return root.UniformStrings.translator(element, { ...options, defaults: EN });
    let lang = options.locale || element?.closest?.("[lang]")?.lang || "en";
    try {
      lang = Intl.getCanonicalLocales(lang)[0];
    } catch {
      lang = "en";
    }
    const t = (key, values = {}) => {
      let text = options.strings?.[key] ?? EN[key];
      if (typeof text === "object")
        text = text[new Intl.PluralRules(lang).select(values.count)] ?? text.other;
      return text.replace(/\{(\w+)\}/g, (_, name) =>
        typeof values[name] === "number" ? values[name].toLocaleString(lang) : (values[name] ?? ""),
      );
    };
    t.locale = lang;
    return t;
  };
  // Each behavior below adds its strings, registers a setup for its selector and may add to the public API.
  const parts = [];
  const register = (name, selector, setup, undo) => parts.push([name, selector, setup, undo]);
  const strings = (entries) => Object.assign(EN, entries);
  const api = {};
  {
    const progressAnimations = new WeakMap();
    function setProgress(meter, value) {
      if (meter?.tagName !== "PROGRESS") throw new TypeError("Expected a native progress element");
      const number = Number(value);
      if (!Number.isFinite(number)) throw new TypeError("Progress value must be finite");
      const target = Math.min(meter.max, Math.max(0, number));
      const previous = progressAnimations.get(meter);
      if (previous) root.cancelAnimationFrame(previous.frame);
      progressAnimations.delete(meter);
      meter.setAttribute("aria-valuenow", String(target));
      const motion = root.matchMedia?.("(prefers-reduced-motion: reduce)");
      const from = meter.value;
      if (motion?.matches || !root.requestAnimationFrame || from === target) {
        meter.value = target;
        return target;
      }
      const start = root.performance.now();
      const state = { frame: 0 };
      const tick = (now) => {
        const fraction = motion?.matches ? 1 : Math.min(1, Math.max(0, (now - start) / 360));
        const eased = 1 - (1 - fraction) ** 3;
        meter.value = from + (target - from) * eased;
        if (fraction < 1) state.frame = root.requestAnimationFrame(tick);
        else progressAnimations.delete(meter);
      };
      progressAnimations.set(meter, state);
      state.frame = root.requestAnimationFrame(tick);
      return target;
    }
    api.setProgress = setProgress;
    register("progress", '.u-progress[role="progressbar"]', (bar, { cleanups }) => {
      const update = () => {
        const min = Number(bar.getAttribute("aria-valuemin")) || 0;
        const max = Number(bar.getAttribute("aria-valuemax") || 100);
        const value = Number(bar.getAttribute("aria-valuenow"));
        const share =
          max > min && Number.isFinite(value) ? Math.min(1, Math.max(0, (value - min) / (max - min))) : 0;
        bar.style.setProperty("--u-progress", String(share));
      };
      update();
      if (root.MutationObserver) {
        const observer = new root.MutationObserver(guard("progress", update));
        observer.observe(bar, {
          attributes: true,
          attributeFilter: ["aria-valuenow", "aria-valuemin", "aria-valuemax"],
        });
        cleanups.push(() => observer.disconnect());
      }
    });
  }
  {
    register("slider", 'input.u-slider[type="range"]', (slider, { listen }) => {
      const update = () => {
        const min = Number(slider.min) || 0;
        const max = slider.max === "" ? 100 : Number(slider.max);
        const progress =
          max > min ? Math.max(0, Math.min(100, ((Number(slider.value) - min) / (max - min)) * 100)) : 0;
        slider.style.setProperty("--u-slider-progress", `${progress}%`);
      };
      update();
      listen(slider, "input", update);
      listen(slider, "change", update);
    });
  }
  {
    register("viewer", "dialog.u-viewer", (dialog, { listen, cleanups }) => {
      const panel = dialog.querySelector(".u-viewer__content");
      if (!panel || !root.MutationObserver) return;
      let armed = false;
      let timer;
      const place = () => {
        if (!dialog.open || !root.matchMedia("(max-width: 43.75em)").matches) return;
        dialog.scrollTop = panel.offsetTop;
        armed = true;
      };
      const settle = () => {
        if (!armed || !dialog.open || dialog.scrollTop > 1) return;
        armed = false;
        if (root.matchMedia("(prefers-reduced-motion: reduce)").matches) return dialog.close();
        const finish = () => {
          clearTimeout(fallback);
          dialog.removeEventListener("animationend", finish);
          dialog.close();
          delete dialog.dataset.uState;
        };
        dialog.addEventListener("animationend", finish);
        const fallback = setTimeout(finish, 400);
        dialog.dataset.uState = "dismissing";
      };
      const observer = new root.MutationObserver(guard("viewer", place));
      observer.observe(dialog, { attributes: true, attributeFilter: ["open"] });
      listen(dialog, "scroll", () => {
        clearTimeout(timer);
        if (armed) timer = setTimeout(guard("viewer", settle), 120);
      });
      listen(dialog, "close", () => {
        armed = false;
        clearTimeout(timer);
      });
      cleanups.push(() => {
        observer.disconnect();
        clearTimeout(timer);
      });
    });
  }
  {
    register("dialog", "[data-u-dialog-open]", (trigger, { scope, listen, cleanups }) => {
      const dialog = scope.querySelector(`#${CSS.escape(trigger.dataset.uDialogOpen)}`);
      if (!dialog || typeof dialog.showModal !== "function") return;
      listen(trigger, "click", () => {
        dialog.returnValue = "";
        dialog.showModal();
      });
      listen(dialog, "close", () => {
        trigger.focus();
        trigger.dispatchEvent(
          new CustomEvent("uniform:dialog-close", { bubbles: true, detail: { value: dialog.returnValue } }),
        );
      });
      cleanups.push(() => {
        trigger.hidden = true;
        if (dialog.open) dialog.close();
      });
      trigger.hidden = false;
    });
    register("dialog", "[data-u-dialog-close]", (close, { listen }) =>
      listen(close, "click", () => close.closest("dialog")?.close(close.dataset.uDialogClose || "cancelled")),
    );
  }
  {
    strings({
      "file.none": "No file selected.",
      "file.invalid": "Choose a PDF no larger than 5 MiB.",
      "file.selected": "{name} · {size} KiB · Selected locally, not uploaded",
      "file.rejected": "Choose a PDF no larger than 5 MiB. File contents have not been validated.",
    });
    register("file", "[data-u-file]", (field, { scope, options, listen }) => {
      const ids = (field.getAttribute("aria-describedby") || "").split(/\s+/);
      const output = ids
        .map((id) => scope.querySelector(`#${CSS.escape(id)}`))
        .find((el) => el?.getAttribute("role") === "status");
      if (!output) return;
      const t = translate(field, options);
      listen(field, "change", () => {
        const file = field.files?.[0];
        const valid =
          !file ||
          (/\.pdf$/i.test(file.name) &&
            (!file.type || file.type === "application/pdf") &&
            file.size <= 5 * 1024 * 1024);
        field.setAttribute("aria-invalid", String(!valid));
        field.setCustomValidity(valid ? "" : t("file.invalid"));
        output.textContent = !file
          ? t("file.none")
          : valid
            ? t("file.selected", {
                name: file.name,
                size: new Intl.NumberFormat(t.locale, {
                  minimumFractionDigits: 1,
                  maximumFractionDigits: 1,
                }).format(file.size / 1024),
              })
            : t("file.rejected");
      });
    });
  }
  {
    strings({
      "stepper.counter": "Step {current} of {total}",
      "stepper.continue": "Continue",
      "stepper.finish": "Finish",
      "stepper.busy": "Working…",
      "stepper.error": "Something went wrong. Try again.",
    });
    register(
      "stepper",
      "[data-u-stepper]",
      (form, { options, listen }) => {
        const steps = [...form.querySelectorAll("[data-u-step]")];
        const next = form.querySelector("[data-u-next]"),
          back = form.querySelector("[data-u-back]");
        const counter = form.querySelector("[data-u-step-count]");
        const markers = [...form.querySelectorAll("[data-u-step-list] li")];
        if (!steps.length || !next || !back || !counter) return;
        const status = form.querySelector("[role=status]");
        const t = translate(form, options);
        let index = 0,
          working;
        const busy = (on) => {
          working = on;
          next.setAttribute("aria-busy", on);
          next.setAttribute("aria-disabled", on);
          if (status) status.textContent = on ? next.dataset.uBusy || t("stepper.busy") : "";
        };
        const failed = (error) => {
          busy(false);
          if (status) status.textContent = t("stepper.error");
          form.dispatchEvent(new CustomEvent("uniform:complete-error", { bubbles: true, detail: { error } }));
        };
        const show = (focus = true) => {
          steps.forEach((step, i) => {
            step.hidden = i !== index;
          });
          markers.forEach((marker, i) => {
            marker.dataset.uComplete = i < index;
            if (i === index) marker.setAttribute("aria-current", "step");
            else marker.removeAttribute("aria-current");
          });
          back.disabled = !index;
          next.textContent =
            index === steps.length - 1 ? next.dataset.uFinalLabel || t("stepper.finish") : t("stepper.continue");
          counter.textContent = t("stepper.counter", { current: index + 1, total: steps.length });
          if (status && !working) status.textContent = "";
          form.dispatchEvent(
            new CustomEvent("uniform:step-change", { bubbles: true, detail: { index, total: steps.length } }),
          );
          if (focus) steps[index].querySelector("[tabindex='-1']")?.focus();
        };
        listen(back, "click", () => {
          index = Math.max(0, index - 1);
          show();
        });
        listen(form, "submit", (event) => {
          event.preventDefault();
          if (working) return;
          let invalid;
          for (const field of steps[index].querySelectorAll("input, select, textarea")) {
            const valid = field.checkValidity();
            field.setAttribute("aria-invalid", !valid);
            const error = field.id && form.querySelector(`#${CSS.escape(field.id)}-error`);
            if (error) error.hidden = valid;
            invalid ||= valid ? 0 : field;
          }
          if (invalid) return invalid.focus();
          if (index < steps.length - 1) {
            index++;
            return show();
          }
          let wait;
          form.dispatchEvent(
            new CustomEvent("uniform:complete", { bubbles: true, detail: { wait: (p) => (wait = p) } }),
          );
          if (wait) {
            busy(true);
            Promise.resolve(wait).then(() => busy(false), failed);
          }
        });
        for (const el of form.querySelectorAll("[data-u-needs-js]")) el.disabled = false;
        show(false);
        form.noValidate = true;
        form.dataset.uReady = "";
      },
      (form) => {
        for (const step of form.querySelectorAll("[data-u-step]")) step.hidden = false;
        form.noValidate = false;
        delete form.dataset.uReady;
      },
    );
  }
  {
    strings({
      "collection.count": { one: "{count} record", other: "{count} records" },
      "collection.sortedAscending": {
        one: "{count} record, sorted ascending",
        other: "{count} records, sorted ascending",
      },
      "collection.sortedDescending": {
        one: "{count} record, sorted descending",
        other: "{count} records, sorted descending",
      },
    });
    register("collection", "[data-u-collection]", (collection, { options, listen }) => {
      const search = collection.querySelector("[data-u-search]");
      const filter = collection.querySelector("[data-u-filter]");
      const clear = collection.querySelector("[data-u-clear]");
      const count = collection.querySelector("[data-u-count]");
      const empty = collection.querySelector("[data-u-empty]");
      const results = collection.querySelector("[data-u-results]");
      const rows = [...collection.querySelectorAll("[data-u-row]")];
      const sort = collection.querySelector("[data-u-sort]");
      if (!search || !filter || !clear || !count || !empty || !results) return;
      const t = translate(collection, options);
      const update = () => {
        const query = search.value.trim().toLocaleLowerCase(t.locale);
        let matches = 0;
        for (const row of rows) {
          const title = row.querySelector("th")?.textContent || "";
          row.hidden = !(
            title.toLocaleLowerCase(t.locale).includes(query) &&
            (filter.value === "all" || row.dataset.uState === filter.value)
          );
          if (!row.hidden) matches++;
        }
        count.textContent = t("collection.count", { count: matches });
        empty.hidden = matches !== 0;
        results.hidden = matches === 0;
      };
      listen(search, "input", update);
      listen(filter, "change", update);
      listen(clear, "click", () => {
        search.value = "";
        filter.value = "all";
        update();
        search.focus();
      });
      if (sort)
        listen(sort, "click", () => {
          const header = sort.closest("th");
          const ascending = header.getAttribute("aria-sort") !== "ascending";
          header.setAttribute("aria-sort", ascending ? "ascending" : "descending");
          [...rows]
            .sort(
              (a, b) =>
                (a.querySelector("th")?.textContent || "").localeCompare(
                  b.querySelector("th")?.textContent || "",
                  t.locale,
                ) * (ascending ? 1 : -1),
            )
            .forEach((row) => row.parentElement.append(row));
          count.textContent = t(ascending ? "collection.sortedAscending" : "collection.sortedDescending", {
            count: rows.filter((row) => !row.hidden).length,
          });
        });
      update();
    });
  }
  {
    register("table", "table[data-u-sortable]", (table, { options, listen, cleanups }) => {
      const body = table.tBodies[0];
      const heads = [...table.querySelectorAll("th[data-u-sort]")];
      if (!body || !heads.length) return;
      const collator = new Intl.Collator(translate(table, options).locale, {
        numeric: true,
        sensitivity: "base",
      });
      const order = (head, ascending) => {
        for (const other of heads) other.removeAttribute("aria-sort");
        head.setAttribute("aria-sort", ascending ? "ascending" : "descending");
        const rows = [...body.rows];
        const items = rows
          .filter((row) => !row.matches(".u-table__status"))
          .map((row) => {
            const cell = row.cells[head.cellIndex];
            const empty = cell.matches('[data-u-state]:not([data-u-state="zero"])');
            return [row, empty ? null : (cell.dataset.uValue ?? cell.textContent.trim())];
          });
        const numeric = items.every(([, key]) => key === null || (key !== "" && Number.isFinite(Number(key))));
        items.sort(([, a], [, b]) =>
          a === null || b === null
            ? (a === null) - (b === null)
            : (ascending ? 1 : -1) * (numeric ? a - b : collator.compare(a, b)),
        );
        body.append(...items.map(([row]) => row), ...rows.filter((row) => row.matches(".u-table__status")));
      };
      for (const head of heads) {
        const button = table.ownerDocument.createElement("button");
        button.type = "button";
        button.className = "u-sort";
        button.append(...head.childNodes);
        head.append(button);
        cleanups.push(() => {
          head.append(...button.childNodes);
          button.remove();
        });
        listen(button, "click", () => order(head, head.getAttribute("aria-sort") !== "ascending"));
      }
      const sorted = heads.find((head) => /^(ascending|descending)$/.test(head.getAttribute("aria-sort")));
      if (sorted) order(sorted, sorted.getAttribute("aria-sort") === "ascending");
      table.dataset.uReady = "";
      cleanups.push(() => delete table.dataset.uReady);
    });
  }
  root.UniformStrings?.define(EN);
  const mounted = new WeakMap();
  function mount(scope = document, options = {}) {
    if (mounted.has(scope)) return mounted.get(scope);
    const cleanups = [];
    const listen = (target, event, fn) => {
      const handler = guard("interactions", fn);
      target.addEventListener(event, handler);
      cleanups.push(() => target.removeEventListener(event, handler));
    };
    const context = { scope, options, listen, cleanups };
    // Sets up each match on its own: one that throws is reported, its listeners are removed and `undo`
    // restores its script-free state, and the rest still mount.
    for (const [name, selector, setup, undo] of parts)
      scope.querySelectorAll(selector).forEach((element) => {
        const mark = cleanups.length;
        guard(name, setup, () => {
          cleanups.splice(mark).forEach((fn) => fn());
          undo?.(element);
        })(element, context);
      });
    const dispose = () => {
      cleanups.forEach((fn) => fn());
      mounted.delete(scope);
    };
    mounted.set(scope, dispose);
    return dispose;
  }
  root.UniformInteractions = Object.freeze({ mount, ...api });
})(globalThis);
