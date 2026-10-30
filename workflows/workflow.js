// Example-only interaction controller; the component package remains CSS-only.
// Every user-visible string below is a catalog key with an English default, so the example works in any
// language an adopter registers with UniformStrings.add(locale, { key: text }).
const EN = {
  "example.themeLabel": "Theme: {current}. Switch to {next}.",
  "example.themeSystem": "System",
  "example.themeLight": "Light",
  "example.themeDark": "Dark",
  "example.stepCount": "Step {current} of 3 \u00b7 about a minute",
  "example.stepReview": "Review \u00b7 almost done",
  "example.toReview": "Review your request",
  "example.budgetBuy": "Budget",
  "example.budgetSell": "Price you have in mind",
  "example.reviewMove": "I want to",
  "example.reviewTimeline": "Timeline",
  "example.reviewArea": "Where",
  "example.reviewName": "Name",
  "example.reviewEmail": "Email",
  "example.reviewPhone": "Phone",
  "example.reviewNone": "Not given",
  "example.yourArea": "your area",
  "example.editedByYou": "Edited by you",
  "example.dialogConfirmed": "Example confirmed. No record was deleted.",
  "example.dialogKept": "Sample kept.",
};
globalThis.UniformStrings?.define(EN);
const t = globalThis.UniformStrings
  ? globalThis.UniformStrings.translator(document.documentElement, { defaults: EN })
  : (key, values = {}) => EN[key].replace(/\{(\w+)\}/g, (_, name) => values[name] ?? "");
// The three-state theme control (System, Light, Dark). The one theme script (theme.js) holds the state;
// this only draws the button and names it from the string catalog.
const theme = document.querySelector("[data-theme-toggle]");
const themeApi = globalThis.UniformDocsTheme;
if (theme && themeApi) {
  const NEXT = { system: "light", light: "dark", dark: "system" };
  // Each icon is a list of [tag, attributes] drawn with DOM calls (no HTML string reaches a sink).
  const ICON = {
    system: [
      ["rect", { width: "20", height: "14", x: "2", y: "3", rx: "2" }],
      ["path", { d: "M8 21h8M12 17v4" }],
    ],
    light: [
      ["circle", { cx: "12", cy: "12", r: "4" }],
      ["path", { d: "M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5" }],
    ],
    dark: [["path", { d: "M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" }]],
  };

  const syncTheme = () => {
    const choice = themeApi.choice();
    const name = (c) => t("example.theme" + c[0].toUpperCase() + c.slice(1));
    const label = t("example.themeLabel", { current: name(choice), next: name(NEXT[choice]) });
    theme.setAttribute("aria-label", label);
    theme.title = label;
    theme.dataset.uState = choice;
    const svg = theme.querySelector("svg");
    if (svg)
      svg.replaceChildren(
        ...ICON[choice].map(([tag, attributes]) => {
          const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
          for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
          return node;
        }),
      );
  };
  syncTheme();
  theme.hidden = false;
  theme.addEventListener("click", () => themeApi.next());
  document.addEventListener("uniform:theme", syncTheme);
}
// Intake: "Tell us about your move". The stepper and validation parts run the steps; this adds what a page
// owns: autosave, a history entry per step, the review, the Edit links and the in-page confirmation.
const HASHES = ["#step-1", "#step-2", "#step-3", "#review"];
const intake = document.querySelector("#request-form");
let startIntake = () => {};
if (intake) startIntake = setUpIntake(intake);

function setUpIntake(form) {
  // The answers worth keeping between visits. Consent is never saved: it is given again each time.
  const FIELDS = ["move", "area", "budget", "timeline", "name", "email", "phone"];
  const STORE = "uniform-intake-v1";
  const steps = [...form.querySelectorAll("[data-u-step]")];
  const next = form.querySelector("[data-u-next]");
  const back = form.querySelector("[data-u-back]");
  const count = form.querySelector("[data-u-step-count]");
  const saved = form.querySelector("[data-u-saved]");
  const done = document.querySelector("#done");
  let index = 0;
  let moving = false;
  let timer = 0;
  // Money parsing for the budget field comes from the kit's formatter, loaded on demand.
  import("../dist/format.js").catch(() => {});

  let draft = {};
  try {
    draft = JSON.parse(sessionStorage.getItem(STORE) || "{}") || {};
  } catch {
    draft = {};
  }
  for (const name of FIELDS) if (typeof draft[name] === "string") form.elements[name].value = draft[name];

  const budgetLabel = () => {
    const label = form.querySelector("#budget-label");
    const move = form.elements.move.value;
    if (label) label.textContent = t(move === "Sell" ? "example.budgetSell" : "example.budgetBuy");
  };
  budgetLabel();

  // Autosave: quiet, a moment after the last change. The Saved tag appears only when the save worked.
  const save = () => {
    try {
      sessionStorage.setItem(
        STORE,
        JSON.stringify(Object.fromEntries(FIELDS.map((name) => [name, form.elements[name].value]))),
      );
    } catch {
      return;
    }
    if (saved) saved.dataset.uState = "saved";
  };
  const changed = () => {
    clearTimeout(timer);
    timer = setTimeout(save, 300);
  };
  form.addEventListener("input", changed);
  form.addEventListener("change", (event) => {
    if (event.target.name === "move") budgetLabel();
    changed();
  });
  form.addEventListener("uniform:combobox-select", changed);

  // Several errors get the summary; one error gets its field, with the view scrolled to it.
  const firstInvalid = () => {
    const field = form.querySelector("[aria-invalid='true']");
    if (!field) return;
    const label = field.labels?.[0] || field.closest("fieldset")?.querySelector("legend") || field;
    label.scrollIntoView?.({ block: "center" });
    field.focus({ preventScroll: true });
  };
  const watchSummary = () => {
    const summary = form.querySelector("[data-u-error-summary]");
    if (!summary) return;
    const tidy = () => {
      if (summary.hidden || summary.querySelectorAll("li").length > 1) return;
      const focused = document.activeElement === summary;
      summary.hidden = true;
      if (focused) firstInvalid();
    };
    new MutationObserver(tidy).observe(summary, {
      attributes: true,
      attributeFilter: ["hidden"],
      subtree: true,
      childList: true,
    });
  };

  const rows = (id, pairs) => {
    const list = form.querySelector(id);
    list.replaceChildren();
    for (const [label, value] of pairs) {
      const dt = document.createElement("dt");
      const dd = document.createElement("dd");
      dt.textContent = label;
      dd.textContent = value;
      list.append(dt, dd);
    }
  };
  // The amount as typed, shown as dollars when it reads as a whole number.
  const money = (text) => {
    const amount = Number(text.replace(/[^\d]/g, ""));
    if (!text || !Number.isFinite(amount)) return text;
    return new Intl.NumberFormat(document.documentElement.lang || undefined, {
      style: "currency",
      currency: "USD",
      maximumFractionDigits: 0,
    }).format(amount);
  };
  const review = () => {
    const v = (name) => form.elements[name].value.trim();
    rows("#review-plan", [
      [t("example.reviewMove"), v("move")],
      [t("example.reviewTimeline"), v("timeline")],
    ]);
    rows("#review-where", [
      [t("example.reviewArea"), v("area")],
      [form.querySelector("#budget-label").textContent, money(v("budget"))],
    ]);
    rows("#review-contact", [
      [t("example.reviewName"), v("name")],
      [t("example.reviewEmail"), v("email")],
      [t("example.reviewPhone"), v("phone") || t("example.reviewNone")],
    ]);
  };

  const target = () => Math.max(0, HASHES.indexOf(location.hash));
  const hashOf = (i) => (i ? HASHES[i] : "");
  const url = (i) => location.pathname + location.search + hashOf(i);
  form.addEventListener("uniform:step-change", (event) => {
    index = event.detail.index;
    count.textContent = index < 3 ? t("example.stepCount", { current: index + 1 }) : t("example.stepReview");
    if (index === 2) next.textContent = t("example.toReview");
    if (index === 3) review();
    if (!moving && location.hash !== hashOf(index)) history.pushState({ intake: index }, "", url(index));
  });
  // Back goes through the history, so the phone's own Back button and this one agree.
  form.addEventListener(
    "click",
    (event) => {
      if (moving || !event.target.closest?.("[data-u-back]") || typeof history.state?.intake !== "number")
        return;
      event.stopImmediatePropagation();
      event.preventDefault();
      history.back();
    },
    true,
  );

  const valid = (i) =>
    [...steps[i].querySelectorAll("input, select, textarea")].every((el) => el.checkValidity());
  const goTo = (to) => {
    moving = true;
    try {
      let last = -1;
      while (index > to && !back.disabled && index !== last) {
        last = index;
        back.click();
      }
      last = -1;
      while (index < to && valid(index) && index !== last) {
        last = index;
        form.requestSubmit(next);
      }
    } finally {
      moving = false;
    }
    if (location.hash !== hashOf(index)) history.replaceState({ intake: index }, "", url(index));
  };
  const travel = () => {
    if (!done.hidden) {
      if (location.hash === "#done") return;
      done.hidden = true;
      form.hidden = false;
    } else if (location.hash === "#done") {
      history.replaceState({ intake: index }, "", url(index));
      return;
    }
    goTo(target());
  };
  window.addEventListener("popstate", travel);
  window.addEventListener("hashchange", travel);

  // The send is simulated: nothing leaves the page. The confirmation takes the form's place.
  form.addEventListener("uniform:submit", (event) => {
    event.detail.waitUntil(
      new Promise((resolve) => {
        setTimeout(() => {
          const code = String(event.detail.key || Math.random().toString(36).slice(2))
            .replace(/[^a-z0-9]/gi, "")
            .slice(0, 6)
            .toUpperCase();
          done.querySelector("#reference").textContent = `DR-${code}`;
          done.querySelector("#done-area").textContent =
            form.elements.area.value.trim() || t("example.yourArea");
          try {
            sessionStorage.removeItem(STORE);
          } catch {
            /* nothing was saved */
          }
          clearTimeout(timer);
          form.hidden = true;
          done.hidden = false;
          history.pushState({ intake: "done" }, "", `${location.pathname}${location.search}#done`);
          done.querySelector("#done-title").focus();
          resolve();
        }, 600);
      }),
    );
  });
  return () => {
    watchSummary();
    history.replaceState({ intake: 0 }, "", location.pathname + location.search + location.hash);
    if (target()) goTo(target());
  };
}

// Dashboard: "Today at Draftline". The review bar (the review part) raises uniform:review; this page decides what
// each decision does: Approve and Reject collapse the hero into the activity, the count ticks down, and Undo
// puts it all back. Edit opens the draft in a sheet. The state switch is for the docs: it shows each state.
const board = document.querySelector("[data-u-dashboard]");
if (board) setUpDashboard(board);

function setUpDashboard(board) {
  const hero = board.querySelector("#hero");
  const calm = board.querySelector("#all-clear");
  const bar = board.querySelector("#hero-review");
  const timeline = board.querySelector("#timeline");
  const counts = [...board.querySelectorAll("[data-u-review-count]")];
  const sheet = board.querySelector("#edit-draft");
  const motion = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)");
  let queue = 3;
  let entry = null;
  let timer = 0;
  let view = "today";

  const setCount = (n) => {
    for (const el of counts)
      el.textContent = new Intl.NumberFormat(document.documentElement.lang || undefined).format(n);
  };
  const settle = () => {
    hero.hidden = true;
    calm.hidden = false;
    delete hero.dataset.uState;
    calm.querySelector("[tabindex]").focus({ preventScroll: true });
  };
  const resolve = (decision) => {
    const template = board.querySelector(decision === "approve" ? "#entry-approved" : "#entry-rejected");
    entry = template.content.firstElementChild.cloneNode(true);
    timeline.prepend(entry);
    setCount(--queue);
    hero.dataset.uState = "leaving";
    clearTimeout(timer);
    // Opacity is the only thing that moves, and not at all when the person asks for less motion.
    if (motion?.matches) settle();
    else timer = setTimeout(settle, 220);
  };
  const restore = () => {
    clearTimeout(timer);
    entry?.remove();
    entry = null;
    queue = 3;
    delete hero.dataset.uState;
    setView(view);
  };
  bar.addEventListener("uniform:review", (event) => {
    const { decision } = event.detail;
    if (decision === "edit") return globalThis.UniformInteractions?.sheet(sheet, true);
    if (decision === "undo") return restore();
    resolve(decision);
  });

  // Edit: the draft is changed in the sheet and shown again, now marked as edited by you.
  const area = board.querySelector("#edit-body");
  const body = board.querySelector("#email-body");
  area.value = body.textContent.replace(/\s+/g, " ").trim();
  board.querySelector("[data-u-save-draft]").addEventListener("click", () => {
    body.textContent = area.value.trim() || body.textContent;
    const who = board.querySelector("#email-provenance .u-provenance__who");
    who.textContent = t("example.editedByYou");
    board.querySelector("#email-provenance").dataset.uSource = "you";
  });

  // The state switch (docs): each state is a set of blocks named by data-u-views.
  const setView = (next) => {
    view = next;
    for (const el of board.querySelectorAll("[data-u-views]")) {
      let shown = el.dataset.uViews.split(" ").includes(next);
      // Once the hero is decided, Today shows the calm panel where it was.
      if (next === "today" && entry) shown = el === calm || (shown && el !== hero);
      el.hidden = !shown;
    }
    setCount(next === "clear" ? 0 : queue);
  };
  const choose = (next) => {
    const radio = board.querySelector(`input[name="state"][value="${next}"]`);
    if (radio) radio.checked = true;
    setView(next);
  };
  const switcher = board.querySelector("[data-u-state-switch]");
  if (switcher) {
    switcher.hidden = false;
    switcher.addEventListener("change", (event) => {
      if (event.target.name === "state") setView(event.target.value);
    });
  }
  board.querySelector("[data-u-retry]").addEventListener("click", () => {
    choose("loading");
    setTimeout(() => choose("today"), 900);
  });
}

if (globalThis.UniformInteractions) globalThis.UniformInteractions.mount(document);
startIntake();
document.addEventListener("uniform:dialog-close", (event) => {
  const result = document.querySelector("#dialog-result");
  if (result)
    result.textContent =
      event.detail.value === "confirmed" ? t("example.dialogConfirmed") : t("example.dialogKept");
});

if (globalThis.UniformContextMenu) globalThis.UniformContextMenu.mount(document);
