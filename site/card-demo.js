// Docs-only composition. The card and component demos remain static CSS/HTML; this is a local, non-persistent stage controller.
import "./copy.js";
import { mountToastExample } from "./toast-example.js";

const sourceRows = new WeakMap();
const sourceNodes = new WeakMap();

for (const demo of document.querySelectorAll("[data-card-demo]")) {
  const choices = [...demo.querySelectorAll('input[name="card-demo-state"]')];
  const stage = demo.querySelector("#card-demo-preview");
  const caption = demo.querySelector("#card-demo-caption");
  const code = demo.querySelector("#card-demo-code");
  let source;
  function show(key = choices.find((radio) => radio.checked).value) {
    const preview = demo.querySelector(`template[data-card-preview="${key}"]`);
    const raw = demo.querySelector(`template[data-card-source="${key}"]`);
    source = raw.content.textContent.trim();
    stage.replaceChildren(preview.content.cloneNode(true));
    code.textContent = source;
    caption.textContent = preview.dataset.note;
  }
  choices.forEach((radio) =>
    radio.addEventListener("change", () => {
      if (!radio.checked) return;
      show(radio.value);
      radio.closest("label").scrollIntoView({ block: "nearest", inline: "nearest" });
    }),
  );
  stage.addEventListener("click", (event) => {
    const save = event.target.closest(".u-card__action[aria-pressed]");
    if (!save) return;
    const pressed = save.getAttribute("aria-pressed") !== "true";
    save.setAttribute("aria-pressed", String(pressed));
    source = source.replace(/aria-pressed="(?:true|false)"/, `aria-pressed="${pressed}"`);
    code.textContent = source;
    const message = pressed ? "Saved in this preview only." : "Removed from this preview’s saved listings.";
    caption.textContent = `${message} Your application supplies persistence.`;
  });
  show();
  demo.querySelector(".dp-card-control").hidden = false;
}

function syncSourceFromStage(stage, rawTemplate) {
  const authored = sourceNodes.get(stage);
  if (authored) {
    // Sheets move into body-level dialogs. Retain only authored node references,
    // so their current values export without generated handles or overlay chrome.
    stage = { querySelectorAll: (selector) => authored.filter((node) => node.matches(selector)) };
  }
  const clone = document.createElement("div");
  clone.innerHTML = rawTemplate.content.textContent.trim();
  // Files cannot be restored from HTML. Keep their authored empty state and its
  // associated messages instead of exporting a filename or rejected-file error.
  const fileIds = new Set();
  for (const field of clone.querySelectorAll('input[type="file"]')) {
    if (field.id) {
      fileIds.add(field.id);
      fileIds.add(`${field.id}-error`);
    }
    for (const id of (field.getAttribute("aria-describedby") || "").split(/\s+/)) {
      if (id) fileIds.add(id);
    }
  }

  const liveBodies = [...stage.querySelectorAll("table[data-u-sortable] > tbody")];
  const cloneBodies = [...clone.querySelectorAll("table[data-u-sortable] > tbody")];
  liveBodies.forEach((body, index) => {
    const target = cloneBodies[index];
    if (!target) return;
    const originalRows = [...target.rows];
    const ordered = [...body.rows].map((row) => originalRows[sourceRows.get(row)]);
    if (ordered.every(Boolean) && ordered.length === originalRows.length) target.replaceChildren(...ordered);
  });

  const liveForms = [...stage.querySelectorAll("form")];
  const cloneForms = [...clone.querySelectorAll("form")];
  liveForms.forEach((form, i) => {
    const targetForm = cloneForms[i];
    if (!targetForm) return;
    const liveSummary = form.querySelector("[data-u-error-summary]");
    let cloneSummary = targetForm.querySelector("[data-u-error-summary]");
    if (liveSummary && !liveSummary.hidden) {
      if (!cloneSummary) {
        cloneSummary = liveSummary.cloneNode(true);
        targetForm.prepend(cloneSummary);
      } else {
        cloneSummary.hidden = false;
        cloneSummary.innerHTML = liveSummary.innerHTML;
      }
    } else if (cloneSummary) {
      if (liveSummary) {
        cloneSummary.toggleAttribute("hidden", liveSummary.hidden);
        cloneSummary.innerHTML = liveSummary.innerHTML;
      } else {
        cloneSummary.hidden = true;
      }
    }
    if (cloneSummary && fileIds.size) {
      for (const link of cloneSummary.querySelectorAll('a[href^="#"]')) {
        if (fileIds.has(link.getAttribute("href").slice(1))) link.closest("li")?.remove();
      }
      if (!cloneSummary.querySelector("a[href]")) cloneSummary.hidden = true;
    }
  });

  const livePressed = [...stage.querySelectorAll("[aria-pressed]")];
  const clonePressed = [...clone.querySelectorAll("[aria-pressed]")];
  livePressed.forEach((el, i) => {
    if (clonePressed[i]) clonePressed[i].setAttribute("aria-pressed", el.getAttribute("aria-pressed"));
  });

  const liveButtons = [...stage.querySelectorAll("button")];
  const cloneButtons = [...clone.querySelectorAll("button")];
  liveButtons.forEach((el, i) => {
    const target = cloneButtons[i];
    if (!target) return;
    for (const attr of ["aria-busy", "aria-disabled", "aria-describedby"]) {
      if (el.hasAttribute(attr)) target.setAttribute(attr, el.getAttribute(attr));
      else target.removeAttribute(attr);
    }
    target.toggleAttribute("disabled", el.disabled);
  });

  const liveFieldsets = [...stage.querySelectorAll("fieldset")];
  const cloneFieldsets = [...clone.querySelectorAll("fieldset")];
  liveFieldsets.forEach((el, i) => {
    const target = cloneFieldsets[i];
    if (!target) return;
    if (el.hasAttribute("aria-describedby")) {
      target.setAttribute("aria-describedby", el.getAttribute("aria-describedby"));
    } else {
      target.removeAttribute("aria-describedby");
    }
  });

  const liveInputs = [...stage.querySelectorAll("input, select, textarea")];
  const cloneInputs = [...clone.querySelectorAll("input, select, textarea")];
  liveInputs.forEach((el, i) => {
    const target = cloneInputs[i];
    if (!target) return;
    if (el.type === "file") return;
    if (el.tagName === "SELECT") {
      [...el.options].forEach((opt, idx) => {
        if (target.options[idx]) target.options[idx].toggleAttribute("selected", opt.selected);
      });
    } else if (el.tagName === "TEXTAREA") {
      target.textContent = el.value;
      target.removeAttribute("value");
    } else if (el.type === "checkbox" || el.type === "radio") {
      target.toggleAttribute("checked", el.checked);
    } else if (el.type !== "file") {
      if (el.value) target.setAttribute("value", el.value);
      else target.removeAttribute("value");
    }
    for (const attr of ["aria-invalid", "aria-describedby"]) {
      if (el.hasAttribute(attr)) target.setAttribute(attr, el.getAttribute(attr));
      else target.removeAttribute(attr);
    }
    target.toggleAttribute("disabled", el.disabled);
    if (el.tagName === "INPUT" || el.tagName === "TEXTAREA") {
      target.toggleAttribute("readonly", el.readOnly === true);
    } else target.removeAttribute("readonly");
  });

  const liveErrors = [...stage.querySelectorAll(".u-field__error")];
  const cloneErrors = [...clone.querySelectorAll(".u-field__error")];
  liveErrors.forEach((el, i) => {
    const target = (el.id && clone.querySelector(`#${CSS.escape(el.id)}`)) || cloneErrors[i];
    if (!target) return;
    if (fileIds.has(target.id)) return;
    target.toggleAttribute("hidden", el.hidden);
  });

  const liveOutputs = [...stage.querySelectorAll("output")];
  const cloneOutputs = [...clone.querySelectorAll("output")];
  liveOutputs.forEach((el, i) => {
    if (cloneOutputs[i]) cloneOutputs[i].textContent = el.textContent;
  });

  const liveStatus = [...stage.querySelectorAll('[role="status"]:not(.u-toaster)')];
  const cloneStatus = [...clone.querySelectorAll('[role="status"]:not(.u-toaster)')];
  liveStatus.forEach((el, i) => {
    if (!cloneStatus[i]) return;
    if (fileIds.has(cloneStatus[i].id)) return;
    cloneStatus[i].textContent = el.textContent;
    if (el.hasAttribute("data-u-state")) {
      cloneStatus[i].setAttribute("data-u-state", el.getAttribute("data-u-state"));
    } else {
      cloneStatus[i].removeAttribute("data-u-state");
    }
  });

  const liveReviews = [...stage.querySelectorAll(".u-review")];
  const cloneReviews = [...clone.querySelectorAll(".u-review")];
  liveReviews.forEach((el, i) => {
    if (cloneReviews[i] && el.hasAttribute("data-u-state")) {
      const state = el.getAttribute("data-u-state");
      cloneReviews[i].setAttribute("data-u-state", state);
      if (state === "approved" || state === "rejected") {
        const targetStatus = cloneReviews[i].querySelector(".u-review__status");
        if (targetStatus) {
          targetStatus.textContent =
            state === "approved"
              ? "Approved in this preview."
              : "Rejected in this preview. Nothing was published.";
        }
      }
    }
  });

  const livePanels = [...stage.querySelectorAll(".u-tabs__panel")];
  const clonePanels = [...clone.querySelectorAll(".u-tabs__panel")];
  livePanels.forEach((panel, index) => {
    if (clonePanels[index] && panel.getAttribute("role") === "tabpanel") {
      clonePanels[index].toggleAttribute("data-u-selected", !panel.hidden);
    }
  });

  const liveSort = [...stage.querySelectorAll("th[data-u-sort]")];
  const cloneSort = [...clone.querySelectorAll("th[data-u-sort]")];
  liveSort.forEach((el, i) => {
    if (!cloneSort[i]) return;
    if (el.hasAttribute("aria-sort")) {
      cloneSort[i].setAttribute("aria-sort", el.getAttribute("aria-sort"));
    } else {
      cloneSort[i].removeAttribute("aria-sort");
    }
  });

  return clone.innerHTML.trim();
}

for (const demo of document.querySelectorAll("[data-component-demo]")) {
  const id = demo.dataset.componentDemo;
  const choices = [...demo.querySelectorAll(`input[name="${id}-demo-state"]`)];
  const stage = demo.querySelector(`#${id}-demo-preview`);
  const caption = demo.querySelector(`#${id}-demo-caption`);
  const code = demo.querySelector(`#${id}-demo-code`);
  let currentKey = choices.find((radio) => radio.checked)?.value;
  let currentRaw = demo.querySelector(`template[data-demo-source="${currentKey}"]`);
  let failedOnce = false;
  let revision = 0;
  let disposeExample = null;
  const defer = (callback, delay = 0, expected = revision) =>
    setTimeout(() => {
      if (expected === revision) callback();
    }, delay);
  let disposeInteractions = null;
  let disposeContextMenu = null;
  let portalListeners = null;

  function disposeStage() {
    portalListeners?.abort();
    portalListeners = null;
    disposeExample?.();
    disposeExample = null;
    if (disposeInteractions) {
      disposeInteractions();
      disposeInteractions = null;
    }
    if (disposeContextMenu) {
      disposeContextMenu();
      disposeContextMenu = null;
    }
  }

  function remountStage() {
    if (window.UniformInteractions?.mount) {
      disposeInteractions = window.UniformInteractions.mount(stage);
    }
    if (window.UniformContextMenu?.mount) {
      disposeContextMenu = window.UniformContextMenu.mount(stage);
    }
  }

  function show(key = choices.find((radio) => radio.checked).value) {
    revision++;
    currentKey = key;
    failedOnce = false;
    const preview = demo.querySelector(`template[data-demo-preview="${key}"]`);
    currentRaw = demo.querySelector(`template[data-demo-source="${key}"]`);
    stage.dataset.demoCase = key;
    disposeStage();
    stage.replaceChildren(preview.content.cloneNode(true));
    sourceNodes.set(stage, [...stage.querySelectorAll("*")]);
    portalListeners = new AbortController();
    for (const panel of stage.querySelectorAll(".u-sheet")) {
      for (const type of ["input", "change", "reset"]) {
        panel.addEventListener(
          type,
          (event) => {
            if (type === "reset") {
              defer(() => {
                if (!event.defaultPrevented) code.textContent = syncSourceFromStage(stage, currentRaw);
              });
            } else code.textContent = syncSourceFromStage(stage, currentRaw);
          },
          { signal: portalListeners.signal },
        );
      }
    }
    stage.querySelectorAll("table[data-u-sortable] > tbody").forEach((body) => {
      [...body.rows].forEach((row, index) => sourceRows.set(row, index));
    });
    remountStage();
    if (id === "toast") {
      disposeExample = mountToastExample(stage, {
        onChange: (message) => {
          code.textContent = syncSourceFromStage(stage, currentRaw);
          caption.textContent = `${message} Local example only.`;
        },
      });
    }
    code.textContent = currentRaw.content.textContent.trim();
    caption.textContent = preview.dataset.note;
  }

  choices.forEach((radio) =>
    radio.addEventListener("change", () => {
      if (!radio.checked) return;
      show(radio.value);
      radio.focus({ preventScroll: true });
      radio.closest("label").scrollIntoView({ block: "nearest", inline: "nearest" });
    }),
  );

  stage.addEventListener("click", (event) => {
    const toggle = event.target.closest("[aria-pressed]");
    if (toggle && stage.contains(toggle)) {
      const pressed = toggle.getAttribute("aria-pressed") !== "true";
      toggle.setAttribute("aria-pressed", String(pressed));
      code.textContent = syncSourceFromStage(stage, currentRaw);
      caption.textContent = pressed
        ? "Pressed state active in this preview; HTML updated."
        : "Pressed state cleared in this preview; HTML updated.";
      return;
    }
    const sortBtn = event.target.closest(".u-sort");
    if (sortBtn && stage.contains(sortBtn) && currentRaw) {
      defer(() => {
        code.textContent = syncSourceFromStage(stage, currentRaw);
      }, 0);
      return;
    }
  });

  stage.addEventListener("uniform:dialog-close", (event) => {
    const status = stage.querySelector('[role="status"]');
    if (status) {
      status.textContent = event.detail?.value
        ? `Closed with "${event.detail.value}".`
        : "Canceled. Nothing was changed.";
    }
    if (currentRaw) code.textContent = syncSourceFromStage(stage, currentRaw);
  });

  stage.addEventListener("uniform:context-action", (event) => {
    const status = stage.querySelector('[role="status"]');
    if (status) {
      status.textContent = `Action "${event.detail?.action || "selected"}" triggered.`;
    }
    if (currentRaw) code.textContent = syncSourceFromStage(stage, currentRaw);
  });

  stage.addEventListener("uniform:review", () => {
    defer(() => {
      if (currentRaw) code.textContent = syncSourceFromStage(stage, currentRaw);
    }, 0);
  });
  stage.addEventListener("uniform:tab-change", () => {
    if (currentRaw) code.textContent = syncSourceFromStage(stage, currentRaw);
  });

  stage.addEventListener("change", () => {
    if (!currentRaw) return;
    code.textContent = syncSourceFromStage(stage, currentRaw);
  });

  stage.addEventListener("input", () => {
    if (!currentRaw) return;
    code.textContent = syncSourceFromStage(stage, currentRaw);
  });

  stage.addEventListener("reset", (event) => {
    // Native values and behavior-owned readouts reset after the event dispatch.
    // Queue after the runtime's reset handlers and ignore replaced specimens.
    defer(() => {
      if (!event.defaultPrevented && currentRaw) {
        code.textContent = syncSourceFromStage(stage, currentRaw);
      }
    });
  });

  stage.addEventListener("uniform:submit", (event) => {
    if (!currentRaw) return;
    const submissionRevision = revision;
    const shouldFail = (currentKey === "retry" || currentKey === "retry-recovery") && !failedOnce;
    if (shouldFail) failedOnce = true;
    const pending = new Promise((resolve, reject) => {
      setTimeout(() => {
        if (shouldFail) reject(new Error("Simulated network failure"));
        else resolve();
      }, 120);
    });
    event.detail?.waitUntil?.(pending);
    defer(() => {
      if (!currentRaw) return;
      code.textContent = syncSourceFromStage(stage, currentRaw);
      caption.textContent = "Simulating submission…";
    }, 0);
    pending.then(
      () => {
        defer(
          () => {
            if (!currentRaw) return;
            code.textContent = syncSourceFromStage(stage, currentRaw);
            caption.textContent = "Simulated submission complete. Your app supplies the real operation.";
          },
          0,
          submissionRevision,
        );
      },
      () => {},
    );
  });

  stage.addEventListener("uniform:submit-error", () => {
    if (!currentRaw) return;
    code.textContent = syncSourceFromStage(stage, currentRaw);
    caption.textContent = "Simulated submission failed. Your entries are kept for retry.";
  });

  stage.addEventListener("submit", (event) => {
    if (id === "search" || id === "combobox") {
      event.preventDefault();
      caption.textContent = "Sample query entered. Your app supplies the results.";
    }
    defer(() => {
      if (!currentRaw) return;
      code.textContent = syncSourceFromStage(stage, currentRaw);
      if (stage.querySelector('[aria-invalid="true"]')) {
        caption.textContent = "Check the linked fields, then submit again.";
      }
    }, 0);
  });

  const control = demo.querySelector(".dp-card-control");
  show();
  if (control) control.hidden = choices.length < 2;
}
