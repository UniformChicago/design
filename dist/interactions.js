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
  // Scopes mounted and not yet disposed, each with its mount context.
  const mounted = new Map();
  // Sets up each match of one part on its own: one that throws is reported, its listeners are removed and
  // `undo` restores its script-free state, and the rest still mount.
  const attach = ([name, selector, setup, undo], context) =>
    context.scope.querySelectorAll(selector).forEach((element) => {
      const mark = context.cleanups.length;
      guard(name, setup, () => {
        context.cleanups.splice(mark).forEach((fn) => fn());
        undo?.(element);
      })(element, context);
    });
  // Each behavior adds its strings, registers a setup for its selector and may add to the public API. A part
  // registered after a scope was mounted (its own file, loaded late) sets up in that scope at once.
  const parts = [];
  const register = (...part) => {
    parts.push(part);
    for (const [context] of mounted.values()) attach(part, context);
  };
  const strings = (entries) => {
    Object.assign(EN, entries);
    root.UniformStrings?.define(entries);
  };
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
    strings({
      "combobox.loading": "Searching\u2026",
      "combobox.empty": "No matches for \u201c{query}\u201d.",
      "combobox.error": "Suggestions are unavailable. You can still search.",
      "combobox.offline": "You are offline. Suggestions return when you reconnect.",
      "combobox.count": { one: "{count} suggestion", other: "{count} suggestions" },
    });
    let comboboxes = 0;
    register("combobox", "[data-u-combobox]", (box, { options, listen, cleanups }) => {
      const input = box.querySelector("input:not([type='hidden'])");
      if (!input) return;
      const t = translate(box, options);
      const doc = box.ownerDocument;
      const make = (tag, className) => {
        const el = doc.createElement(tag);
        el.className = className;
        return el;
      };
      const datalist = input.list;
      const value = box.querySelector("input[type='hidden'][data-u-combobox-value]");
      const saved = [
        "id",
        "role",
        "aria-autocomplete",
        "aria-expanded",
        "aria-controls",
        "list",
        "autocomplete",
      ].map((name) => [name, input.getAttribute(name)]);
      if (!input.id) input.id = `u-combobox-${++comboboxes}`;
      const popup = make("div", "u-combobox__popup");
      const listbox = make("ul", "u-combobox__listbox");
      const message = make("p", "u-combobox__message");
      const status = make("span", "u-sr");
      popup.hidden = true;
      listbox.id = `${input.id}-listbox`;
      listbox.setAttribute("role", "listbox");
      const label = input.labels?.[0];
      if (label) listbox.setAttribute("aria-label", label.textContent.trim());
      status.setAttribute("role", "status");
      popup.append(listbox, message);
      const field = input.closest(".u-search") || input;
      field.after(popup);
      box.append(status);

      let items = [],
        active = -1,
        open = false,
        seq = 0,
        controller,
        pause,
        slow;
      const stop = () => {
        seq++;
        controller?.abort();
        clearTimeout(pause);
        clearTimeout(slow);
      };
      cleanups.push(() => {
        stop();
        popup.remove();
        status.remove();
        input.removeAttribute("aria-activedescendant");
        for (const [name, old] of saved)
          old === null ? input.removeAttribute(name) : input.setAttribute(name, old);
        delete box.dataset.uState;
        delete box.dataset.uReady;
      });
      input.setAttribute("role", "combobox");
      input.setAttribute("aria-autocomplete", "list");
      input.setAttribute("aria-expanded", "false");
      input.setAttribute("aria-controls", listbox.id);
      input.setAttribute("autocomplete", "off");
      input.removeAttribute("list");

      const state = (name) => (name ? (box.dataset.uState = name) : delete box.dataset.uState);
      const activate = (index) => {
        listbox.children[active]?.setAttribute("aria-selected", "false");
        active = index;
        const option = listbox.children[index];
        if (!option) return input.removeAttribute("aria-activedescendant");
        option.setAttribute("aria-selected", "true");
        input.setAttribute("aria-activedescendant", option.id);
        option.scrollIntoView?.({ block: "nearest" });
      };
      const place = () => {
        const css = popup.style;
        css.maxBlockSize = css.insetBlockEnd = css.marginBlockStart = "";
        const view = root.visualViewport;
        const top = view ? view.offsetTop : 0;
        const bottom = top + (view ? view.height : root.innerHeight);
        const at = field.getBoundingClientRect();
        const below = bottom - at.bottom - 8;
        const above = at.top - top - 8;
        if (popup.scrollHeight > below && above > below) {
          css.insetBlockEnd = `${box.getBoundingClientRect().bottom - at.top + 4}px`;
          css.marginBlockStart = "0";
          css.maxBlockSize = `${above}px`;
        } else {
          css.maxBlockSize = `${Math.max(below, 120)}px`;
          if (below < 120) popup.scrollIntoView?.({ block: "nearest" });
        }
      };
      const show = (on) => {
        open = on && doc.activeElement === input;
        popup.hidden = !open;
        input.setAttribute("aria-expanded", String(open));
        if (!open) activate(-1);
        else place();
      };
      const settle = (list, name, text, spoken = text) => {
        items = list;
        active = -1;
        input.removeAttribute("aria-activedescendant");
        listbox.replaceChildren(
          ...list.map((item, index) => {
            const option = make("li", "u-combobox__option");
            option.id = `${listbox.id}-${index}`;
            option.setAttribute("role", "option");
            option.setAttribute("aria-selected", "false");
            const text = make("span", "u-combobox__text");
            text.textContent = item.label;
            option.append(text);
            if (item.detail) {
              const detail = make("span", "u-combobox__detail");
              detail.textContent = item.detail;
              option.append(detail);
            }
            return option;
          }),
        );
        state(name);
        message.textContent = text;
        status.textContent = spoken;
        show(Boolean(list.length || text));
      };
      const normalize = (list) =>
        list
          .map((item) =>
            typeof item === "string"
              ? { value: item, label: item, detail: "" }
              : item && item.value != null
                ? {
                    value: String(item.value),
                    label: String(item.label ?? item.value),
                    detail: item.detail || "",
                  }
                : null,
          )
          .filter(Boolean);
      const fold = (text) => text.toLocaleLowerCase(t.locale).normalize("NFD").replace(/\p{M}/gu, "");
      const fromList = (query) => {
        const needle = fold(query);
        return [...(datalist?.options || [])]
          .map((option) => ({
            value: option.value,
            label: option.value,
            detail: option.label !== option.value ? option.label : "",
          }))
          .filter((item) => fold(`${item.label} ${item.detail}`).includes(needle))
          .slice(0, 10);
      };
      const run = (query) => {
        stop();
        const mine = seq;
        controller = new AbortController();
        let reply;
        box.dispatchEvent(
          new CustomEvent("uniform:combobox-search", {
            bubbles: true,
            detail: { query, signal: controller.signal, respond: (result) => (reply = result) },
          }),
        );
        slow = setTimeout(
          guard("combobox", () => mine === seq && settle([], "loading", t("combobox.loading"), "")),
          400,
        );
        const failed = () => {
          const text = t(root.navigator?.onLine === false ? "combobox.offline" : "combobox.error");
          settle([], "error", text);
        };
        Promise.resolve(reply === undefined ? fromList(query) : reply).then(
          (list) => {
            if (mine !== seq) return;
            clearTimeout(slow);
            if (!Array.isArray(list)) return failed();
            const found = normalize(list);
            if (found.length) settle(found, "", "", t("combobox.count", { count: found.length }));
            else settle([], "empty", t("combobox.empty", { query }));
          },
          (error) => {
            if (mine !== seq || error?.name === "AbortError") return;
            clearTimeout(slow);
            failed();
          },
        );
      };
      const choose = (index) => {
        const item = items[index];
        if (!item) return;
        input.value = item.label;
        if (value) value.value = item.value;
        show(false);
        input.dispatchEvent(new Event("change", { bubbles: true }));
        box.dispatchEvent(
          new CustomEvent("uniform:combobox-select", {
            bubbles: true,
            detail: { value: item.value, label: item.label },
          }),
        );
      };

      listen(input, "input", () => {
        if (value) value.value = "";
        const query = input.value.trim();
        stop();
        if (!query) return settle([], "", "", "");
        pause = setTimeout(
          guard("combobox", () => run(query)),
          250,
        );
      });
      listen(input, "keydown", (event) => {
        if (event.isComposing) return;
        const count = items.length;
        if (event.key === "ArrowDown" || event.key === "ArrowUp") {
          if (!count) return;
          event.preventDefault();
          const down = event.key === "ArrowDown";
          if (!open) {
            show(true);
            if (!event.altKey) activate(down ? 0 : count - 1);
          } else if (event.altKey && !down) show(false);
          else activate(active < 0 ? (down ? 0 : count - 1) : (active + (down ? 1 : -1) + count) % count);
        } else if (event.key === "Enter") {
          if (open && active >= 0) {
            event.preventDefault();
            choose(active);
          }
        } else if (event.key === "Escape") {
          if (open) {
            event.preventDefault();
            show(false);
          } else if (input.value) {
            event.preventDefault();
            input.value = "";
            input.dispatchEvent(new Event("input", { bubbles: true }));
          }
        } else if (event.key === "Tab") show(false);
        else if (["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) activate(-1);
      });
      listen(input, "blur", () => show(false));
      listen(listbox, "mousedown", (event) => event.preventDefault());
      listen(listbox, "click", (event) => {
        const option = event.target.closest?.("[role='option']");
        if (option) choose([...listbox.children].indexOf(option));
      });
      box.dataset.uReady = "";
    });
  }
  {
    register(
      "date",
      "[data-u-date-range]",
      (range, { listen, cleanups }) => {
        const [start, end] = range.querySelectorAll('input[type="date"]');
        if (!start || !end) return;
        const authored = { min: end.getAttribute("min"), max: start.getAttribute("max") };
        const set = (input, name, value) =>
          value ? input.setAttribute(name, value) : input.removeAttribute(name);
        const later = (a, b) => (!a ? b : !b ? a : a > b ? a : b);
        const earlier = (a, b) => (!a ? b : !b ? a : a < b ? a : b);
        const sync = () => {
          set(end, "min", later(start.value, authored.min));
          set(start, "max", earlier(end.value, authored.max));
        };
        listen(start, "change", sync);
        listen(end, "change", sync);
        listen(start, "input", sync);
        listen(end, "input", sync);
        sync();
        cleanups.push(() => {
          set(end, "min", authored.min);
          set(start, "max", authored.max);
          delete range.dataset.uReady;
        });
        range.dataset.uReady = "";
      },
      (range) => {
        delete range.dataset.uReady;
      },
    );
  }
  {
    register(
      "search",
      ".u-search",
      (search, { listen, cleanups }) => {
        const input = search.querySelector(".u-search__input");
        const clear = search.querySelector(".u-search__clear");
        if (!input || !clear) return;
        const sync = () => {
          clear.hidden = !input.value;
        };
        listen(input, "input", sync);
        listen(input, "change", sync);
        listen(clear, "click", () => {
          input.value = "";
          input.dispatchEvent(new Event("input", { bubbles: true }));
          sync();
          input.focus();
        });
        listen(input, "keydown", (event) => {
          if (event.key !== "Escape" || !input.value || input.getAttribute("role") === "combobox") return;
          event.preventDefault();
          clear.click();
        });
        if (input.form) listen(input.form, "reset", () => setTimeout(sync));
        clear.disabled = false;
        sync();
        search.dataset.uReady = "";
        cleanups.push(() => {
          delete search.dataset.uReady;
          clear.disabled = true;
        });
      },
      (search) => {
        delete search.dataset.uReady;
      },
    );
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
  {
    strings({
      "validation.summary": "There is a problem",
      "validation.title": "Error: {title}",
      "validation.prefix": "Error:",
      "validation.number": "Enter a number, like {example}.",
      "validation.ambiguous": "This could be read two ways. Enter it like {example}.",
      "validation.busy": "Sending\u2026",
      "validation.failed": "Something went wrong. Try again.",
    });
    let validations = 0;
    register("validation", "form[data-u-validate]", (form, { options, listen, cleanups }) => {
      if (form.matches("[data-u-stepper]")) return;
      const t = translate(form, options);
      const doc = form.ownerDocument;
      const n = ++validations;
      const make = (tag, className) => {
        const el = doc.createElement(tag);
        el.className = className;
        return el;
      };
      const status = form.querySelector("[role='status']");
      const key = form.querySelector("input[type='hidden'][data-u-attempt-key]");
      const newKey = () =>
        root.crypto?.randomUUID?.() || `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;

      const fields = () =>
        [...form.elements].filter(
          (el) =>
            el.willValidate &&
            /^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName) &&
            !/^(submit|reset|button|image)$/.test(el.type) &&
            (el.type !== "radio" || !el.name || first(el) === el),
        );
      const group = (el) =>
        el.type === "radio" && el.name
          ? [...form.elements].filter((x) => x.type === "radio" && x.name === el.name)
          : [el];
      const first = (el) => group(el)[0];
      const fieldOf = (target) => target?.form === form && fields().find((el) => el === first(target));

      const restore = [];
      const described = new Map();
      const owner = (el) => (el.type === "radio" && el.closest("fieldset")) || el;
      const describe = (el, error, on) => {
        const target = owner(el);
        if (!described.has(target)) described.set(target, target.getAttribute("aria-describedby"));
        const ids = `${target.getAttribute("aria-describedby") || ""}`
          .split(/\s+/)
          .filter((id) => id && id !== error.id);
        if (on) ids.push(error.id);
        ids.length
          ? target.setAttribute("aria-describedby", ids.join(" "))
          : target.removeAttribute("aria-describedby");
      };
      const errorOf = (el, create) => {
        for (const id of `${owner(el).getAttribute("aria-describedby") || ""}`.split(/\s+/).filter(Boolean)) {
          const found = doc.getElementById(id);
          if (found?.classList.contains("u-field__error")) return found;
        }
        const named = el.id && doc.getElementById(`${el.id}-error`);
        if (named || !create) return named;
        if (!el.id) el.id = `u-validate-${n}-${fields().indexOf(el)}`;
        const made = make("span", "u-field__error");
        made.id = `${el.id}-error`;
        (el.closest(".u-field, fieldset") || el.parentElement).append(made);
        restore.push(() => made.remove());
        return made;
      };
      const authored = new Map();
      const errorText = (error) => {
        if (!error) return "";
        if (!authored.has(error)) {
          const copy = error.cloneNode(true);
          copy.querySelectorAll(".u-sr").forEach((el) => el.remove());
          authored.set(error, {
            text: copy.textContent.trim(),
            nodes: [...error.childNodes],
            hidden: error.hidden,
          });
        }
        return authored.get(error).text;
      };

      const check = (el) => {
        const kind = el.dataset.uNumber;
        if (kind && root.UniformFormat) {
          const parsed = el.value.trim()
            ? root.UniformFormat.parseNumber(el.value, t.locale, kind === "rate" ? "rate" : "whole")
            : { ok: true };
          const example = new Intl.NumberFormat(t.locale).format(kind === "rate" ? 6.25 : 450000);
          el.setCustomValidity(
            parsed.ok
              ? ""
              : t(parsed.reason === "ambiguous" ? "validation.ambiguous" : "validation.number", { example }),
          );
          if (!parsed.ok) return el.validationMessage;
        }
        if (el.checkValidity()) return "";
        return errorText(errorOf(el, false)) || el.validationMessage;
      };
      const errors = new Map();
      const mark = (el, message) => {
        for (const control of group(el))
          message ? control.setAttribute("aria-invalid", "true") : control.removeAttribute("aria-invalid");
        message ? errors.set(el, message) : errors.delete(el);
        const error = errorOf(el, Boolean(message));
        if (!error) return;
        errorText(error);
        if (message) {
          const prefix = make("span", "u-sr");
          prefix.textContent = `${t("validation.prefix")} `;
          error.replaceChildren(prefix, message);
        }
        error.hidden = !message;
        describe(el, error, Boolean(message));
      };

      let summary = form.querySelector("[data-u-error-summary]");
      if (!summary) {
        summary = make("div", "u-error-summary");
        summary.dataset.uErrorSummary = "";
        summary.hidden = true;
        const title = make("h2", "u-error-summary__title");
        title.id = `u-validate-${n}-summary`;
        title.textContent = t("validation.summary");
        summary.setAttribute("aria-labelledby", title.id);
        summary.append(title);
        form.prepend(summary);
        restore.push(() => summary.remove());
      }
      summary.tabIndex = -1;
      let list = summary.querySelector("ul, ol");
      if (!list) summary.append((list = make("ul", "u-error-summary__list")));
      let original = null;
      const title = (on) => {
        if (on && original === null) {
          original = doc.title;
          doc.title = t("validation.title", { title: original });
        } else if (!on && original !== null) {
          doc.title = original;
          original = null;
        }
      };
      const update = () => {
        list.replaceChildren(
          ...fields()
            .filter((el) => errors.has(el))
            .map((el) => {
              const item = doc.createElement("li");
              const link = doc.createElement("a");
              link.href = `#${el.id}`;
              link.textContent = errors.get(el);
              item.append(link);
              return item;
            }),
        );
        summary.hidden = !errors.size;
        title(errors.size > 0);
      };
      listen(summary, "click", (event) => {
        const link = event.target.closest?.("a[href^='#']");
        const field = link && doc.getElementById(decodeURIComponent(link.hash.slice(1)));
        if (!field) return;
        event.preventDefault();
        const label = field.labels?.[0] || field.closest("fieldset")?.querySelector("legend");
        label?.scrollIntoView?.({ block: "start" });
        field.focus({ preventScroll: Boolean(label) });
      });

      let submitted = false,
        busy = false,
        button = null;
      const setBusy = (on, by = button) => {
        busy = on;
        button = by;
        for (const name of ["aria-busy", "aria-disabled"])
          on ? button?.setAttribute(name, "true") : button?.removeAttribute(name);
        if (status) status.textContent = on ? button?.dataset.uBusy || t("validation.busy") : "";
      };
      listen(form, "input", (event) => {
        const el = fieldOf(event.target);
        if (!submitted || !el || !errors.has(el) || check(el)) return;
        mark(el, "");
        update();
      });
      const recheck = (event) => {
        const el = fieldOf(event.target);
        if (!submitted || !el) return;
        mark(el, check(el));
        update();
      };
      listen(form, "change", recheck);
      listen(form, "focusout", recheck);
      listen(form, "submit", (event) => {
        if (busy) return event.preventDefault();
        submitted = true;
        for (const el of fields()) mark(el, check(el));
        update();
        if (errors.size) {
          event.preventDefault();
          summary.focus();
          return;
        }
        let wait;
        form.dispatchEvent(
          new CustomEvent("uniform:submit", {
            bubbles: true,
            detail: { key: key?.value, wait: (promise) => (wait = promise) },
          }),
        );
        setBusy(true, event.submitter || form.querySelector("[type='submit']"));
        if (!wait) return;
        event.preventDefault();
        Promise.resolve(wait).then(
          () => {
            setBusy(false);
            if (key) key.value = newKey();
          },
          (error) => {
            setBusy(false);
            if (status) status.textContent = t("validation.failed");
            form.dispatchEvent(new CustomEvent("uniform:submit-error", { bubbles: true, detail: { error } }));
          },
        );
      });
      listen(root, "pageshow", () => busy && setBusy(false));

      if (key && !key.value) key.value = newKey();
      if (!summary.hidden && summary.querySelector("a")) {
        submitted = true;
        for (const el of fields())
          if (el.getAttribute("aria-invalid") === "true")
            errors.set(el, errorText(errorOf(el, false)) || el.validationMessage);
        summary.focus();
      }
      for (const el of fields()) {
        const error = errorOf(el, false);
        if (error?.hidden) describe(el, error, false);
      }
      cleanups.push(() => {
        title(false);
        for (const [error, { nodes, hidden }] of authored) {
          error.replaceChildren(...nodes);
          error.hidden = hidden;
        }
        for (const el of fields()) for (const control of group(el)) control.removeAttribute("aria-invalid");
        for (const [target, ids] of described)
          ids === null
            ? target.removeAttribute("aria-describedby")
            : target.setAttribute("aria-describedby", ids);
        restore.forEach((fn) => fn());
        form.noValidate = false;
        delete form.dataset.uReady;
      });
      form.noValidate = true;
      form.dataset.uReady = "";
    });
  }
  function mount(scope = document, options = {}) {
    if (mounted.has(scope)) return mounted.get(scope)[1];
    const cleanups = [];
    const listen = (target, event, fn) => {
      const handler = guard("interactions", fn);
      target.addEventListener(event, handler);
      cleanups.push(() => target.removeEventListener(event, handler));
    };
    const context = { scope, options, listen, cleanups };
    const dispose = () => {
      cleanups.forEach((fn) => fn());
      mounted.delete(scope);
    };
    for (const part of parts) attach(part, context);
    mounted.set(scope, [context, dispose]);
    return dispose;
  }
  root.UniformInteractions = Object.freeze({ mount, ...api });
})(globalThis);
