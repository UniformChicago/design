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
    [
      ...(context.scope.matches?.(selector) ? [context.scope] : []),
      ...context.scope.querySelectorAll(selector),
    ].forEach((element) => {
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
    register("slider", 'input.u-slider[type="range"]', (slider, { listen, cleanups }) => {
      const progressBefore = slider.style.getPropertyValue("--u-slider-progress");
      const outputs = slider.id
        ? [...slider.ownerDocument.querySelectorAll("output[for]")]
            .filter((output) => output.getAttribute("for").trim() === slider.id)
            .map((output) => [output, output.value, output.hidden])
        : [];
      const update = () => {
        const min = Number(slider.min) || 0;
        const max = slider.max === "" ? 100 : Number(slider.max);
        const progress =
          max > min ? Math.max(0, Math.min(100, ((Number(slider.value) - min) / (max - min)) * 100)) : 0;
        slider.style.setProperty("--u-slider-progress", `${progress}%`);
        outputs.forEach(([output]) => {
          output.value = slider.value;
          output.hidden = false;
        });
      };
      update();
      listen(slider, "input", update);
      listen(slider, "change", update);
      let resetTimer;
      if (slider.form)
        listen(slider.form, "reset", (event) => {
          root.clearTimeout(resetTimer);
          resetTimer = root.setTimeout(() => {
            if (!event.defaultPrevented) update();
          }, 0);
        });
      cleanups.push(() => {
        root.clearTimeout(resetTimer);
        if (progressBefore) slider.style.setProperty("--u-slider-progress", progressBefore);
        else slider.style.removeProperty("--u-slider-progress");
        outputs.forEach(([output, value, hidden]) => {
          output.value = value;
          output.hidden = hidden;
        });
      });
    });
  }
  {
    strings({
      "viewer.count": "{index} of {total}",
      "viewer.countGroup": "{group}, {index} of {total}",
      "viewer.caption": "{caption} \u00b7 {count}",
      "viewer.error": "This photo could not be loaded.",
    });
    const viewers = new WeakMap();
    const PHONE = "(max-width: 43.75em)";
    const matches = (query) => root.matchMedia(query).matches;
    register("viewer", "dialog.u-viewer", (dialog, { options, listen, cleanups }) => {
      const panel = dialog.querySelector(".u-viewer__content");
      if (!panel || !root.MutationObserver) return;
      const t = translate(dialog, options);
      const doc = dialog.ownerDocument;
      const make = (tag, className) => {
        const element = doc.createElement(tag);
        if (className) element.className = className;
        return element;
      };
      const image = panel.querySelector(":scope > img");
      const caption = panel.querySelector(".u-viewer__caption");
      const prev = panel.querySelector(".u-viewer__nav--prev");
      const next = panel.querySelector(".u-viewer__nav--next");
      const close = panel.querySelector(".u-viewer__close");
      const authored = [prev?.hidden, next?.hidden];
      let photos = [];
      let index = 0;
      let opener = null;
      let stack = null;
      let count = null;
      let error = null;
      let armed = false;
      let timer;
      const added = [];
      const rtl = () => root.getComputedStyle(dialog).direction === "rtl";
      const counted = (photo, at) =>
        t(photo.group ? "viewer.countGroup" : "viewer.count", {
          group: photo.group,
          index: at + 1,
          total: photos.length,
        });
      const show = (at, from = 0) => {
        if (!photos.length || !image) return;
        index = Math.max(0, Math.min(photos.length - 1, at));
        const photo = photos[index];
        panel.dataset.uState = "loading";
        error.hidden = true;
        image.removeAttribute("srcset");
        image.alt = photo.alt || "";
        image.src = photo.src;
        if (image.complete && image.naturalWidth) delete panel.dataset.uState;
        if (caption) caption.textContent = photo.caption || "";
        count.textContent = photos.length > 1 ? counted(photo, index) : "";
        for (const [button, end] of [
          [prev, 0],
          [next, photos.length - 1],
        ])
          if (button) {
            button.hidden = photos.length < 2;
            if (index === end && doc.activeElement === button) (button === next ? prev : next)?.focus();
            button.disabled = index === end;
          }
        if (from && !matches("(prefers-reduced-motion: reduce)")) {
          image.dataset.uState = "dragging";
          image.style.transform = `translateX(${from * (rtl() ? -24 : 24)}%)`;
          image.style.opacity = "0";
          image.getBoundingClientRect();
          delete image.dataset.uState;
          image.style.transform = "";
          image.style.opacity = "";
        }
        for (const near of [index - 1, index + 1]) if (photos[near]) new root.Image().src = photos[near].src;
        dialog.dispatchEvent(
          new CustomEvent("uniform:viewer-change", {
            bubbles: true,
            detail: { index, total: photos.length },
          }),
        );
      };
      const step = (by) => {
        if (photos[index + by]) show(index + by, by);
      };
      const build = () => {
        stack?.remove();
        stack = make("div", "u-viewer__stack");
        let group = stack;
        let name = "";
        photos.forEach((photo, at) => {
          if ((photo.group || "") !== name) {
            name = photo.group || "";
            group = stack;
            if (name) {
              group = make("section", "u-viewer__group");
              const heading = make("h2", "u-viewer__heading");
              heading.id = `${dialog.id || "u-viewer"}-group-${at}`;
              heading.textContent = name;
              group.setAttribute("aria-labelledby", heading.id);
              group.append(heading);
              stack.append(group);
            }
          }
          const figure = make("figure");
          const img = make("img");
          img.src = photo.src;
          img.alt = photo.alt || "";
          img.draggable = false;
          img.decoding = "async";
          if (Math.abs(at - index) > 1) img.loading = "lazy";
          if (photo.width && photo.height) {
            img.width = photo.width;
            img.height = photo.height;
          }
          const text = make("figcaption");
          const of = t("viewer.count", { index: at + 1, total: photos.length });
          text.textContent = photo.caption ? t("viewer.caption", { caption: photo.caption, count: of }) : of;
          figure.append(img, text);
          group.append(figure);
        });
        panel.append(stack);
      };
      const open = (list, at = 0, from = null) => {
        photos = list.filter((photo) => photo && photo.src);
        if (!photos.length) return false;
        opener = from;
        index = Math.max(0, Math.min(photos.length - 1, at));
        build();
        show(index);
        if (dialog.open) place();
        else dialog.showModal();
        return true;
      };
      let pointer = false;
      let focusable = false;
      listen(doc, "pointerdown", () => (pointer = true));
      listen(doc, "keydown", () => (pointer = false));
      const opened = () => {
        if (!dialog.open) return;
        if (pointer) {
          if (!dialog.hasAttribute("tabindex")) {
            dialog.tabIndex = -1;
            focusable = true;
          }
          dialog.focus({ preventScroll: true, focusVisible: false });
        }
        place();
        root.requestAnimationFrame(guard("viewer", place));
      };
      const place = () => {
        if (!dialog.open || !matches(PHONE)) return;
        let target = stack?.querySelectorAll("figure")[index];
        if (target?.previousElementSibling?.matches(".u-viewer__heading")) target = target.previousElementSibling;
        if (target && index) target.dataset.uState = "start";
        if (stack && target && index) {
          stack.style.paddingBlockEnd = "";
          const box = stack.getBoundingClientRect();
          const bar = box.top - panel.getBoundingClientRect().top;
          const room = Math.ceil(dialog.clientHeight - bar - (box.bottom - target.getBoundingClientRect().top));
          if (room > 0) stack.style.paddingBlockEnd = `${room}px`;
        }
        const inset = target?.matches(".u-viewer__heading")
          ? parseFloat(root.getComputedStyle(target).paddingTop)
          : 0;
        dialog.scrollTop = panel.offsetTop + (target && index ? target.offsetTop - stack.offsetTop + inset : 0);
        armed = true;
      };
      const settle = () => {
        if (!armed || !dialog.open || dialog.scrollTop > 1) return;
        armed = false;
        if (matches("(prefers-reduced-motion: reduce)")) return dialog.close();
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
      count = panel.querySelector(".u-viewer__count");
      if (!count) {
        count = make("div", "u-viewer__count");
        panel.append(count);
        added.push(count);
      }
      count.setAttribute("role", "status");
      error = make("div", "u-viewer__error");
      error.hidden = true;
      error.textContent = t("viewer.error");
      panel.append(error);
      added.push(error);
      const observer = new root.MutationObserver(guard("viewer", opened));
      observer.observe(dialog, { attributes: true, attributeFilter: ["open"] });
      listen(dialog, "scroll", () => {
        clearTimeout(timer);
        if (armed) timer = setTimeout(guard("viewer", settle), 120);
      });
      listen(dialog, "close", () => {
        armed = false;
        clearTimeout(timer);
        stack?.querySelector('[data-u-state="start"]')?.removeAttribute("data-u-state");
        if (opener?.isConnected) opener.focus();
        opener = null;
      });
      if (image) {
        image.draggable = false;
        listen(image, "load", () => delete panel.dataset.uState);
        listen(image, "error", () => {
          if (!image.getAttribute("src")) return;
          panel.dataset.uState = "error";
          error.hidden = false;
        });
      }
      if (prev) listen(prev, "click", () => step(-1));
      if (next) listen(next, "click", () => step(1));
      if (close)
        listen(close, "click", () => dialog.open && dialog.close(close.dataset.uDialogClose || "cancelled"));
      listen(dialog, "click", (event) => {
        if (event.target === dialog || (event.target === panel && !matches(PHONE))) dialog.close("cancelled");
      });
      listen(dialog, "keydown", (event) => {
        if (photos.length < 2 || matches(PHONE) || event.altKey || event.ctrlKey || event.metaKey) return;
        const forward = rtl() ? "ArrowLeft" : "ArrowRight";
        const back = rtl() ? "ArrowRight" : "ArrowLeft";
        const to = { [forward]: index + 1, [back]: index - 1, Home: 0, End: photos.length - 1 }[event.key];
        if (to === undefined) return;
        event.preventDefault();
        if (photos[to] && to !== index) show(to, Math.sign(to - index));
      });
      let drag = null;
      if (image) {
        listen(image, "pointerdown", (event) => {
          if (event.pointerType === "mouse" || photos.length < 2 || matches(PHONE)) return;
          drag = { x: event.clientX, y: event.clientY, id: event.pointerId, dx: 0 };
          image.setPointerCapture?.(event.pointerId);
          image.dataset.uState = "dragging";
        });
        listen(image, "pointermove", (event) => {
          if (!drag || event.pointerId !== drag.id) return;
          drag.dx = event.clientX - drag.x;
          image.style.transform = `translateX(${drag.dx}px)`;
        });
        const release = (event) => {
          if (!drag || event.pointerId !== drag.id) return;
          const { dx } = drag;
          drag = null;
          delete image.dataset.uState;
          image.style.transform = "";
          const by = (dx < 0 ? 1 : -1) * (rtl() ? -1 : 1);
          if (Math.abs(dx) > Math.min(80, image.clientWidth / 4) && photos[index + by]) step(by);
        };
        listen(image, "pointerup", release);
        listen(image, "pointercancel", release);
      }
      viewers.set(dialog, open);
      cleanups.push(() => {
        observer.disconnect();
        clearTimeout(timer);
        viewers.delete(dialog);
        stack?.remove();
        added.forEach((element) => element.remove());
        count.removeAttribute("role");
        if (focusable) dialog.removeAttribute("tabindex");
        delete panel.dataset.uState;
        if (prev) prev.hidden = authored[0];
        if (next) next.hidden = authored[1];
      });
      dialog.dataset.uReady = "";
    });
    const photoOf = (link) => {
      const img = link.querySelector("img");
      const group = link.closest(".u-gallery__group");
      const label = group && link.ownerDocument.getElementById(group.getAttribute("aria-labelledby"));
      return {
        src: link.href,
        alt: img?.alt || "",
        caption: link.closest("figure")?.querySelector("figcaption")?.textContent.trim() || "",
        group: (label || group?.querySelector(".u-gallery__heading"))?.textContent.trim() || "",
        width: Number(img?.getAttribute("width")) || img?.naturalWidth,
        height: Number(img?.getAttribute("height")) || img?.naturalHeight,
      };
    };
    register("viewer", "[data-u-viewer]", (source, { listen }) => {
      listen(source, "click", (event) => {
        const link = event.target.closest?.("a[href]");
        if (!link?.querySelector("img") || event.defaultPrevented || event.button) return;
        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        const dialog = source.ownerDocument.getElementById(source.dataset.uViewer);
        const open = viewers.get(dialog);
        const links = [...source.querySelectorAll("a[href]")].filter((a) => a.querySelector("img"));
        if (!open || !open(links.map(photoOf), links.indexOf(link), link)) return;
        event.preventDefault();
      });
    });
    api.openViewer = (dialog, photos, { index = 0, opener = null } = {}) =>
      Boolean(viewers.get(dialog)?.(photos || [], index, opener));
  }
  {
    const openedBy = new WeakMap();
    register("dialog", "[data-u-dialog-open]", (trigger, { scope, listen, cleanups }) => {
      const dialog = scope.querySelector(`#${CSS.escape(trigger.dataset.uDialogOpen)}`);
      if (!dialog || typeof dialog.showModal !== "function") return;
      listen(trigger, "click", () => {
        dialog.returnValue = "";
        openedBy.set(dialog, trigger);
        dialog.showModal();
      });
      listen(dialog, "close", () => {
        if (openedBy.has(dialog) && openedBy.get(dialog) !== trigger) return;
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
      "file.invalid": "Choose a file ({kinds}) no larger than {size}.",
      "file.selected": "{name} · {size} KiB · Selected locally, not uploaded",
      "file.rejected": "Choose a file ({kinds}) no larger than {size}. File contents have not been validated.",
      "file.kind.image": "image",
      "file.kind.video": "video",
      "file.kind.audio": "audio",
    });
    const DEFAULT_ACCEPT = ".pdf";
    const DEFAULT_MAX = 5 * 1024 * 1024;
    register("file", "[data-u-file]", (field, { scope, options, listen, cleanups }) => {
      const ids = (field.getAttribute("aria-describedby") || "").split(/\s+/);
      const output = ids
        .map((id) => scope.querySelector(`#${CSS.escape(id)}`))
        .find((el) => el?.getAttribute("role") === "status");
      if (!output) return;
      const original = {
        invalid: field.getAttribute("aria-invalid"),
        message: field.validity?.customError ? field.validationMessage : "",
        text: output.textContent,
        nodes: [...(output.childNodes || [])],
        state: output.dataset.uState,
      };
      const t = translate(field, options);
      const accept = (field.getAttribute("accept") || DEFAULT_ACCEPT)
        .split(",")
        .map((token) => token.trim().toLowerCase())
        .filter(Boolean);
      const max = Number(field.dataset.uMaxBytes) > 0 ? Number(field.dataset.uMaxBytes) : DEFAULT_MAX;
      const takes = (file) =>
        accept.some((token) =>
          token.startsWith(".")
            ? file.name.toLowerCase().endsWith(token)
            : token.endsWith("/*")
              ? (file.type || "").toLowerCase().startsWith(token.slice(0, -1))
              : (file.type || "").toLowerCase() === token,
        );
      const kind = (token) =>
        token.endsWith("/*")
          ? t(`file.kind.${token.slice(0, -2)}`)
          : (token.startsWith(".") ? token.slice(1) : token.split("/").pop()).toUpperCase();
      const limits = () => ({
        kinds: new Intl.ListFormat(t.locale, { type: "disjunction" }).format([...new Set(accept.map(kind))]),
        size: new Intl.NumberFormat(t.locale, {
          style: "unit",
          unit: "megabyte",
          unitDisplay: "short",
          maximumFractionDigits: 1,
        }).format(max / (1024 * 1024)),
      });
      const update = () => {
        const file = field.files?.[0];
        const valid = !file || (takes(file) && file.size <= max);
        field.setAttribute("aria-invalid", String(!valid));
        field.setCustomValidity(valid ? "" : t("file.invalid", limits()));
        output.dataset.uState = !file ? "needed" : valid ? "selected" : "rejected";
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
            : t("file.rejected", limits());
      };
      listen(field, "change", update);
      let resetTimer;
      if (field.form)
        listen(field.form, "reset", (event) => {
          root.clearTimeout(resetTimer);
          resetTimer = root.setTimeout(() => {
            if (!event.defaultPrevented) update();
          }, 0);
        });
      cleanups.push(() => {
        root.clearTimeout(resetTimer);
        field.setCustomValidity(original.message);
        if (original.invalid === null) field.removeAttribute("aria-invalid");
        else field.setAttribute("aria-invalid", original.invalid);
        if (original.nodes.length) output.replaceChildren(...original.nodes);
        else output.textContent = original.text;
        if (original.state === undefined) delete output.dataset.uState;
        else output.dataset.uState = original.state;
      });
    });
  }
  {
    strings({
      "stepper.counter": "Step {current} of {total}",
      "stepper.continue": "Continue",
      "stepper.finish": "Finish",
    });
    register(
      "stepper",
      "[data-u-stepper]",
      (form, { options, listen, cleanups }) => {
        const steps = [...form.querySelectorAll("[data-u-step]")];
        const next = form.querySelector("[data-u-next]"),
          back = form.querySelector("[data-u-back]");
        const counter = form.querySelector("[data-u-step-count]");
        const markers = [...form.querySelectorAll("[data-u-step-list] li")];
        if (!steps.length || !next || !back || !counter) return;
        const t = translate(form, options);
        let index = 0;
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
          api.resetStep(form);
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
          const result = api.validateStep(form, event);
          if (result !== "next") return;
          index++;
          show();
        });
        for (const el of form.querySelectorAll("[data-u-needs-js]")) el.disabled = false;
        show(false);
        cleanups.push(() => {
          steps.forEach((step) => (step.hidden = false));
          form.noValidate = false;
          delete form.dataset.uReady;
        });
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
    strings({ "carousel.slide": "{index} of {total}" });
    register("carousel", "[data-u-carousel]", (carousel, { options, listen, cleanups }) => {
      const track = carousel.querySelector(".u-carousel__track");
      const slides = track ? [...track.children] : [];
      if (!slides.length) return;
      const t = translate(carousel, options);
      const prev = carousel.querySelector(".u-carousel__nav--prev");
      const next = carousel.querySelector(".u-carousel__nav--next");
      const count = carousel.querySelector(".u-carousel__count");
      const shown = [prev, next, count].filter(Boolean);
      const total = slides.length;
      let index = 0;
      let pending = null;
      let frame;
      let settle;
      const label = (at) => t("carousel.slide", { index: at + 1, total });
      const update = (at) => {
        index = at;
        if (count) count.textContent = label(at);
        if (prev) prev.setAttribute("aria-disabled", String(at === 0));
        if (next) next.setAttribute("aria-disabled", String(at === total - 1));
      };
      const go = (at) => {
        if (at < 0 || at >= total) return;
        const reduce = root.matchMedia("(prefers-reduced-motion: reduce)").matches;
        pending = at;
        clearTimeout(settle);
        settle = setTimeout(() => (pending = null), 1000);
        track.scrollTo({ left: slides[at].offsetLeft, behavior: reduce ? "auto" : "smooth" });
      };
      const from = () => pending ?? index;
      listen(track, "scroll", () => {
        root.cancelAnimationFrame(frame);
        frame = root.requestAnimationFrame(
          guard("carousel", () => {
            const at = Math.round(Math.abs(track.scrollLeft) / (track.clientWidth || 1));
            update(Math.max(0, Math.min(total - 1, at)));
            if (index === pending) pending = null;
          }),
        );
      });
      slides.forEach((slide, at) => slide.setAttribute("aria-label", label(at)));
      if (prev) listen(prev, "click", () => go(from() - 1));
      if (next) listen(next, "click", () => go(from() + 1));
      listen(track, "keydown", (event) => {
        if (event.altKey || event.ctrlKey || event.metaKey || event.target !== track) return;
        const rtl = root.getComputedStyle(track).direction === "rtl";
        const to = {
          [rtl ? "ArrowLeft" : "ArrowRight"]: from() + 1,
          [rtl ? "ArrowRight" : "ArrowLeft"]: from() - 1,
          Home: 0,
          End: total - 1,
        }[event.key];
        if (to === undefined) return;
        event.preventDefault();
        go(Math.max(0, Math.min(total - 1, to)));
      });
      if (count) count.setAttribute("aria-live", "polite");
      update(0);
      for (const element of shown) element.hidden = total < 2;
      cleanups.push(() => {
        root.cancelAnimationFrame(frame);
        clearTimeout(settle);
        for (const element of shown) element.hidden = true;
        for (const slide of slides) slide.removeAttribute("aria-label");
      });
      carousel.dataset.uReady = "";
    });
  }
  {
    strings({
      "code-block.copied": "Copied to clipboard.",
      "code-block.label": "Copied",
      "code-block.failed": "Could not copy. The code is selected; use your device’s copy command.",
      "code-block.unavailable": "Copy failed. Select the text and copy it manually.",
    });
    const copies = new WeakMap();
    const sourceText = (source) =>
      typeof source === "string" ? source : (source?.value ?? source?.textContent ?? "");
    function resetCopy(button) {
      const record = copies.get(button);
      if (!record) return;
      record.active = false;
      root.clearTimeout(record.timer);
      root.clearTimeout(record.announcement);
      if (record.label) record.label.textContent = record.text;
      if (record.icon) record.icon.setAttribute("href", record.href);
      if (record.busy === null) button.removeAttribute("aria-busy");
      else button.setAttribute("aria-busy", record.busy);
      button.removeAttribute("data-u-state");
      copies.delete(button);
    }
    async function copyCode(button, source, options = {}) {
      if (!source || button.disabled || button.getAttribute("aria-disabled") === "true") return false;
      resetCopy(button);
      const doc = button.ownerDocument;
      const text = sourceText(source);
      const t = translate(button, options);
      const label = button.querySelector(".u-code-block__copy-label");
      const icon = button.querySelector("use");
      const record = {
        active: true,
        label,
        text: label?.textContent,
        icon,
        href: icon?.getAttribute("href"),
        busy: button.getAttribute("aria-busy"),
      };
      copies.set(button, record);
      button.setAttribute("aria-busy", "true");
      const valid = () =>
        record.active &&
        button.isConnected !== false &&
        (options.valid?.() ?? true) &&
        sourceText(source) === text;
      let ok = false;
      try {
        if (!root.navigator?.clipboard?.writeText) throw new Error("Clipboard unavailable");
        await root.navigator.clipboard.writeText(text);
        ok = true;
      } catch {
        if (!valid()) {
          if (copies.get(button) === record) resetCopy(button);
          return false;
        }
        const area = doc.createElement("textarea");
        area.className = "u-sr";
        area.value = text;
        area.readOnly = true;
        const focused = doc.activeElement;
        (doc.querySelector("dialog[open]") || doc.body).append(area);
        area.select();
        try {
          ok = !!doc.execCommand?.("copy");
        } catch {}
        area.remove();
        focused?.focus({ preventScroll: true });
      }
      if (!valid()) {
        if (copies.get(button) === record) resetCopy(button);
        return false;
      }
      if (record.busy === null) button.removeAttribute("aria-busy");
      else button.setAttribute("aria-busy", record.busy);
      let selected = false;
      if (!ok && typeof source !== "string") {
        for (let node = source.parentElement; node; node = node.parentElement)
          if (node.tagName === "DETAILS") node.open = true;
        const focus = source.closest("pre") || source;
        if (!focus.hasAttribute("tabindex")) focus.tabIndex = -1;
        focus.focus();
        if (typeof source.select === "function") source.select();
        else {
          const range = doc.createRange();
          range.selectNodeContents(source);
          const selection = doc.getSelection();
          selection.removeAllRanges();
          selection.addRange(range);
        }
        selected = true;
      }
      const status = options.status || doc.getElementById(button.dataset.uCopyStatus || "s-status");
      if (status) {
        status.textContent = "";
        record.announcement = root.setTimeout(() => {
          if (valid())
            status.textContent = t(
              ok ? "code-block.copied" : selected ? "code-block.failed" : "code-block.unavailable",
            );
        }, 30);
      }
      if (ok) {
        button.dataset.uState = "copied";
        if (label) label.textContent = t("code-block.label");
        if (icon && record.href)
          icon.setAttribute("href", record.href.replace(/u-icon-(copy|link)/, "u-icon-check"));
      }
      record.timer = root.setTimeout(() => {
        if (copies.get(button) === record) resetCopy(button);
      }, 1500);
      return ok;
    }
    api.copyCode = copyCode;
    register("code-block", "[data-u-copy]", (button, { options, listen, cleanups }) => {
      const hidden = button.hidden;
      const doc = button.ownerDocument;
      let status = doc.getElementById(button.dataset.uCopyStatus || "s-status");
      let owned;
      if (!status) {
        status = doc.createElement("span");
        status.className = "u-sr";
        status.setAttribute("role", "status");
        button.after(status);
        owned = status;
      }
      button.hidden = false;
      listen(button, "click", () =>
        copyCode(button, doc.getElementById(button.dataset.uCopy), { ...options, status }),
      );
      cleanups.push(() => {
        resetCopy(button);
        button.hidden = hidden;
        owned?.remove();
      });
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
        api.place(popup, field, false, { within: box, fit: true, across: false, gap: 4 });
        if (popup.getBoundingClientRect().bottom > (root.visualViewport?.height ?? root.innerHeight))
          popup.scrollIntoView?.({ block: "nearest" });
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
        activate(-1);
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
            stop();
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
        const form = range.closest("form");
        if (form) listen(form, "reset", () => setTimeout(sync));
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
    strings({ "gallery.error": "Photo unavailable" });
    register("gallery", ".u-gallery, [data-u-carousel]", (gallery, { options, cleanups }) => {
      const t = translate(gallery, options);
      const notes = [];
      const fail = (img) => {
        const box = img.closest("figure");
        if (!box || !gallery.contains(box) || box.dataset.uState === "error") return;
        box.dataset.uState = "error";
        const note = gallery.ownerDocument.createElement("span");
        note.className = "u-gallery__error";
        note.textContent = t("gallery.error");
        box.append(note);
        notes.push([box, note]);
      };
      const onError = guard("gallery", (event) => event.target.localName === "img" && fail(event.target));
      gallery.addEventListener("error", onError, true);
      for (const img of gallery.querySelectorAll("img"))
        if (img.complete && !img.naturalWidth && img.getAttribute("src")) fail(img);
      cleanups.push(() => {
        gallery.removeEventListener("error", onError, true);
        for (const [box, note] of notes) {
          note.remove();
          delete box.dataset.uState;
        }
      });
      if (gallery.matches(".u-gallery")) gallery.dataset.uReady = "";
    });
  }
  {
    strings({
      "hotspots.marker": "{label}, point {number}",
      "hotspots.close": "Close",
    });
    let cards = 0;
    register("hotspots", "[data-u-hotspots]", (figure, { options, listen, cleanups }) => {
      const media = figure.querySelector(".u-hotspots__media");
      const doc = figure.ownerDocument;
      const within = (value) => value !== "" && Number(value) >= 0 && Number(value) <= 100;
      const items = [...figure.querySelectorAll(".u-hotspots__item")].filter(
        (item) => within(item.dataset.uX ?? "") && within(item.dataset.uY ?? ""),
      );
      if (!media || !items.length) return;
      const written = [...figure.querySelectorAll(".u-hotspots__item")];
      const band = (item) => Math.floor(Number(item.dataset.uY) / 10);
      items.sort((a, b) => band(a) - band(b) || Number(a.dataset.uX) - Number(b.dataset.uX));
      const slots = items.map((item) => item.parentNode);
      const inList = items.length === written.length && slots.every((parent) => parent === slots[0]);
      if (inList) slots[0].append(...items);
      const t = translate(figure, options);
      const card = doc.createElement("div");
      card.className = "u-hotspots__card";
      card.id = `u-hotspots-card-${++cards}`;
      card.hidden = true;
      const close = doc.createElement("button");
      close.type = "button";
      close.className = "u-icon-button u-hotspots__close";
      close.setAttribute("aria-label", t("hotspots.close"));
      const svg = doc.createElementNS("http://www.w3.org/2000/svg", "svg");
      svg.setAttribute("viewBox", "0 0 24 24");
      svg.setAttribute("fill", "none");
      svg.setAttribute("stroke", "currentColor");
      svg.setAttribute("stroke-width", "2");
      svg.setAttribute("aria-hidden", "true");
      const path = doc.createElementNS("http://www.w3.org/2000/svg", "path");
      path.setAttribute("d", "M18 6L6 18M6 6l12 12");
      svg.append(path);
      close.append(svg);
      let open = null;
      const place = () => {
        if (open) api.place(card, open, false, { within: media, contain: true, center: true, gap: 8 });
      };
      const hide = (focus) => {
        if (!open) return;
        const marker = open;
        open = null;
        marker.setAttribute("aria-expanded", "false");
        items[markers.indexOf(marker)].removeAttribute("aria-current");
        card.hidden = true;
        if (focus) marker.focus();
      };
      const show = (marker, item) => {
        hide(false);
        open = marker;
        const copies = [...item.querySelectorAll(".u-hotspots__label, .u-hotspots__detail")].map((node) => {
          const copy = node.cloneNode(true);
          copy.removeAttribute("id");
          copy.querySelectorAll("[id]").forEach((inner) => inner.removeAttribute("id"));
          return copy;
        });
        card.replaceChildren(...copies, close);
        marker.after(card);
        card.hidden = false;
        marker.setAttribute("aria-expanded", "true");
        item.setAttribute("aria-current", "true");
        place();
      };
      const markers = items.map((item, at) => {
        const label = item.querySelector(".u-hotspots__label")?.textContent.trim() || "";
        const marker = doc.createElement("button");
        marker.type = "button";
        marker.className = "u-hotspots__marker";
        marker.textContent = (at + 1).toLocaleString(t.locale);
        marker.setAttribute("aria-label", t("hotspots.marker", { label, number: at + 1 }));
        marker.setAttribute("aria-expanded", "false");
        marker.setAttribute("aria-controls", card.id);
        marker.style.left = `${Number(item.dataset.uX)}%`;
        marker.style.top = `${Number(item.dataset.uY)}%`;
        media.append(marker);
        listen(marker, "click", () => (open === marker ? hide(false) : show(marker, item)));
        return marker;
      });
      listen(close, "click", () => hide(true));
      listen(doc, "keydown", (event) => {
        if (event.key !== "Escape" || !open) return;
        event.preventDefault();
        hide(true);
      });
      listen(doc, "click", (event) => {
        if (open && !event.target.closest?.(".u-hotspots__marker, .u-hotspots__card")) hide(false);
      });
      const resized = root.ResizeObserver ? new root.ResizeObserver(guard("hotspots", place)) : null;
      if (resized) resized.observe(media);
      else listen(root, "resize", place);
      cleanups.push(() => {
        resized?.disconnect();
        hide(false);
        if (inList) slots[0].append(...written);
        markers.forEach((marker) => marker.remove());
        card.remove();
      });
      figure.dataset.uReady = "";
    });
  }
  {
    strings({
      "listing.saved": "Saved to your shortlist.",
      "listing.unsaved": "Removed from your shortlist.",
      "listing.copied": "Link copied.",
      "listing.shared": "Link shared.",
      "listing.shareFailed": "The link could not be shared.",
    });
    register("listing", "[data-u-listing]", (page, { options, listen, cleanups }) => {
      const t = translate(page, options);
      const doc = page.ownerDocument;
      const toast = (message) => api.toast?.(message);
      const save = page.querySelector("[data-u-listing-save]");
      if (save)
        listen(save, "click", () => {
          const on = save.getAttribute("aria-pressed") !== "true";
          save.setAttribute("aria-pressed", String(on));
          toast(t(on ? "listing.saved" : "listing.unsaved"));
        });
      const share = page.querySelector("[data-u-listing-share]");
      if (share)
        listen(share, "click", async () => {
          const data = { title: doc.title, url: root.location.href };
          try {
            if (typeof root.navigator.share === "function") {
              await root.navigator.share(data);
              toast(t("listing.shared"));
            } else {
              await root.navigator.clipboard.writeText(data.url);
              toast(t("listing.copied"));
            }
          } catch (error) {
            if (error?.name !== "AbortError") toast(t("listing.shareFailed"));
          }
        });
      listen(page, "click", (event) => {
        if (event.target.closest?.("a[data-u-dialog-open]")) event.preventDefault();
      });
      for (const form of page.querySelectorAll("form[data-u-sample-form]")) {
        const dialog = form.closest("dialog");
        const done = dialog?.querySelector("[data-u-sample-done]");
        if (!done) continue;
        listen(form, "uniform:submit", (event) => {
          event.detail.waitUntil(Promise.resolve());
          form.hidden = true;
          done.hidden = false;
          done.focus({ preventScroll: true });
        });
        listen(dialog, "close", () => {
          form.reset();
          form.hidden = false;
          done.hidden = true;
        });
      }
      for (const link of page.querySelectorAll("[data-u-plan] [data-u-plan-room]")) {
        listen(link, "click", (event) => {
          if (event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
          const room = link.dataset.uPlanRoom;
          const target = [...page.querySelectorAll(".u-gallery--rooms a[data-u-plan-room]")].find(
            (photo) => photo.dataset.uPlanRoom === room,
          );
          if (!target) return;
          event.preventDefault();
          target.click();
        });
      }
      const links = [...page.querySelectorAll(".u-listing__nav a[href^='#']")];
      if (root.IntersectionObserver && links.length) {
        const sections = links
          .map((link) => doc.getElementById(link.getAttribute("href").slice(1)))
          .filter(Boolean);
        const seen = new Set();
        const observer = new root.IntersectionObserver(
          (entries) => {
            for (const entry of entries) {
              if (entry.isIntersecting) seen.add(entry.target);
              else seen.delete(entry.target);
            }
            const current = sections.find((section) => seen.has(section));
            for (const link of links)
              if (current && doc.getElementById(link.getAttribute("href").slice(1)) === current)
                link.setAttribute("aria-current", "location");
              else link.removeAttribute("aria-current");
          },
          { rootMargin: "-10% 0px -70% 0px" },
        );
        sections.forEach((section) => observer.observe(section));
        cleanups.push(() => {
          observer.disconnect();
          for (const link of links) link.removeAttribute("aria-current");
        });
      }
      const hero = page.querySelector(".u-listing__mosaic img");
      const moves = () => root.top === root && !root.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (hero) {
        const name = () => {
          hero.style.viewTransitionName = "u-photo";
        };
        const clear = () => {
          hero.style.viewTransitionName = "";
        };
        listen(root, "pageswap", (event) => {
          if (event.viewTransition && moves()) name();
        });
        listen(root, "pagereveal", (event) => {
          if (!event.viewTransition || !moves()) return;
          name();
          event.viewTransition.finished.then(clear, clear);
        });
      }
      page.dataset.uReady = "";
    });
  }
  {
    strings({ "loading.busy": "Loading\u2026" });
    const lastSaid = new WeakMap();
    const arriving = new WeakMap();
    function settleArrival(element) {
      if (arriving.has(element)) return;
      let timer = 0;
      const clear = () => {
        root.clearTimeout(timer);
        element.removeEventListener("animationend", onEnd);
        element.removeEventListener("animationcancel", onEnd);
        arriving.delete(element);
        element.removeAttribute("data-u-arrive");
      };
      const onEnd = () => {
        const left = element
          .getAnimations?.({ subtree: true })
          .some((a) => a.animationName === "u-arrive" && a.playState !== "finished");
        if (!left) clear();
      };
      element.addEventListener("animationend", onEnd);
      element.addEventListener("animationcancel", onEnd);
      timer = root.setTimeout(clear, 1000);
      arriving.set(element, clear);
    }
    function arrive(element) {
      arriving.get(element)?.();
      element.removeAttribute("data-u-arrive");
      if (root.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
      void element.offsetWidth; // the old animation must be gone before the new one starts
      element.setAttribute("data-u-arrive", "");
      settleArrival(element);
    }
    api.arrive = arrive;
    function loading(region, work, options = {}) {
      const indicator = options.indicator ?? region.querySelector("[data-u-loading]");
      const skeleton =
        !!indicator && (indicator.matches(".u-skeleton") || !!indicator.querySelector(".u-skeleton"));
      const status = options.status ?? region.querySelector('[role="status"]');
      const clock = () => root.performance.now();
      let shown = 0;
      region.setAttribute("aria-busy", "true");
      const timer = root.setTimeout(
        guard("loading", () => {
          shown = clock();
          if (indicator) indicator.hidden = false;
          if (status && !(shown - (lastSaid.get(status) ?? -Infinity) < 3000)) {
            status.textContent = options.message ?? translate(region, options)("loading.busy");
            lastSaid.set(status, shown);
          }
        }),
        options.delay ?? 400,
      );
      const finish = async () => {
        root.clearTimeout(timer);
        const left = shown && !skeleton ? (options.minimum ?? 500) - (clock() - shown) : 0;
        if (left > 0) await new Promise((done) => root.setTimeout(done, left));
        if (indicator) indicator.hidden = true;
        if (skeleton && shown) arrive(options.arrive ?? region);
        region.removeAttribute("aria-busy");
      };
      return Promise.resolve()
        .then(() => (typeof work === "function" ? work() : work))
        .then(
          async (value) => {
            await finish();
            return value;
          },
          async (error) => {
            await finish();
            throw error;
          },
        );
    }
    api.loading = loading;
    register("loading", "[data-u-loading]:not([aria-hidden])", (indicator, { cleanups }) => {
      indicator.setAttribute("aria-hidden", "true");
      cleanups.push(() => indicator.removeAttribute("aria-hidden"));
    });
    register("arrive-replay", "[data-u-arrive-replay]", (button, { listen }) => {
      listen(button, "click", () => {
        const target = button.ownerDocument.getElementById(button.getAttribute("data-u-arrive-replay"));
        if (target) arrive(target);
      });
    });
    register("arrive", "[data-u-arrive]", (element) => settleArrival(element));
  }
  {
    register(
      "navbar",
      ".u-navbar",
      (nav, { listen, cleanups }) => {
        const toggle = nav.querySelector(".u-navbar__toggle");
        const list = nav.querySelector(".u-navbar__list");
        if (!toggle || !list) return;
        if (!list.id) list.id = `u-navbar-${Math.random().toString(36).slice(2)}`;
        toggle.setAttribute("aria-controls", list.id);
        const set = (open) => toggle.setAttribute("aria-expanded", String(open));
        const open = () => toggle.getAttribute("aria-expanded") === "true";
        set(false);
        listen(toggle, "click", () => set(!open()));
        listen(nav, "keydown", (event) => {
          if (event.key !== "Escape" || !open()) return;
          event.preventDefault();
          set(false);
          toggle.focus();
        });
        listen(list, "click", (event) => event.target.closest?.("a[href]") && set(false));
        listen(nav.ownerDocument, "pointerdown", (event) => open() && !nav.contains(event.target) && set(false));
        listen(nav, "focusout", (event) => open() && !nav.contains(event.relatedTarget) && set(false));
        toggle.hidden = false;
        cleanups.push(() => {
          set(false);
          toggle.hidden = true;
          delete nav.dataset.uReady;
        });
        nav.dataset.uReady = "";
      },
      (nav) => {
        const toggle = nav.querySelector(".u-navbar__toggle");
        if (toggle) toggle.hidden = true;
      },
    );
  }
  {
    strings({
      "panorama.view":
        "360-degree view: {room}. Drag to look around, or use the arrow keys. Home resets the view.",
      "panorama.loading": "Loading the room…",
      "panorama.fallback": "360-degree view unavailable. Scroll the room images below.",
      "panorama.left": "Look left",
      "panorama.right": "Look right",
      "panorama.reset": "Reset view",
    });
    register("panorama", ".u-panorama", (element, { options, listen, cleanups }) => {
      const doc = element.ownerDocument;
      const rooms = [...element.querySelectorAll(".u-panorama__room")];
      const links = [...element.querySelectorAll(".u-panorama__rooms a")];
      if (!rooms.length || links.length !== rooms.length) return;
      const motion = root.matchMedia("(prefers-reduced-motion: reduce)");
      if (motion.matches) return;
      const t = translate(element, options);
      const canvas = doc.createElement("canvas");
      canvas.className = "u-panorama__view";
      canvas.tabIndex = 0;
      canvas.setAttribute("role", "img");
      canvas.hidden = true;
      const status = doc.createElement("p");
      status.className = "u-hint";
      status.setAttribute("role", "status");
      const controls = doc.createElement("div");
      controls.className = "u-panorama__controls";
      controls.hidden = true;
      element.querySelector(".u-panorama__rooms").after(canvas, controls, status);
      let gl, program, texture, buffer, observer, resized;
      let disposed = false,
        lost = false,
        unavailable = false,
        generation = 0,
        selected = 0,
        yaw = 0,
        pitch = 0,
        pointer;
      const fallback = () => {
        unavailable = true;
        generation++;
        canvas.hidden = controls.hidden = true;
        delete element.dataset.uState;
        links.forEach((link) => link.removeAttribute("aria-current"));
        status.textContent = t("panorama.fallback");
      };
      const release = () => {
        if (!gl) return;
        gl.deleteTexture(texture);
        gl.deleteBuffer(buffer);
        gl.deleteProgram(program);
      };
      cleanups.push(() => {
        disposed = true;
        generation++;
        observer?.disconnect();
        resized?.disconnect();
        release();
        canvas.remove();
        controls.remove();
        status.remove();
        links.forEach((link) => link.removeAttribute("aria-current"));
        delete element.dataset.uState;
      });
      try {
        gl = canvas.getContext("webgl", { alpha: false, antialias: false });
        if (!gl) return fallback();
        const shader = (type, source) => {
          const item = gl.createShader(type);
          gl.shaderSource(item, source);
          gl.compileShader(item);
          if (!gl.getShaderParameter(item, gl.COMPILE_STATUS)) {
            gl.deleteShader(item);
            throw new Error("panorama shader");
          }
          return item;
        };
        const vertex = shader(
          gl.VERTEX_SHADER,
          "attribute vec2 p; varying vec2 v; void main(){v=p;gl_Position=vec4(p,0.,1.);}",
        );
        const fragment = shader(
          gl.FRAGMENT_SHADER,
          `precision mediump float;
      varying vec2 v; uniform sampler2D image; uniform vec2 angle; uniform float aspect;
      void main(){
        vec3 r=normalize(vec3(v.x*aspect*.7,v.y*.7,1.));
        float cp=cos(angle.y),sp=sin(angle.y),cy=cos(angle.x),sy=sin(angle.x);
        r=vec3(r.x,r.y*cp+r.z*sp,r.z*cp-r.y*sp);
        r=vec3(r.x*cy+r.z*sy,r.y,r.z*cy-r.x*sy);
        vec2 uv=vec2(fract(atan(r.x,r.z)/6.2831853+.5),.5-asin(clamp(r.y,-1.,1.))/3.14159265);
        gl_FragColor=texture2D(image,uv);
      }`,
        );
        program = gl.createProgram();
        gl.attachShader(program, vertex);
        gl.attachShader(program, fragment);
        gl.linkProgram(program);
        gl.deleteShader(vertex);
        gl.deleteShader(fragment);
        if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error("panorama program");
        gl.useProgram(program);
        buffer = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        gl.bufferData(
          gl.ARRAY_BUFFER,
          new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
          gl.STATIC_DRAW,
        );
        const position = gl.getAttribLocation(program, "p");
        gl.enableVertexAttribArray(position);
        gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
        texture = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      } catch {
        release();
        return fallback();
      }
      const draw = () => {
        if (disposed || lost || canvas.hidden) return;
        const box = canvas.getBoundingClientRect();
        const scale = Math.min(root.devicePixelRatio || 1, 2);
        canvas.width = Math.max(1, Math.round(box.width * scale));
        canvas.height = Math.max(1, Math.round(box.height * scale));
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.uniform2f(gl.getUniformLocation(program, "angle"), yaw, pitch);
        gl.uniform1f(gl.getUniformLocation(program, "aspect"), canvas.width / canvas.height);
        gl.drawArrays(gl.TRIANGLES, 0, 6);
      };
      const load = () => {
        if (disposed || lost || motion.matches) return;
        unavailable = false;
        const serial = ++generation;
        const image = new root.Image();
        status.textContent = t("panorama.loading");
        image.onload = guard("panorama", () => {
          if (disposed || lost || serial !== generation) return;
          try {
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, image);
            if (gl.getError() !== gl.NO_ERROR) return fallback();
            canvas.hidden = controls.hidden = false;
            element.dataset.uState = "interactive";
            canvas.setAttribute("aria-label", t("panorama.view", { room: links[selected].textContent.trim() }));
            links.forEach((link, at) =>
              at === selected ? link.setAttribute("aria-current", "true") : link.removeAttribute("aria-current"),
            );
            status.textContent = "";
            draw();
          } catch {
            fallback();
          }
        });
        image.onerror = guard("panorama", () => serial === generation && !disposed && fallback());
        image.src = rooms[selected].querySelector("img").src;
      };
      const pan = (x, y = 0) => {
        yaw = (yaw + x) % (Math.PI * 2);
        pitch = Math.max(-1.35, Math.min(1.35, pitch + y));
        draw();
      };
      for (const [key, action] of [
        ["left", () => pan(-0.2)],
        ["right", () => pan(0.2)],
        [
          "reset",
          () => {
            yaw = pitch = 0;
            draw();
          },
        ],
      ]) {
        const button = doc.createElement("button");
        button.type = "button";
        button.className = "u-button u-button--quiet";
        button.textContent = t(`panorama.${key}`);
        controls.append(button);
        listen(button, "click", action);
      }
      links.forEach((link, at) =>
        listen(link, "click", (event) => {
          if (
            unavailable ||
            lost ||
            motion.matches ||
            event.button ||
            event.metaKey ||
            event.ctrlKey ||
            event.shiftKey ||
            event.altKey
          )
            return;
          event.preventDefault();
          selected = at;
          yaw = pitch = 0;
          load();
        }),
      );
      listen(doc, "click", (event) => {
        if (
          event.defaultPrevented ||
          unavailable ||
          lost ||
          motion.matches ||
          event.button ||
          event.metaKey ||
          event.ctrlKey ||
          event.shiftKey ||
          event.altKey
        )
          return;
        const link = event.target.closest?.("a[href]");
        if (!link || element.contains(link)) return;
        const at = rooms.findIndex((room) => link.getAttribute("href") === `#${room.id}`);
        if (at < 0) return;
        event.preventDefault();
        selected = at;
        yaw = pitch = 0;
        load();
        element.scrollIntoView({ block: "start" });
      });
      listen(canvas, "keydown", (event) => {
        const actions = {
          ArrowLeft: () => pan(-0.15),
          ArrowRight: () => pan(0.15),
          ArrowUp: () => pan(0, 0.1),
          ArrowDown: () => pan(0, -0.1),
          Home: () => {
            yaw = pitch = 0;
            draw();
          },
        };
        if (actions[event.key]) {
          event.preventDefault();
          actions[event.key]();
        }
      });
      listen(canvas, "pointerdown", (event) => {
        if (event.button) return;
        pointer = { id: event.pointerId, x: event.clientX, y: event.clientY };
        canvas.setPointerCapture(event.pointerId);
      });
      listen(canvas, "pointermove", (event) => {
        if (!pointer || pointer.id !== event.pointerId) return;
        pan((pointer.x - event.clientX) * 0.005, (event.clientY - pointer.y) * 0.005);
        pointer.x = event.clientX;
        pointer.y = event.clientY;
      });
      for (const name of ["pointerup", "pointercancel", "lostpointercapture"])
        listen(canvas, name, () => {
          pointer = null;
        });
      listen(canvas, "webglcontextlost", (event) => {
        event.preventDefault();
        lost = true;
        fallback();
      });
      listen(motion, "change", () => (motion.matches ? fallback() : load()));
      observer = new root.MutationObserver(
        guard("panorama", (records) => {
          if (records.some((record) => record.target === rooms[selected].querySelector("img"))) load();
        }),
      );
      rooms.forEach((room) =>
        observer.observe(room.querySelector("img"), { attributes: true, attributeFilter: ["src"] }),
      );
      if (root.ResizeObserver) {
        resized = new root.ResizeObserver(guard("panorama", draw));
        resized.observe(canvas);
      } else listen(root, "resize", draw);
      load();
      element.dataset.uReady = "";
    });
  }
  {
    const anchored = !!root.CSS?.supports?.("position-area: block-end");
    let anchors = 0;
    const unplace = (floating) => {
      delete floating.dataset.uState;
      for (const name of ["top", "left", "position-anchor"]) floating.style.removeProperty(name);
    };
    function place(floating, anchor, tooltip, options = {}) {
      const { within, contain, edge = 8, center = tooltip, across = true, fit, measured } = options;
      const point = typeof anchor.getBoundingClientRect !== "function";
      const gap = point ? 0 : (options.gap ?? 4);
      if (anchored && !within && !point && !measured) {
        const name = anchor.style.getPropertyValue("anchor-name") || `--u-anchor-${++anchors}`;
        anchor.style.setProperty("anchor-name", name);
        floating.style.setProperty("position-anchor", name);
        return;
      }
      if (!within) {
        floating.dataset.uState = "placed";
        floating.style.left = "0px";
        if (point || measured) {
          floating.style.top = "0px";
          floating.style.removeProperty("position-anchor");
        }
      }
      if (fit) floating.style.maxBlockSize = "";
      const a = point
        ? {
            left: anchor.x,
            right: anchor.x,
            top: anchor.y - (anchor.gap || 0),
            bottom: anchor.y + (anchor.gap || 0),
          }
        : anchor.getBoundingClientRect();
      const f = floating.getBoundingClientRect();
      const origin = within?.getBoundingClientRect();
      const view = fit && root.visualViewport;
      const page = floating.ownerDocument.documentElement;
      const [dx, dy] = origin ? [origin.left + within.clientLeft, origin.top + within.clientTop] : [0, 0];
      const headerFloor = within
        ? 0
        : Math.max(
            0,
            ...[...floating.ownerDocument.querySelectorAll(".u-shell-header")].map((bar) => {
              const position = root.getComputedStyle(bar).position;
              return position === "sticky" || position === "fixed" ? bar.getBoundingClientRect().bottom : 0;
            }),
          );
      const [x0, y0, x1, y1] =
        contain && origin
          ? [dx, dy, dx + within.clientWidth, dy + within.clientHeight]
          : [
              0,
              Math.max(headerFloor, view ? view.offsetTop : 0),
              page.clientWidth,
              view ? view.offsetTop + view.height : root.innerHeight,
            ];
      const clamp = (value, size, low, high) => Math.max(low + edge, Math.min(value, high - edge - size));
      let height = f.height;
      let top;
      if (fit) {
        const room = [y1 - a.bottom - gap - edge, a.top - y0 - gap - edge];
        const up = f.height > room[0] && room[1] > room[0];
        const cap = up ? room[1] : Math.max(room[0], 120);
        floating.style.maxBlockSize = `${cap}px`;
        height = Math.min(f.height, cap);
        top = up ? a.top - gap - height : a.bottom + gap;
      } else {
        const below = a.bottom + gap;
        const above = a.top - gap - height;
        const fitsBelow = below + height <= y1 - edge;
        const fitsAbove = above >= y0 + edge;
        top = tooltip ? (fitsAbove || !fitsBelow ? above : below) : fitsBelow || !fitsAbove ? below : above;
      }
      const rtl = !point && root.getComputedStyle(anchor).direction === "rtl";
      const beside = a.left + f.width + edge <= x1 || a.left - f.width < edge ? a.left : a.left - f.width;
      const left = point ? beside : center ? a.left + (a.width - f.width) / 2 : rtl ? a.right - f.width : a.left;
      floating.style.top = `${clamp(top, height, y0, y1) - dy}px`;
      if (across) floating.style.left = `${clamp(left, f.width, x0, x1) - dx}px`;
    }
    api.place = place;
    register(
      "popover",
      ".u-popover[popover][id]",
      (pop, { scope, listen, cleanups }) => {
        if (typeof pop.showPopover !== "function") return;
        const doc = pop.ownerDocument;
        const openers = [...scope.querySelectorAll(`[popovertarget="${CSS.escape(pop.id)}"]`)];
        let opener = openers[0];
        for (const button of openers) listen(button, "click", () => (opener = button));
        const follow = () => {
          if (!opener || !pop.matches(":popover-open")) return;
          const box = opener.getBoundingClientRect();
          const covered = [...doc.querySelectorAll(".u-shell-header")].some((header) => {
            const position = root.getComputedStyle(header).position;
            const edge = header.getBoundingClientRect().bottom;
            return (position === "sticky" || position === "fixed") && edge > 0 && box.top < edge;
          });
          if (covered || box.bottom <= 0 || box.top >= root.innerHeight) return pop.hidePopover();
          place(pop, opener, false, { gap: 8, measured: true });
        };
        listen(
          pop,
          "beforetoggle",
          (event) => event.newState === "open" && opener && place(pop, opener, false, { gap: 8, measured: true }),
        );
        listen(pop, "toggle", (event) => (event.newState === "open" ? follow() : unplace(pop)));
        if (root.ResizeObserver) {
          const sized = new root.ResizeObserver(guard("popover", follow));
          sized.observe(pop);
          cleanups.push(() => sized.disconnect());
        }
        listen(root, "resize", follow);
        listen(doc, "scroll", follow, { capture: true, passive: true });
        const outside = (target) => !pop.contains(target) && !openers.some((button) => button.contains(target));
        let pressed = false;
        listen(doc, "pointerdown", (event) => (pressed = outside(event.target)));
        listen(doc, "pointerup", (event) => {
          if (pressed && outside(event.target) && pop.getAttribute("popover") !== "manual")
            root.setTimeout(
              guard("popover", () => pop.matches(":popover-open") && pop.hidePopover()),
              0,
            );
          pressed = false;
        });
        cleanups.push(() => {
          if (pop.matches(":popover-open")) pop.hidePopover();
          unplace(pop);
          delete pop.dataset.uReady;
        });
        pop.dataset.uReady = "";
      },
      unplace,
    );
    register("tooltip", ".u-tooltip[id]", (tip, { scope, listen, cleanups }) => {
      if (typeof tip.showPopover !== "function") return;
      const triggers = [...scope.querySelectorAll("[aria-describedby]")].filter((element) =>
        element.getAttribute("aria-describedby").split(/\s+/).includes(tip.id),
      );
      if (!triggers.length) return;
      const written = tip.getAttribute("popover");
      if (written === null) tip.setAttribute("popover", "manual");
      let timer;
      const open = () => tip.matches(":popover-open");
      const later = (fn, wait) => {
        root.clearTimeout(timer);
        timer = root.setTimeout(guard("tooltip", fn), wait);
      };
      const show = (trigger, wait) =>
        later(() => {
          if (!open()) tip.showPopover();
          place(tip, trigger, true);
        }, wait);
      const hide = (wait) =>
        later(() => {
          if (open()) tip.hidePopover();
          unplace(tip);
        }, wait);
      for (const trigger of triggers) {
        listen(trigger, "pointerenter", (event) => event.pointerType !== "touch" && show(trigger, 300));
        listen(trigger, "pointerleave", () => hide(100));
        listen(trigger, "focus", () => trigger.matches(":focus-visible") && show(trigger, 0));
        listen(trigger, "blur", () => hide(0));
      }
      listen(tip, "pointerenter", () => root.clearTimeout(timer));
      listen(tip, "pointerleave", () => hide(100));
      listen(tip.ownerDocument, "keydown", (event) => {
        if (event.key !== "Escape" || !open()) return;
        event.preventDefault();
        event.stopPropagation();
        hide(0);
      });
      cleanups.push(() => {
        root.clearTimeout(timer);
        if (open()) tip.hidePopover();
        unplace(tip);
        if (written === null) tip.removeAttribute("popover");
        delete tip.dataset.uReady;
      });
      tip.dataset.uReady = "";
    });
  }
  {
    strings({
      "review.applied": "Approved.",
      "review.rejected": "Rejected. Nothing was applied.",
      "review.undone": "Decision undone.",
      "review.applying": "Applying\u2026",
      "review.failed": "Could not complete that. Nothing changed. Try again.",
      "review.undoing": "Undoing\u2026",
      "review.undoFailed": "Could not undo that. The decision stands. Try again.",
    });
    register(
      "review",
      ".u-review",
      (bar, { options, listen, cleanups }) => {
        const t = translate(bar, options);
        const doc = bar.ownerDocument;
        const status = bar.querySelector(".u-review__status");
        if (status) status.tabIndex = -1;
        const say = (text, live = true) => {
          if (!status) return;
          status.setAttribute("aria-live", live ? "polite" : "off");
          status.textContent = text;
        };
        const fresh = () =>
          root.crypto?.randomUUID ? root.crypto.randomUUID() : `${Date.now()}-${Math.random()}`;
        let key = fresh();
        let stop = () => {};
        let timed = false;
        let gone = false;
        let pending = null; // restores the earlier state when dispose cuts a wait short
        const announce = (decision) => {
          const waits = [];
          const detail = { decision, key, waitUntil: (promise) => waits.push(Promise.resolve(promise)) };
          const go = bar.dispatchEvent(
            new CustomEvent("uniform:review", { bubbles: true, cancelable: true, detail }),
          );
          return go && waits;
        };
        const open = (handle, wait, settle) => {
          let left = wait;
          let since = 0;
          let timer = 0;
          const inside = (node) =>
            !!node &&
            (!!doc.querySelector(".u-toaster")?.contains(node) ||
              (bar.contains(node) && node.matches(":focus-visible")));
          const run = () => {
            since = Date.now();
            timer = root.setTimeout(guard("review", end), left);
          };
          const hold = () => {
            if (!timer) return;
            root.clearTimeout(timer);
            timer = 0;
            left -= Date.now() - since;
          };
          const into = (event) => inside(event.target) && hold();
          const out = (event) => !timer && !inside(event.relatedTarget) && run();
          function end() {
            root.clearTimeout(timer);
            doc.removeEventListener("focusin", into);
            doc.removeEventListener("focusout", out);
            stop = () => {};
            timed = true;
            handle.close();
            timed = false;
            settle();
          }
          doc.addEventListener("focusin", into);
          doc.addEventListener("focusout", out);
          stop = end;
          if (!inside(doc.activeElement)) run();
        };
        const apply = (decision, button, again) => {
          const rejected = decision === "reject";
          const text = rejected ? t("review.rejected") : t("review.applied");
          const during = again || (rejected || !api.toast ? text : bar.dataset.uApplied || text);
          const decided = rejected ? "rejected" : "approved";
          bar.dataset.uState = decided;
          if (!again) key = fresh();
          bar.removeAttribute("aria-busy");
          say(during, !api.toast);
          status?.focus({ preventScroll: true });
          if (!api.toast) return;
          let done = false;
          const settle = () => {
            if (done) return;
            done = true;
            if (bar.dataset.uState === decided) say(text, false);
          };
          const handle = api.toast(during, {
            timeout: 0,
            undo: () => {
              done = true;
              const waits = announce("undo");
              if (!waits) {
                done = false;
                return settle();
              }
              const finish = () => {
                key = fresh();
                bar.dataset.uState = "pending";
                bar.removeAttribute("aria-busy");
                say(t("review.undone"));
                button.focus();
              };
              if (!waits.length) return finish();
              bar.dataset.uState = "applying";
              bar.setAttribute("aria-busy", "true");
              say(t("review.undoing"));
              pending = () => {
                bar.dataset.uState = decided;
                bar.removeAttribute("aria-busy");
              };
              const mine = pending;
              Promise.all(waits).then(
                () => {
                  if (gone || pending !== mine) return;
                  pending = null;
                  finish();
                },
                () => {
                  if (gone || pending !== mine) return;
                  pending = null;
                  apply(decision, button, t("review.undoFailed"));
                },
              );
            },
            onclose: () => {
              stop();
              settle();
              if (!timed && (!doc.activeElement || doc.activeElement === doc.body))
                status?.focus({ preventScroll: true });
            },
          });
          open(handle, Number(bar.dataset.uUndo) || 10000, settle);
        };
        listen(bar, "click", (event) => {
          const button = event.target.closest?.("[data-u-review]");
          const state = bar.dataset.uState;
          if (
            !button ||
            !bar.contains(button) ||
            state === "approved" ||
            state === "rejected" ||
            state === "applying"
          )
            return;
          const decision = button.dataset.uReview;
          const waits = announce(decision);
          if (!waits || (decision !== "approve" && decision !== "reject")) return;
          if (!waits.length) return apply(decision, button);
          bar.dataset.uState = "applying";
          bar.setAttribute("aria-busy", "true");
          say(t("review.applying"));
          const mine = (pending = () => {
            bar.dataset.uState = "pending";
            bar.removeAttribute("aria-busy");
          });
          Promise.all(waits).then(
            () => {
              if (gone || pending !== mine) return;
              pending = null;
              apply(decision, button);
            },
            () => {
              if (gone || pending !== mine) return;
              pending = null;
              bar.dataset.uState = "pending";
              bar.removeAttribute("aria-busy");
              say(t("review.failed"));
              button.focus();
            },
          );
        });
        bar.dataset.uState ||= "pending";
        bar.dataset.uReady = "";
        cleanups.push(() => {
          gone = true;
          stop();
          pending?.();
          pending = null;
          delete bar.dataset.uReady;
        });
      },
      (bar) => {
        delete bar.dataset.uReady;
      },
    );
    register("provenance", ".u-provenance", (label, { options }) => {
      const locale = options.locale || label.closest("[lang]")?.lang || undefined;
      for (const time of label.querySelectorAll("time[datetime]")) {
        const date = new Date(time.getAttribute("datetime"));
        if (Number.isNaN(date.getTime())) continue;
        try {
          time.textContent = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }).format(
            date,
          );
        } catch {
          /* keep the markup's own text */
        }
      }
    });
  }
  {
    register(
      "search",
      ".u-search",
      (search, { listen, cleanups }) => {
        const input = search.querySelector(".u-search__input");
        const clear = search.querySelector(".u-search__clear");
        if (!input || !clear) return;
        const editable = () => !input.disabled && !input.readOnly;
        const sync = () => {
          clear.hidden = !input.value || !editable();
        };
        listen(input, "input", sync);
        listen(input, "change", sync);
        listen(clear, "click", () => {
          if (!editable()) return;
          input.value = "";
          input.dispatchEvent(new Event("input", { bubbles: true }));
          sync();
          input.focus();
        });
        listen(input, "keydown", (event) => {
          if (event.key !== "Escape" || !editable() || !input.value || input.getAttribute("role") === "combobox")
            return;
          event.preventDefault();
          clear.click();
        });
        let resetTimer;
        if (input.form)
          listen(input.form, "reset", (event) => {
            root.clearTimeout(resetTimer);
            resetTimer = root.setTimeout(() => {
              if (!event.defaultPrevented) sync();
            }, 0);
          });
        const observer = root.MutationObserver ? new root.MutationObserver(sync) : null;
        observer?.observe(input, { attributes: true, attributeFilter: ["disabled", "readonly"] });
        clear.disabled = false;
        sync();
        search.dataset.uReady = "";
        cleanups.push(() => {
          root.clearTimeout(resetTimer);
          observer?.disconnect();
          delete search.dataset.uReady;
          clear.disabled = true;
          clear.hidden = true;
        });
      },
      (search) => {
        delete search.dataset.uReady;
      },
    );
  }
  {
    strings({ "sheet.handle": "Expand sheet", "sheet.close": "Close" });
    const sheets = new WeakMap();
    const homes = new WeakMap();
    api.sheet = (panel, open = true) => sheets.get(panel)?.(open);
    register(
      "sheet",
      ".u-sheet[id]",
      (panel, { scope, options, listen, cleanups }) => {
        const doc = panel.ownerDocument;
        const win = doc.defaultView;
        const shell = doc.createElement("dialog");
        if (typeof shell.show !== "function") return;
        const t = translate(panel, options);
        const inline = panel.classList.contains("u-sheet--inline");
        const wide = win.matchMedia(`(min-width: ${panel.dataset.uSheetInlineFrom || "48em"})`);
        shell.className = "u-sheet__dialog";
        for (const name of ["aria-labelledby", "aria-label"])
          if (panel.hasAttribute(name)) shell.setAttribute(name, panel.getAttribute(name));
        const wrap = () => {
          if (shell.contains(panel)) return;
          if (inline) panel.replaceWith(shell);
          shell.append(panel);
        };
        const unwrap = () => {
          if (inline && shell.contains(panel)) shell.replaceWith(panel);
        };
        if (inline) {
          if (!wide.matches) wrap();
        } else {
          const home = doc.createComment("u-sheet");
          homes.set(panel, home);
          panel.replaceWith(home);
          wrap();
          doc.body.append(shell);
        }
        const SVG = "http://www.w3.org/2000/svg";
        const handle = doc.createElement("button");
        handle.type = "button";
        handle.className = "u-sheet__handle";
        handle.setAttribute("aria-label", t("sheet.handle"));
        handle.setAttribute("aria-expanded", "false");
        panel.prepend(handle);
        let made = null;
        const header = panel.querySelector(":scope > .u-overlay__header");
        if (!panel.querySelector(".u-sheet__close, .u-overlay__close")) {
          made = doc.createElement("button");
          made.type = "button";
          made.className = header
            ? "u-icon-button u-overlay__close"
            : "u-icon-button u-icon-button--overlay u-sheet__close";
          made.setAttribute("data-u-sheet-close", "");
          made.setAttribute("aria-label", t("sheet.close"));
          const icon = doc.createElementNS(SVG, "svg");
          const path = doc.createElementNS(SVG, "path");
          icon.setAttribute("viewBox", "0 0 24 24");
          icon.setAttribute("aria-hidden", "true");
          path.setAttribute("d", "M18 6L6 18M6 6l12 12");
          icon.append(path);
          made.append(icon);
          if (header) header.append(made);
          else handle.after(made);
        }
        const heading = doc.getElementById(panel.getAttribute("aria-labelledby") || "");
        const start = heading && panel.contains(heading) ? heading : panel;
        const madeFocusable = !start.hasAttribute("tabindex");
        if (madeFocusable) start.tabIndex = -1;
        const shut = new Set();
        let opener = null;
        let shown = false;
        let quiet = false;
        let settle = 0;
        let rest = 0;
        let active = false;
        let pendingBack = false;
        const keep = (node) => node.inert || node.matches("head, script, dialog, .u-toaster, .u-sheet__dialog");
        const shutDown = (node) => {
          if (keep(node)) return;
          if (node.querySelector("dialog")) return [...node.children].forEach(shutDown);
          node.inert = true;
          shut.add(node);
        };
        const trap = (on) => {
          shut.forEach((node) => (node.inert = false));
          shut.clear();
          if (on)
            for (let node = shell; node.parentElement && node !== doc.documentElement; node = node.parentElement)
              for (const other of node.parentElement.children) if (other !== node) shutDown(other);
        };
        const state = (value) => {
          panel.dataset.uState = value;
          handle.setAttribute("aria-expanded", String(value === "expanded"));
          trap(value === "expanded");
        };
        const plain = () => inline && wide.matches;
        const peekTop = () =>
          Math.max(0, panel.offsetTop - (parseFloat(win.getComputedStyle(shell, "::after").height) || 0));
        const rested = () => {
          if (wide.matches) return state("expanded");
          shell.scrollTop = rest = peekTop();
          state("peek");
        };
        const open = (from) => {
          if (inline) shown = true;
          if (shell.open || plain()) return;
          wrap();
          opener = from || doc.activeElement;
          active = true;
          shell.show();
          if (!inline && !pendingBack) win.history.pushState({ uSheet: panel.id }, "");
          rested();
          start.focus({ preventScroll: true });
          root.requestAnimationFrame(guard("sheet", () => shell.open && rested()));
        };
        const closed = (popped) => {
          if (!active || shell.open) return;
          active = false;
          root.clearTimeout(settle);
          trap(false);
          delete panel.dataset.uState;
          handle.setAttribute("aria-expanded", "false");
          if (quiet) return;
          if (!popped && !pendingBack && win.history.state?.uSheet === panel.id) {
            pendingBack = true;
            win.history.back();
          }
          if (opener?.isConnected) opener.focus({ preventScroll: true });
          panel.dispatchEvent(new CustomEvent("uniform:sheet-close", { bubbles: true }));
        };
        const close = (popped = false) => {
          if (inline) shown = false;
          if (shell.open) shell.close();
          closed(popped);
        };
        sheets.set(panel, (want) => (want ? open() : close()));
        listen(shell, "close", () => closed(false));
        listen(win, "popstate", () => {
          if (pendingBack) {
            pendingBack = false;
            if (shell.open) win.history.pushState({ uSheet: panel.id }, "");
            return;
          }
          if (!inline && shell.open && win.history.state?.uSheet !== panel.id) close(true);
        });
        listen(shell, "keydown", (event) => {
          if (event.key !== "Escape") return;
          event.preventDefault();
          close();
        });
        listen(shell, "click", (event) => {
          if (event.target === shell && wide.matches && !inline) close();
          if (event.target.closest?.("[data-u-sheet-close]")) close();
        });
        listen(shell, "scroll", () => {
          if (wide.matches || !shell.open || Math.abs(shell.scrollTop - rest) < 2) return;
          panel.dataset.uState = "dragging";
          root.clearTimeout(settle);
          settle = root.setTimeout(
            guard("sheet", () => {
              rest = shell.scrollTop;
              if (rest <= 1) return close();
              state(rest >= (peekTop() + panel.offsetTop) / 2 ? "expanded" : "peek");
            }),
            120,
          );
        });
        listen(handle, "click", () => {
          if (wide.matches || !shell.open) return;
          const expanded = panel.dataset.uState === "expanded";
          shell.scrollTo({
            top: expanded ? peekTop() : panel.offsetTop,
            behavior: root.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
          });
        });
        listen(wide, "change", () => {
          if (!inline) return shell.open && rested();
          if (wide.matches) {
            const was = shown;
            quiet = true;
            close();
            quiet = false;
            shown = was;
            unwrap();
          } else {
            wrap();
            if (shown) open();
          }
        });
        const openers = [...scope.querySelectorAll(`[data-u-sheet-open="${CSS.escape(panel.id)}"]`)];
        const closers = [...panel.querySelectorAll("[data-u-sheet-close]")];
        for (const button of openers)
          listen(button, "click", (event) => {
            event.preventDefault();
            open(button);
          });
        const hidden = [...openers, ...closers].filter((element) => element.hidden);
        hidden.forEach((element) => (element.hidden = false));
        cleanups.push(() => {
          close();
          trap(false);
          hidden.forEach((element) => (element.hidden = true));
          handle.remove();
          made?.remove();
          if (inline) unwrap();
          else homes.get(panel)?.replaceWith(panel);
          shell.remove();
          homes.delete(panel);
          if (madeFocusable) start.removeAttribute("tabindex");
          delete panel.dataset.uState;
          delete panel.dataset.uReady;
          sheets.delete(panel);
        });
        panel.dataset.uReady = "";
      },
      (panel) => {
        const shell = panel.parentElement;
        if (!shell?.matches(".u-sheet__dialog")) return;
        if (homes.has(panel)) homes.get(panel).replaceWith(panel);
        else shell.replaceWith(panel);
        shell.remove();
        panel.querySelector(".u-sheet__handle")?.remove();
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
    register(
      "tabs",
      ".u-tabs",
      (tabs, { listen, cleanups }) => {
        const panels = [...tabs.children].filter((child) => child.matches(".u-tabs__panel[id]"));
        if (!panels.length) return;
        const doc = tabs.ownerDocument;
        let list = tabs.querySelector(":scope > .u-tabs__list");
        const built = !list;
        if (built) {
          list = doc.createElement("div");
          list.className = "u-tabs__list";
          tabs.prepend(list);
        }
        const addedOverflow = !list.classList.contains("u-overflow");
        list.classList.add("u-overflow");
        cleanups.push(() => {
          if (addedOverflow) list.classList.remove("u-overflow");
        });
        list.setAttribute("role", "tablist");
        const label = tabs.dataset.uTabsLabel;
        if (label && !list.hasAttribute("aria-label")) list.setAttribute("aria-label", label);
        const buttons = panels.map((panel) => {
          const tab = doc.createElement("button");
          tab.type = "button";
          tab.className = "u-tabs__tab";
          tab.id = `${panel.id}-tab`;
          tab.setAttribute("role", "tab");
          tab.setAttribute("aria-controls", panel.id);
          tab.textContent =
            panel.dataset.uTabLabel || panel.querySelector(".u-tabs__heading")?.textContent.trim() || panel.id;
          panel.setAttribute("role", "tabpanel");
          panel.setAttribute("aria-labelledby", tab.id);
          panel.tabIndex = 0;
          list.append(tab);
          return tab;
        });
        const select = (index, focus) => {
          buttons.forEach((tab, i) => {
            const on = i === index;
            tab.setAttribute("aria-selected", String(on));
            tab.tabIndex = on ? 0 : -1;
            panels[i].hidden = !on;
          });
          if (focus) {
            buttons[index].focus();
            buttons[index].scrollIntoView?.({ block: "nearest", inline: "nearest" });
          }
          return index;
        };
        const targeted = () => {
          let id = "";
          try {
            id = decodeURIComponent(doc.defaultView?.location.hash.slice(1) || "");
          } catch {}
          const target = id && doc.getElementById(id);
          return target ? panels.findIndex((panel) => panel.contains(target)) : -1;
        };
        let current = targeted();
        if (current < 0)
          current = Math.max(
            0,
            panels.findIndex((panel) => panel.hasAttribute("data-u-selected")),
          );
        select(current, false);
        const change = (index, focus) => {
          if (index === current) return focus && buttons[index].focus();
          current = select(index, focus);
          tabs.dispatchEvent(
            new CustomEvent("uniform:tab-change", { bubbles: true, detail: { index, id: panels[index].id } }),
          );
        };
        if (doc.defaultView)
          listen(doc.defaultView, "hashchange", () => {
            const index = targeted();
            if (index >= 0) change(index, false);
          });
        listen(list, "click", (event) => {
          const index = buttons.indexOf(event.target.closest?.(".u-tabs__tab"));
          if (index >= 0) change(index, true);
        });
        listen(list, "keydown", (event) => {
          if (event.altKey || event.ctrlKey || event.metaKey) return;
          const rtl = root.getComputedStyle(list).direction === "rtl";
          const step = { ArrowRight: rtl ? -1 : 1, ArrowLeft: rtl ? 1 : -1 }[event.key];
          const last = buttons.length - 1;
          const index =
            event.key === "Home"
              ? 0
              : event.key === "End"
                ? last
                : step
                  ? (current + step + last + 1) % (last + 1)
                  : -1;
          if (index < 0) return;
          event.preventDefault();
          change(index, true);
        });
        cleanups.push(() => {
          buttons.forEach((tab) => tab.remove());
          if (built) list.remove();
          else list.removeAttribute("role");
          for (const panel of panels) {
            panel.hidden = false;
            panel.removeAttribute("role");
            panel.removeAttribute("aria-labelledby");
            panel.removeAttribute("tabindex");
          }
          delete tabs.dataset.uReady;
        });
        tabs.dataset.uReady = "";
      },
      (tabs) => {
        tabs.querySelectorAll(":scope > .u-tabs__list > .u-tabs__tab").forEach((tab) => tab.remove());
        for (const panel of tabs.querySelectorAll(":scope > .u-tabs__panel")) panel.hidden = false;
      },
    );
  }
  {
    strings({ "toast.undo": "Undo", "toast.close": "Dismiss" });
    const toasts = [];
    let placedNear = null;
    const shown = (element) => !!element.getClientRects().length;
    function anchorOf(near) {
      for (let node = near; node; node = node.parentElement) if (node.isConnected && shown(node)) return node;
      return null;
    }
    function floor(region) {
      const doc = region.ownerDocument;
      let top = 0;
      for (const bar of doc.querySelectorAll(".u-shell-header")) {
        const position = root.getComputedStyle(bar).position;
        if (position === "sticky" || position === "fixed")
          top = Math.max(top, bar.getBoundingClientRect().bottom);
      }
      const offset = parseFloat(root.getComputedStyle(region).getPropertyValue("--u-overlay-offset-block-start"));
      return Math.max(16, top + 8, offset + 8 || 0);
    }
    const FOCUSABLE = "a[href],button,input,select,textarea,summary,[tabindex]";
    function place(region) {
      const doc = region.ownerDocument;
      const near = anchorOf(placedNear);
      if (!near || !root.matchMedia?.("(min-width: 40em)").matches) {
        delete region.dataset.uState;
        region.style.removeProperty("top");
        region.style.removeProperty("left");
        if (region.dataset.uToastPlacement?.startsWith("top-")) region.style.top = `${floor(region)}px`;
        return;
      }
      region.dataset.uState = "placed";
      const box = near.getBoundingClientRect();
      const height = root.visualViewport?.height ?? root.innerHeight;
      const width = Math.min(448, doc.documentElement.clientWidth - 32);
      const stack = region.getBoundingClientRect().height;
      const below = box.bottom + 8;
      const above = box.top - 8 - stack;
      const least = floor(region);
      const top = below + stack <= height - 16 ? below : above >= least ? above : height - 16 - stack;
      region.style.top = `${Math.max(least, top)}px`;
      const start = root.getComputedStyle(near).direction === "rtl" ? box.right - width : box.left;
      region.style.left = `${Math.max(16, Math.min(start, doc.documentElement.clientWidth - 16 - width))}px`;
    }
    function host(region) {
      const doc = region.ownerDocument;
      const modal = [...doc.querySelectorAll("dialog[open]")].filter((d) => d.matches(":modal")).pop();
      const home = modal || doc.body;
      if (region.parentElement === home) return;
      home.append(region);
      if (modal)
        modal.addEventListener(
          "close",
          guard("toast", () => {
            doc.body.append(region);
            place(region);
          }),
          { once: true },
        );
    }
    function toaster(doc) {
      let region = doc.querySelector(".u-toaster");
      if (!region) {
        region = doc.createElement("div");
        region.className = "u-toaster";
        doc.body.append(region);
      }
      if (region.dataset.uReady == null) {
        region.setAttribute("role", "status");
        region.setAttribute("aria-live", "polite");
        const hold = (on) => () => toasts.forEach((item) => (on ? item.hold() : item.run()));
        for (const [event, on] of [
          ["pointerenter", true],
          ["pointerleave", false],
          ["focusin", true],
          ["focusout", false],
        ])
          region.addEventListener(event, guard("toast", hold(on)));
        const follow = guard("toast", () => region.dataset.uState === "placed" && place(region));
        root.addEventListener("scroll", follow, { passive: true });
        root.addEventListener("resize", follow, { passive: true });
        region.dataset.uReady = "";
      }
      return region;
    }
    function toast(message, options = {}) {
      const near = options.near;
      const doc = near?.ownerDocument || root.document;
      const fresh = !doc.querySelector(".u-toaster");
      const region = toaster(doc);
      const placements = [
        "bottom-start",
        "bottom-center",
        "bottom-end",
        "top-start",
        "top-center",
        "top-end",
        "near",
      ];
      const placement = options.placement ?? region.dataset.uToastPlacement ?? "bottom-center";
      if (!placements.includes(placement)) throw new TypeError("Invalid toast placement");
      region.dataset.uToastPlacement = placement;
      placedNear = placement === "near" ? near || null : null;
      const t = translate(near || region, options);
      const item = doc.createElement("div");
      item.className = "u-toast";
      const text = doc.createElement("p");
      text.className = "u-toast__message";
      text.textContent = String(message);
      item.append(text);
      const button = (label, className, run) => {
        const element = doc.createElement("button");
        element.type = "button";
        element.className = className === "u-toast__close" ? "u-icon-button u-toast__close" : className;
        element.addEventListener(
          "click",
          guard("toast", () => {
            close();
            run?.();
          }),
        );
        if (className === "u-toast__close") {
          element.setAttribute("aria-label", label);
          const SVG = "http://www.w3.org/2000/svg";
          const icon = doc.createElementNS(SVG, "svg");
          const path = doc.createElementNS(SVG, "path");
          icon.setAttribute("viewBox", "0 0 24 24");
          icon.setAttribute("aria-hidden", "true");
          path.setAttribute("d", "M18 6L6 18M6 6l12 12");
          icon.append(path);
          element.append(icon);
        } else element.textContent = label;
        item.append(element);
      };
      const run = options.undo || options.action?.run;
      if (options.undo) button(t("toast.undo"), "u-button u-button--quiet", options.undo);
      else if (options.action)
        button(String(options.action.label), "u-button u-button--quiet", options.action.run);
      button(t("toast.close"), "u-toast__close");
      const wait = options.timeout ?? (run ? 0 : 6000);
      let timer = 0;
      const entry = {
        hold: () => root.clearTimeout(timer),
        run: () => {
          root.clearTimeout(timer);
          if (wait > 0) timer = root.setTimeout(guard("toast", close), wait);
        },
      };
      function close() {
        root.clearTimeout(timer);
        const at = toasts.indexOf(entry);
        if (at < 0) return;
        toasts.splice(at, 1);
        const focused = item.contains(doc.activeElement);
        item.remove();
        place(region);
        if (focused) {
          let back = near;
          while (back && !(shown(back) && back.matches(FOCUSABLE))) back = back.parentElement;
          (back || doc.body).focus?.({ preventScroll: true });
        }
        options.onclose?.();
      }
      entry.close = close;
      toasts.push(entry);
      while (toasts.length > 3) toasts[0].close();

      const show = () => {
        if (!toasts.includes(entry)) return;
        host(region);
        region.append(item);
        place(region);
        if (region.matches(":hover") || region.contains(doc.activeElement)) entry.hold();
        else entry.run();
      };
      if (fresh) root.setTimeout(guard("toast", show), 100);
      else show();
      return { close };
    }
    api.toast = toast;
    register("toast", ".u-toaster", (region) => toaster(region.ownerDocument));
  }
  {
    strings({
      "tour.loading": "Loading the tour\u2026",
      "tour.offline": "You are offline. Connect to load the tour, or use the link below later.",
      "tour.slow": "The tour is taking a while. You can also open it with the link below.",
      "tour.title": "Tour",
    });
    register("tour", ".u-tour", (tour, { options, listen, cleanups }) => {
      const link = tour.querySelector("a[data-u-tour]");
      const frame = tour.querySelector(".u-tour__frame");
      if (!link || !frame) return;
      let url;
      try {
        url = new URL(link.dataset.uTour, link.baseURI);
      } catch {
        return;
      }
      if (!/^https?:$/.test(url.protocol)) return;
      const t = translate(tour, options);
      const doc = tour.ownerDocument;
      const status = doc.createElement("p");
      status.className = "u-tour__status";
      status.setAttribute("role", "status");
      frame.after(status);
      let iframe = null;
      let slow;
      const say = (state, key) => {
        if (state) tour.dataset.uState = state;
        else delete tour.dataset.uState;
        status.textContent = key ? t(key) : "";
      };
      listen(link, "click", (event) => {
        if (event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        if (iframe) return;
        if (root.navigator.onLine === false) return say("offline", "tour.offline");
        say("loading", "tour.loading");
        iframe = doc.createElement("iframe");
        iframe.title = link.dataset.uTourTitle || t("tour.title");
        iframe.allow = "fullscreen; xr-spatial-tracking; accelerometer; gyroscope";
        iframe.allowFullscreen = true;
        iframe.referrerPolicy = "strict-origin-when-cross-origin";
        iframe.addEventListener(
          "load",
          guard("tour", () => {
            clearTimeout(slow);
            say("", "");
            link.hidden = true;
            tour.dispatchEvent(
              new CustomEvent("uniform:tour-load", { bubbles: true, detail: { src: url.href } }),
            );
          }),
          { once: true },
        );
        iframe.src = url.href;
        frame.append(iframe);
        iframe.focus();
        slow = setTimeout(
          guard("tour", () => tour.dataset.uState === "loading" && say("loading", "tour.slow")),
          20000,
        );
      });
      listen(root, "online", () => tour.dataset.uState === "offline" && say("", ""));
      cleanups.push(() => {
        clearTimeout(slow);
        iframe?.remove();
        status.remove();
        link.hidden = false;
        delete tour.dataset.uState;
      });
      tour.dataset.uReady = "";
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
    const steppers = new WeakMap();
    api.validateStep = (form, event) => steppers.get(form)?.step(event);
    api.resetStep = (form) => steppers.get(form)?.reset();
    register(
      "validation",
      "form[data-u-validate], form[data-u-stepper]",
      (form, { options, listen, cleanups }) => {
        const stepped = form.matches("[data-u-stepper]");
        const scope = () => (stepped && form.querySelector("[data-u-step]:not([hidden])")) || form;
        const t = translate(form, options);
        const doc = form.ownerDocument;
        const n = ++validations;
        const make = (tag, className) => {
          const el = doc.createElement(tag);
          el.className = className;
          return el;
        };
        const status =
          form.querySelector(".u-form-footer [role='status']") ||
          [...form.querySelectorAll("[role='status']")].find((el) => !el.closest(".u-field, .u-file-row"));
        const key = form.querySelector("input[type='hidden'][data-u-attempt-key]");
        const newKey = () =>
          root.crypto?.randomUUID?.() || `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;

        const fields = () =>
          [...form.elements].filter(
            (el) =>
              el.willValidate &&
              scope().contains(el) &&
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
          if (message) error.removeAttribute("data-u-state");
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
          gone = false,
          attempts = 0,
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
        const submit = (event, last = true) => {
          try {
            return run(event, last);
          } catch (error) {
            event.preventDefault();
            throw error;
          }
        };
        const run = (event, last) => {
          if (busy) return (event.preventDefault(), "invalid");
          submitted = true;
          for (const el of fields()) mark(el, check(el));
          update();
          if (errors.size) {
            event.preventDefault();
            summary.focus();
            return "invalid";
          }
          if (!last) return (event.preventDefault(), "next");
          const waits = [];
          const hook = (promise) => waits.push(Promise.resolve(promise));
          form.dispatchEvent(
            new CustomEvent("uniform:submit", {
              bubbles: true,
              detail: { key: key?.value, waitUntil: hook, wait: hook },
            }),
          );
          setBusy(true, event.submitter || form.querySelector("[type='submit']"));
          if (!waits.length) return "sent";
          event.preventDefault();
          const attempt = ++attempts;
          const live = () => !gone && attempt === attempts && busy;
          Promise.all(waits).then(
            () => {
              if (!live()) return;
              setBusy(false);
              if (key) key.value = newKey();
            },
            (error) => {
              if (!live()) return;
              setBusy(false);
              if (status) status.textContent = t("validation.failed");
              form.dispatchEvent(new CustomEvent("uniform:submit-error", { bubbles: true, detail: { error } }));
            },
          );
          return "sent";
        };
        if (stepped) {
          steppers.set(form, {
            step: (event) => {
              const steps = form.querySelectorAll("[data-u-step]");
              return submit(event, scope() === steps[steps.length - 1]);
            },
            reset: () => {
              submitted = false;
              for (const el of [...errors.keys()]) mark(el, "");
              update();
            },
          });
          cleanups.push(() => steppers.delete(form));
        } else listen(form, "submit", (event) => submit(event));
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
          gone = true;
          if (busy) setBusy(false);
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
        if (!stepped) {
          form.noValidate = true;
          form.dataset.uReady = "";
        }
      },
    );
  }
  function mount(scope = document, options = {}) {
    if (mounted.has(scope)) return mounted.get(scope)[1];
    const cleanups = [];
    const listen = (target, event, fn, listenerOptions) => {
      const handler = guard("interactions", fn);
      target.addEventListener(event, handler, listenerOptions);
      cleanups.push(() => target.removeEventListener(event, handler, listenerOptions));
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
