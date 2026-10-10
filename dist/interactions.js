// Optional, dependency-free enhancements. No networking or automatic mounting on import.
(function (root) {
  const mounted = new WeakMap();
  const progressAnimations = new WeakMap();
  function setProgress(meter, value) {
    if (meter?.tagName !== "PROGRESS") throw new TypeError("Expected a native progress element");
    const number = Number(value);
    if (!Number.isFinite(number)) throw new TypeError("Progress value must be finite");
    const target = Math.min(meter.max, Math.max(0, number));
    const previous = progressAnimations.get(meter);
    if (previous) root.cancelAnimationFrame(previous.frame);
    progressAnimations.delete(meter);
    // Announce the new value immediately while the visual fill catches up.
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
  function mount(scope = document) {
    if (mounted.has(scope)) return mounted.get(scope);
    const cleanups = [];
    const listen = (target, event, fn) => {
      target.addEventListener(event, fn);
      cleanups.push(() => target.removeEventListener(event, fn));
    };
    for (const bar of scope.querySelectorAll('.u-progress[role="progressbar"]')) {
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
        const observer = new root.MutationObserver(update);
        observer.observe(bar, {
          attributes: true,
          attributeFilter: ["aria-valuenow", "aria-valuemin", "aria-valuemax"],
        });
        cleanups.push(() => observer.disconnect());
      }
    }
    for (const slider of scope.querySelectorAll('input.u-slider[type="range"]')) {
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
    }
    // On phones a photo viewer is a sheet on CSS scroll snap: the browser's own scroll physics drag it,
    // coast it and spring it back. The script only places it when it opens and closes it once it has
    // settled on the dismissed snap position.
    for (const dialog of scope.querySelectorAll("dialog.u-viewer")) {
      const panel = dialog.querySelector(".u-viewer__content");
      if (!panel || !root.MutationObserver) continue;
      let armed = false;
      let timer;
      const place = () => {
        if (!dialog.open || !root.matchMedia("(max-width: 700px)").matches) return;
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
      const observer = new root.MutationObserver(place);
      observer.observe(dialog, { attributes: true, attributeFilter: ["open"] });
      listen(dialog, "scroll", () => {
        clearTimeout(timer);
        if (armed) timer = setTimeout(settle, 120);
      });
      listen(dialog, "close", () => {
        armed = false;
        clearTimeout(timer);
      });
      cleanups.push(() => {
        observer.disconnect();
        clearTimeout(timer);
      });
    }
    for (const trigger of scope.querySelectorAll("[data-u-dialog-open]")) {
      const dialog = scope.querySelector(`#${CSS.escape(trigger.dataset.uDialogOpen)}`);
      if (!dialog || typeof dialog.showModal !== "function") continue;
      trigger.hidden = false;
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
    }
    for (const close of scope.querySelectorAll("[data-u-dialog-close]"))
      listen(close, "click", () => close.closest("dialog")?.close(close.dataset.uDialogClose || "cancelled"));
    for (const field of scope.querySelectorAll("[data-u-file]")) {
      const ids = (field.getAttribute("aria-describedby") || "").split(/\s+/);
      const output = ids
        .map((id) => scope.querySelector(`#${CSS.escape(id)}`))
        .find((el) => el?.getAttribute("role") === "status");
      if (!output) continue;
      listen(field, "change", () => {
        const file = field.files?.[0];
        const valid =
          !file ||
          (/\.pdf$/i.test(file.name) &&
            (!file.type || file.type === "application/pdf") &&
            file.size <= 5 * 1024 * 1024);
        field.setAttribute("aria-invalid", String(!valid));
        field.setCustomValidity(valid ? "" : "Choose a PDF no larger than 5 MiB.");
        output.textContent = !file
          ? "No file selected."
          : valid
            ? `${file.name} · ${(file.size / 1024).toFixed(1)} KiB · Selected locally, not uploaded`
            : "Choose a PDF no larger than 5 MiB. File contents have not been validated.";
      });
    }
    for (const form of scope.querySelectorAll("[data-u-stepper]")) {
      const steps = [...form.querySelectorAll("[data-u-step]")];
      const next = form.querySelector("[data-u-next]"),
        back = form.querySelector("[data-u-back]");
      const counter = form.querySelector("[data-u-step-count]");
      const markers = [...form.querySelectorAll("[data-u-step-list] li")];
      if (!steps.length || !next || !back || !counter) continue;
      const status = form.querySelector("[role=status]");
      let index = 0,
        working;
      const busy = (on) => {
        working = on;
        next.setAttribute("aria-busy", on);
        next.setAttribute("aria-disabled", on);
        if (status) status.textContent = on ? next.dataset.uBusy : "";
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
        next.textContent = index === steps.length - 1 ? next.dataset.uFinalLabel || "Finish" : "Continue";
        counter.textContent = `Step ${index + 1} of ${steps.length}`;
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
          Promise.resolve(wait).finally(() => busy(false));
        }
      });
      show(false);
      form.noValidate = true;
      for (const el of form.querySelectorAll("[data-u-needs-js]")) el.disabled = false;
      form.dataset.uReady = "";
    }
    for (const collection of scope.querySelectorAll("[data-u-collection]")) {
      const search = collection.querySelector("[data-u-search]");
      const filter = collection.querySelector("[data-u-filter]");
      const clear = collection.querySelector("[data-u-clear]");
      const count = collection.querySelector("[data-u-count]");
      const empty = collection.querySelector("[data-u-empty]");
      const results = collection.querySelector("[data-u-results]");
      const rows = [...collection.querySelectorAll("[data-u-row]")];
      const sort = collection.querySelector("[data-u-sort]");
      if (!search || !filter || !clear || !count || !empty || !results) continue;
      const update = () => {
        const query = search.value.trim().toLocaleLowerCase();
        let matches = 0;
        for (const row of rows) {
          const title = row.querySelector("th")?.textContent || "";
          row.hidden = !(
            title.toLocaleLowerCase().includes(query) &&
            (filter.value === "all" || row.dataset.uState === filter.value)
          );
          if (!row.hidden) matches++;
        }
        count.textContent = `${matches} record${matches === 1 ? "" : "s"}`;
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
                ) * (ascending ? 1 : -1),
            )
            .forEach((row) => row.parentElement.append(row));
          count.textContent = `${rows.filter((row) => !row.hidden).length} records, sorted ${ascending ? "ascending" : "descending"}`;
        });
      update();
    }
    const dispose = () => {
      cleanups.forEach((fn) => fn());
      mounted.delete(scope);
    };
    mounted.set(scope, dispose);
    return dispose;
  }
  root.UniformInteractions = Object.freeze({ mount, setProgress });
})(globalThis);
