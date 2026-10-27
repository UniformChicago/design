// Example-only interaction controller; the component package remains CSS-only.
// Every user-visible string below is a catalog key with an English default, so the example works in any
// language an adopter registers with UniformStrings.add(locale, { key: text }).
const EN = {
  "example.themeLabel": "Theme: {current}. Switch to {next}.",
  "example.themeSystem": "System",
  "example.themeLight": "Light",
  "example.themeDark": "Dark",
  "example.draftSaved": "Draft saved for this browser session.",
  "example.draftFailed": "Draft could not be saved. Keep this page open to continue.",
  "example.reviewStage": "Starting point",
  "example.reviewGoal": "Next goal",
  "example.reviewCheckin": "Personal check-in",
  "example.reviewNotes": "Notes",
  "example.reviewNotSet": "Not set",
  "example.reviewNone": "None added",
  "example.planFailed":
    "Your browser could not save the plan. Keep this page open or use navigation to view the default dashboard.",
  "example.taskCount": "{done} of {total}",
  "example.tasksDone": "{done} of {total} done",
  "example.tasksAll": "All sample tasks complete.",
  "example.tasksSome": "{done} of {total} sample tasks complete.",
  "example.dialogConfirmed": "Example confirmed. No record was deleted.",
  "example.dialogKept": "Sample kept.",
};
globalThis.UniformStrings?.define(EN);
const t = globalThis.UniformStrings
  ? globalThis.UniformStrings.translator(document.documentElement, { defaults: EN })
  : (key, values = {}) => EN[key].replace(/\{(\w+)\}/g, (_, name) => values[name] ?? "");
const key = "uniform-workflow-preview-v1";
let draft = {};
try {
  draft = JSON.parse(sessionStorage.getItem(key) || "{}");
  if (!draft || typeof draft !== "object") draft = {};
} catch {
  draft = {};
}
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
const form = document.querySelector("#onboarding");
if (form) {
  const fields = ["stage", "goal", "checkin", "notes"];
  for (const name of fields) if (typeof draft[name] === "string") form.elements[name].value = draft[name];
  const status = document.querySelector("#form-status");
  const snapshot = () => Object.fromEntries(fields.map((name) => [name, form.elements[name].value]));
  const persist = () => {
    try {
      sessionStorage.setItem(key, JSON.stringify(snapshot()));
      return true;
    } catch {
      return false;
    }
  };
  document.querySelector("#save").addEventListener("click", () => {
    status.textContent = persist() ? t("example.draftSaved") : t("example.draftFailed");
  });
  form.addEventListener("uniform:step-change", (event) => {
    status.textContent = "";
    if (event.detail.index !== event.detail.total - 1) return;
    const review = document.querySelector("#review");
    review.replaceChildren();
    for (const [label, value] of [
      [t("example.reviewStage"), form.elements.stage.value],
      [t("example.reviewGoal"), form.elements.goal.value],
      [t("example.reviewCheckin"), form.elements.checkin.value || t("example.reviewNotSet")],
      [t("example.reviewNotes"), form.elements.notes.value || t("example.reviewNone")],
    ]) {
      const dt = document.createElement("dt"),
        dd = document.createElement("dd");
      dt.textContent = label;
      dd.textContent = value;
      review.append(dt, dd);
    }
  });
  form.addEventListener("uniform:submit", (event) => {
    // The sample keeps its plan in this browser and opens the dashboard itself: no request is sent.
    event.detail.wait(
      new Promise((resolve, reject) => {
        if (!persist()) return reject(new Error(t("example.planFailed")));
        location.href = "dashboard.html";
        resolve();
      }),
    );
  });
}
for (const name of ["stage", "goal", "checkin"]) {
  const el = document.querySelector(`#${name}-display`);
  if (el && typeof draft[name] === "string" && draft[name]) el.textContent = draft[name];
}
const tasks = [...document.querySelectorAll("[data-task]")];
for (const task of tasks)
  task.addEventListener("change", () => {
    const count = tasks.filter((el) => el.checked).length;
    document.querySelector("#task-count").textContent = t("example.taskCount", {
      done: count,
      total: tasks.length,
    });
    document.querySelector("#task-progress").textContent = t("example.tasksDone", {
      done: count,
      total: tasks.length,
    });
    const meter = document.querySelector("progress");
    if (globalThis.UniformInteractions) globalThis.UniformInteractions.setProgress(meter, count);
    else meter.value = count;
    document.querySelector("#task-status").textContent =
      count === tasks.length
        ? t("example.tasksAll")
        : t("example.tasksSome", { done: count, total: tasks.length });
  });

if (globalThis.UniformInteractions) globalThis.UniformInteractions.mount(document);
document.addEventListener("uniform:dialog-close", (event) => {
  const result = document.querySelector("#dialog-result");
  if (result)
    result.textContent =
      event.detail.value === "confirmed" ? t("example.dialogConfirmed") : t("example.dialogKept");
});

if (globalThis.UniformContextMenu) globalThis.UniformContextMenu.mount(document);
