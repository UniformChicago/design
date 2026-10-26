// Example-only interaction controller; the component package remains CSS-only.
// Every user-visible string below is a catalog key with an English default, so the example works in any
// language an adopter registers with UniformStrings.add(locale, { key: text }).
const EN = {
  "example.themeToLight": "Switch to light theme",
  "example.themeToDark": "Switch to dark theme",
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
const theme = document.querySelector("[data-theme-toggle]");
if (theme) {
  const preference = matchMedia("(prefers-color-scheme: dark)");
  let manualTheme = false;
  try {
    manualTheme = ["dark", "light"].includes(localStorage.getItem("u-docs-theme"));
  } catch {}
  const syncTheme = () => {
    const label = t(
      document.documentElement.dataset.uTheme === "dark" ? "example.themeToLight" : "example.themeToDark",
    );
    theme.setAttribute("aria-label", label);
    theme.title = label;
  };
  syncTheme();
  theme.hidden = false;
  theme.addEventListener("click", () => {
    document.documentElement.dataset.uTheme =
      document.documentElement.dataset.uTheme === "dark" ? "light" : "dark";
    manualTheme = true;
    try {
      localStorage.setItem("u-docs-theme", document.documentElement.dataset.uTheme);
    } catch {}
    syncTheme();
  });
  preference.addEventListener("change", (event) => {
    if (!manualTheme) {
      document.documentElement.dataset.uTheme = event.matches ? "dark" : "light";
      syncTheme();
    }
  });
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
