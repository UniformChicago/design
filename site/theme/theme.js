// The theme builder. Everything runs in this browser: createTheme runs in a module Worker (dist/theme.js is
// the only engine), the brand reaches the preview as a constructed stylesheet, and an image is decoded on a
// canvas and never uploaded. Words come from the string catalog (messages.js).
import { createTheme, colorsFromPixels, shareState, fromShareState } from "../dist/theme.js";
import { translator } from "./messages.js";
import {
  SLOTS,
  DEFAULTS,
  parseHex,
  validate,
  toInput,
  fromInput,
  classify,
  solvedColors,
  contrastRatio,
  installSnippet,
  shortInstall,
  groupPairs,
  isBrandRole,
  glassOpacity,
  SAMPLES,
  slugify,
  titleFromSlug,
  failingItems,
  failingVision,
  brandAdjustments,
} from "./model.js";
import { drawCard } from "./card.js";

const t = translator();
const $ = (id) => document.getElementById(id);
const lang = document.documentElement.lang || "en";
const number = (value, options) => new Intl.NumberFormat(lang, options).format(value);
const percent = (fraction) => number(fraction, { style: "percent", maximumFractionDigits: 1 });
const ratio = (value) => number(value, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ":1";

function h(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value === false || value == null) continue;
    if (key === "text") node.textContent = value;
    else node.setAttribute(key, value === true ? "" : value);
  }
  node.append(...children.flat().filter((c) => c != null && c !== false));
  return node;
}
const slotLabel = (slot) => t(`theme.slot.${slot}`);
const message = ({ key, values = {} }) =>
  t(key, { ...values, ...(values.slot ? { slot: slotLabel(values.slot).toLocaleLowerCase(lang) } : {}) });

// --- State ---------------------------------------------------------------------------------------------

const app = $("t-app");
const state = structuredClone(DEFAULTS);
const touched = new Set();
let attempted = false;
let current = null; // the last theme that solved: { input, theme }
let serverError = null; // { field?, text } from the solver for the present inputs
let sequence = 0;
let timer = 0;
let mode = matchMedia("(min-width: 100em)").matches ? "both" : "light";
let contrast = "standard";

const sheet = "adoptedStyleSheets" in document ? new CSSStyleSheet() : null;
if (sheet) document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];

// --- Solving, off the main thread ----------------------------------------------------------------------

function makeSolver() {
  const waiting = new Map();
  let worker = null;
  let ids = 0;
  let inline = false;
  const fallBack = () => {
    if (inline) return;
    inline = true;
    worker?.terminate();
    worker = null;
    for (const [id, resolve] of waiting) {
      waiting.delete(id);
      resolve(null); // the caller asks again inline
    }
    systemNotice(t("theme.status.workerFallback"));
  };
  try {
    worker = new Worker($("t-worker").href, { type: "module" });
    worker.addEventListener("message", ({ data }) => waiting.get(data.id)?.(data));
    worker.addEventListener("error", (event) => {
      event.preventDefault();
      fallBack();
    });
    worker.addEventListener("messageerror", fallBack);
  } catch {
    inline = true;
    worker = null;
  }
  const solveInline = (input) => {
    try {
      const { brand, css, dtcg, report } = createTheme(input);
      return { ok: true, theme: { brand, css, dtcg, report } };
    } catch (error) {
      return { ok: false, message: String(error?.message ?? error) };
    }
  };
  return {
    get inWorker() {
      return !inline;
    },
    async solve(input) {
      if (worker) {
        const id = ++ids;
        const answer = await new Promise((resolve) => {
          waiting.set(id, (data) => {
            waiting.delete(id);
            resolve(data);
          });
          worker.postMessage({ id, input });
        });
        if (answer) return answer;
      }
      // Without a Worker the solve runs here, after a frame so the page can paint first.
      await new Promise((resolve) => setTimeout(resolve, 0));
      return solveInline(input);
    },
  };
}
const solver = makeSolver();

// --- Inputs --------------------------------------------------------------------------------------------

const field = {
  name: { input: $("t-name"), error: $("t-name-error") },
  ...Object.fromEntries(
    SLOTS.map((slot) => [slot, { input: $(`t-${slot}-hex`), error: $(`t-${slot}-error`) }]),
  ),
};
const picker = (slot) => $(`t-${slot}-picker`);
const useBox = (slot) => $(`t-${slot}-use`);
const role = (slot) => document.querySelector(`.t-pick[data-slot="${slot}"]`);

// An optional color is either set or "same as primary". A set one shows its hex field and a Reset action; an
// unset one says so and offers Add (Neutral is a switch instead). The row's data-set carries the state.
function showRole(slot) {
  if (slot === "primary") return;
  const on = Boolean(state.colors[slot]);
  const row = role(slot);
  row.dataset.set = String(on);
  field[slot].input.hidden = !on;
  field[slot].input.disabled = !on;
  picker(slot).disabled = !on;
  if (slot === "neutral") {
    useBox(slot).checked = on;
    return;
  }
  $(`t-${slot}-add`).hidden = on;
  $(`t-${slot}-reset`).hidden = !on;
  $(`t-${slot}-hint`).hidden = !on;
  row.querySelector(".t-pick__same").hidden = on;
}
// An optional color that is not set shows the primary's color, dimmed, since that is what it uses.
function syncUnset() {
  const primary = parseHex(state.colors.primary);
  if (!primary) return;
  for (const slot of ["secondary", "tertiary"]) if (!state.colors[slot]) picker(slot).value = primary;
}
function setRole(slot, on) {
  if (on && slot !== "neutral") syncUnset();
  state.colors[slot] = on ? picker(slot).value : "";
  field[slot].input.value = state.colors[slot];
  showRole(slot);
  syncUnset();
  touched.delete(slot);
  changed({ delay: 60 });
}

// What the person typed as the brokerage name; the brand id (state.name) is its slug.
let label = "Draftline Realty";
function writeInputs() {
  field.name.input.value = label;
  for (const slot of SLOTS) {
    field[slot].input.value = state.colors[slot];
    const hex = parseHex(state.colors[slot]);
    if (hex) picker(slot).value = hex;
    showRole(slot);
  }
  syncUnset();
  for (const radio of document.querySelectorAll('input[name="t-material"]'))
    radio.checked = radio.value === state.material;
}

function showFieldError(name, text) {
  const { input, error } = field[name];
  error.hidden = !text;
  error.textContent = text || "";
  if (text) input.setAttribute("aria-invalid", "true");
  else input.removeAttribute("aria-invalid");
}

function errors() {
  return validate(state);
}

function renderErrors() {
  const found = errors();
  for (const name of ["name", ...SLOTS]) {
    const mine = found.find((e) => e.field === name);
    const shown = mine && (attempted || touched.has(name));
    showFieldError(name, shown ? message(mine) : serverError?.field === name ? serverError.text : "");
  }
  return found;
}

// items: [{ field, text }]. Focus moves to the summary so a screen reader reads it first.
function showSummary(items) {
  const summary = $("t-summary");
  if (!items.length) {
    summary.hidden = true;
    return;
  }
  $("t-summary-title").textContent = t("theme.error.summary");
  $("t-summary-intro").textContent = t("theme.error.summaryIntro");
  $("t-summary-list").replaceChildren(
    ...items.map((e) => h("li", {}, h("a", { href: `#${field[e.field].input.id}`, text: e.text }))),
  );
  summary.hidden = false;
  summary.focus();
}
$("t-summary-list").addEventListener("click", (event) => {
  const link = event.target.closest("a");
  if (!link) return;
  event.preventDefault(); // a hash change would replace the share link
  // On a phone the field is in the colors sheet: open it first.
  if (matchMedia("(max-width: 47.99em)").matches) globalThis.UniformInteractions?.sheet($("t-form"), true);
  document.getElementById(link.hash.slice(1))?.focus();
});

function notice(text) {
  const node = $("t-notice");
  node.hidden = !text;
  node.textContent = text || "";
}
// Notices about the page itself (no Worker, no constructed stylesheets) stay beside the one about the inputs.
function systemNotice(text) {
  const node = $("t-notice-system");
  node.hidden = !text;
  node.textContent = text || "";
}
let announceTimer = 0;
function announce(text) {
  const status = $("t-status");
  status.textContent = "";
  clearTimeout(announceTimer);
  announceTimer = setTimeout(() => (status.textContent = text), 60);
}

// True from an edit until its solve has answered; actions taken in between wait for it.
let busy = false;
const waiters = [];
function setBusy(value) {
  busy = value;
  if (!value) for (const resolve of waiters.splice(0)) resolve();
}
const whenIdle = () => (busy ? new Promise((resolve) => waiters.push(resolve)) : Promise.resolve());

// "Preview out of date" holds its place in the toolbar, so showing it never moves anything.
function setStale(on) {
  $("t-stale").setAttribute("aria-hidden", on ? "false" : "true");
  if (on) announce(t("theme.status.stale"));
}

// A message about how the inputs arrived (a share link) stays until the next edit.
let shareNotice = "";
function changed({ delay = 160, immediate = false, keep = false } = {}) {
  ++sequence;
  clearTimeout(timer);
  invalidatePng();
  setOutputs(false);
  if (!keep) shareNotice = "";
  serverError = null;
  markSamples();
  syncUnset();
  // The install lines follow the Name field as it is typed, not only after a solve.
  if (state.name && state.name !== snippetFor) {
    snippetFor = state.name;
    showSnippet();
  }
  const found = renderErrors();
  $("t-summary").hidden = true;
  if (found.length) {
    notice(shareNotice);
    setStale(Boolean(current));
    setOutputs(false);
    setBusy(false);
    return;
  }
  notice(shareNotice);
  setStale(false);
  setBusy(true);
  clearTimeout(timer);
  timer = setTimeout(run, immediate ? 0 : delay);
}

for (const slot of SLOTS) {
  const { input } = field[slot];
  input.addEventListener("input", () => {
    state.colors[slot] = input.value.trim();
    const hex = parseHex(input.value);
    if (hex && input.value.trim().length >= 3) picker(slot).value = hex;
    if (hex) touched.delete(slot);
    // A value that looks finished but is not a color says so at once; a short one waits for the blur.
    else if (input.value.replace(/\s+/g, "").length >= 6) touched.add(slot);
    changed();
  });
  input.addEventListener("blur", () => {
    touched.add(slot);
    const hex = parseHex(input.value);
    if (hex) {
      input.value = hex;
      state.colors[slot] = hex;
    }
    renderErrors();
  });
  picker(slot).addEventListener("input", () => {
    input.value = picker(slot).value;
    state.colors[slot] = input.value;
    touched.delete(slot);
    changed();
  });
  if (slot === "primary") continue;
  if (slot === "neutral") useBox(slot).addEventListener("change", () => setRole(slot, useBox(slot).checked));
  else {
    $(`t-${slot}-add`).addEventListener("click", () => {
      setRole(slot, true);
      input.focus();
    });
    $(`t-${slot}-reset`).addEventListener("click", () => {
      setRole(slot, false);
      $(`t-${slot}-add`).focus();
    });
  }
}
field.name.input.addEventListener("input", () => {
  label = field.name.input.value.trim();
  state.name = slugify(label);
  changed();
});
field.name.input.addEventListener("blur", () => {
  touched.add("name");
  changed({ delay: 60 });
});

// --- Sample brands -------------------------------------------------------------------------------------

const sampleRow = document.querySelector("#t-samples .t-samples__row");
for (const sample of SAMPLES) {
  const button =
    sampleRow.querySelector(`[data-sample="${sample.id}"]`) ??
    h("button", {
      type: "button",
      class: "t-sample",
      "data-sample": sample.id,
      "aria-pressed": "false",
    });
  const bands = h("span", { class: "t-sample__bands", "aria-hidden": "true" });
  for (const slot of ["primary", "secondary", "tertiary"]) {
    const band = h("span", { class: "t-sample__band" });
    band.style.setProperty("--t-swatch", sample[slot]);
    bands.append(band);
  }
  button.replaceChildren(bands, h("span", { class: "t-sample__name", text: t(`theme.sample.${sample.id}`) }));
  button.disabled = false;
  if (!button.isConnected) sampleRow.append(button);
}
function markSamples() {
  for (const button of sampleRow.children) {
    const sample = SAMPLES.find((s) => s.id === button.dataset.sample);
    const same = ["primary", "secondary", "tertiary"].every(
      (slot) => parseHex(state.colors[slot]) === sample[slot],
    );
    button.setAttribute("aria-pressed", same && !state.colors.neutral ? "true" : "false");
  }
}
sampleRow.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-sample]");
  if (!button) return;
  const sample = SAMPLES.find((s) => s.id === button.dataset.sample);
  for (const slot of SLOTS) state.colors[slot] = sample[slot] ?? "";
  touched.clear();
  writeInputs();
  announce(t("theme.sample.applied", { name: t(`theme.sample.${sample.id}`) }));
  changed({ delay: 0, immediate: true });
});
for (const radio of document.querySelectorAll('input[name="t-material"]'))
  radio.addEventListener("change", () => {
    if (!radio.checked) return;
    state.material = radio.value;
    changed({ delay: 60 });
  });
$("t-form").addEventListener("submit", (event) => event.preventDefault());
// --- A logo or a photo ---------------------------------------------------------------------------------

let candidates = [];
async function readImage(file) {
  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(1, 256 / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    context.drawImage(bitmap, 0, 0, width, height);
    const { data } = context.getImageData(0, 0, width, height);
    return colorsFromPixels(data, width, height, { count: 4 });
  } finally {
    bitmap.close?.();
  }
}

function showCandidates() {
  const box = $("t-candidates");
  box.hidden = !candidates.length;
  $("t-candidates-list").replaceChildren(
    ...candidates.map(({ color, share }) => {
      const swatch = h("span", { class: "t-swatch", "aria-hidden": "true" });
      swatch.style.setProperty("--t-swatch", color);
      return h(
        "button",
        { type: "button", class: "u-button u-button--quiet t-candidate", "data-color": color },
        swatch,
        h(
          "span",
          { class: "t-candidate__text" },
          h("code", { text: color }),
          h("span", { class: "u-meta", text: percent(share) }),
        ),
      );
    }),
  );
  $("t-apply-all").hidden = candidates.length < 2;
}

function setColor(slot, color) {
  state.colors[slot] = color;
  touched.delete(slot);
  writeInputs();
}

// The logo tile is also a drop zone: a dropped file goes through the same change handler as a chosen one.
const upload = $("t-upload");
upload.addEventListener("dragover", (event) => {
  event.preventDefault();
  upload.dataset.uState = "drag";
});
upload.addEventListener("dragleave", () => delete upload.dataset.uState);
upload.addEventListener("drop", (event) => {
  event.preventDefault();
  delete upload.dataset.uState;
  const files = event.dataTransfer?.files;
  if (!files?.length) return;
  $("t-logo").files = files;
  $("t-logo").dispatchEvent(new Event("change", { bubbles: true }));
});
$("t-logo").addEventListener("change", async (event) => {
  const [file] = event.target.files;
  candidates = [];
  showCandidates();
  notice(shareNotice);
  if (!file) return;
  const reject = (key) => {
    notice(t(key));
    announce(t(key));
  };
  if (file.type === "image/svg+xml" || /\.svgz?$/i.test(file.name)) return reject("theme.status.imageSvg");
  announce(t("theme.status.imageReading"));
  try {
    candidates = await readImage(file);
  } catch {
    return reject("theme.status.imageFailed");
  }
  showCandidates();
  const text = candidates.length
    ? t("theme.status.imageFound", { count: candidates.length })
    : t("theme.status.imageNone");
  notice(candidates.length ? shareNotice : text);
  announce(text);
});
$("t-candidates-list").addEventListener("click", (event) => {
  const button = event.target.closest("button[data-color]");
  if (!button) return;
  const slot = $("t-apply-to").value;
  setColor(slot, button.dataset.color);
  announce(t("theme.status.imageApplied", { slot: slotLabel(slot), color: button.dataset.color }));
  changed({ delay: 60 });
});
$("t-apply-all").addEventListener("click", () => {
  ["primary", "secondary", "tertiary"].forEach(
    (slot, i) => candidates[i] && setColor(slot, candidates[i].color),
  );
  announce(t("theme.status.imageAppliedAll"));
  changed({ delay: 60 });
});

// --- Preview -------------------------------------------------------------------------------------------

const stages = { light: $("t-stage-light"), dark: $("t-stage-dark") };
const template = $("t-composition");

function unique(fragment, suffix) {
  for (const node of fragment.querySelectorAll("[id]")) node.id += suffix;
  for (const node of fragment.querySelectorAll("[for]")) node.htmlFor += suffix;
  for (const node of fragment.querySelectorAll("[aria-labelledby],[aria-describedby]"))
    for (const name of ["aria-labelledby", "aria-describedby"])
      if (node.hasAttribute(name))
        node.setAttribute(
          name,
          node
            .getAttribute(name)
            .split(/\s+/)
            .map((id) => id + suffix)
            .join(" "),
        );
}
for (const [name, stage] of Object.entries(stages)) {
  const fragment = template.content.cloneNode(true);
  unique(fragment, `-${name}`);
  const chart = fragment.querySelector('[data-t="chart"]');
  if (globalThis.UniformCharts && chart) {
    chart.classList.add("u-stack");
    globalThis.UniformCharts.draw(chart, {
      type: "stacked",
      labels: ["q1", "q2", "q3", "q4"].map((q) => t(`theme.chart.${q}`)),
      series: [
        { label: t("theme.chart.active"), values: [12, 15, 11, 18] },
        { label: t("theme.chart.pending"), values: [5, 7, 6, 9] },
        { label: t("theme.chart.closed"), values: [8, 9, 12, 10] },
      ],
      strings: { title: t("theme.chart.title") },
    });
  }
  stage.replaceChildren(fragment);
  // The preview shows the kit; nothing in it goes anywhere, and a hash change would replace the share link.
  stage.addEventListener("click", (event) => {
    if (event.target.closest("a")) event.preventDefault();
  });
  const otherName = name === "light" ? "dark" : "light";
  stage.addEventListener(
    "toggle",
    (event) => {
      const details = event.target;
      if (!(details instanceof HTMLDetailsElement)) return;
      const otherStage = stages[otherName];
      const allThis = Array.from(stage.querySelectorAll("details"));
      const idx = allThis.indexOf(details);
      if (idx !== -1) {
        const allOther = Array.from(otherStage.querySelectorAll("details"));
        const counterpart = allOther[idx];
        if (counterpart && counterpart.open !== details.open) {
          counterpart.open = details.open;
        }
      }
    },
    true,
  );
}

function applyPreview(theme) {
  const name = theme.brand.name;
  if (sheet) sheet.replaceSync(theme.css);
  else systemNotice(t("theme.error.unsupported"));
  const material = state.material;
  for (const stage of Object.values(stages)) {
    stage.dataset.uBrand = name;
    stage.dataset.uContrast = contrast;
    stage.querySelector('[data-t="name"]').textContent = label || titleFromSlug(name);
    stage.querySelector(".u-glass").dataset.uMaterial = material;
  }
  $("t-bar-swatch").style.setProperty("--t-swatch", solvedColors(theme.css).light.primary);
}

function applyView() {
  stages.light.hidden = mode === "dark";
  stages.dark.hidden = mode === "light";
  $("t-stages").dataset.mode = mode;
  if (mode === "both") {
    const lightDetails = stages.light.querySelectorAll("details");
    const darkDetails = stages.dark.querySelectorAll("details");
    for (let i = 0; i < lightDetails.length; i++) {
      if (darkDetails[i] && darkDetails[i].open !== lightDetails[i].open) {
        darkDetails[i].open = lightDetails[i].open;
      }
    }
  }
  for (const stage of Object.values(stages)) stage.dataset.uContrast = contrast;
  if (current) applyPreview(current.theme);
}
for (const radio of document.querySelectorAll('input[name="t-mode"]'))
  radio.addEventListener("change", () => {
    if (radio.checked) mode = radio.value;
    applyView();
  });
for (const radio of document.querySelectorAll('input[name="t-contrast"]'))
  radio.addEventListener("change", () => {
    if (radio.checked) contrast = radio.value;
    applyView();
  });
$("t-vision-select").addEventListener("change", (event) => {
  $("t-vision").dataset.vision = event.target.value;
  $("t-vision-note").hidden = event.target.value === "none";
});

// --- Checks --------------------------------------------------------------------------------------------

function table(label, head, rows) {
  return h(
    "div",
    { class: "u-table", tabindex: "0", role: "region", "aria-label": label },
    h(
      "table",
      {},
      h(
        "thead",
        {},
        h(
          "tr",
          {},
          head.map((text) => h("th", { scope: "col", text })),
        ),
      ),
      h("tbody", {}, rows),
    ),
  );
}
const resultTag = (pass) =>
  h("span", {
    class: `u-tag ${pass ? "u-tag--ok" : "u-tag--warn"}`,
    text: t(pass ? "theme.checks.pass" : "theme.checks.fail"),
  });

function pairRows(group) {
  return group.pairs.map((p) =>
    h(
      "tr",
      {},
      h("td", { text: t(`theme.checks.mode.${p.mode}`) }),
      h("td", { text: t(`theme.checks.contrast.${p.contrast}`) }),
      h("td", {
        text:
          p.on.replace(/^color\./, "") +
          (p.state ? ` (${t(`theme.checks.state.${p.state}`)})` : "") +
          ` · ${t(`theme.checks.kind.${p.kind}`)}`,
      }),
      h("td", { text: ratio(p.ratio) }),
      h("td", { text: ratio(p.needs) }),
      h("td", {}, resultTag(p.pass)),
    ),
  );
}
function roleDetails(group) {
  const details = h("details", { class: "t-role", "data-role": group.role, open: group.failing > 0 });
  details.append(
    h(
      "summary",
      {},
      h("code", { text: group.role }),
      " ",
      h("span", {
        class: "u-meta",
        text: group.failing
          ? t("theme.checks.pairsFail", { count: group.pairs.length, failing: group.failing })
          : t("theme.checks.pairsPass", { count: group.pairs.length }),
      }),
    ),
  );
  let built = false;
  const build = () => {
    if (built) return;
    built = true;
    details.append(
      table(
        group.role,
        [
          "theme.checks.colMode",
          "theme.checks.colContrast",
          "theme.checks.colOn",
          "theme.checks.colRatio",
          "theme.checks.colNeeds",
          "theme.checks.colResult",
        ].map((k) => t(k)),
        pairRows(group),
      ),
    );
  };
  if (details.open) build();
  details.addEventListener("toggle", () => details.open && build());
  return details;
}

function movedTable(label, rows) {
  if (!rows.length) return null;
  return h(
    "div",
    {},
    h("h4", { class: "u-eyebrow", text: label }),
    table(
      label,
      [
        "theme.checks.colRole",
        "theme.checks.colMode",
        "theme.checks.colContrast",
        "theme.checks.colLightness",
      ].map((k) => t(k)),
      rows.map((m) =>
        h(
          "tr",
          {},
          h("td", {}, h("code", { text: m.role })),
          h("td", { text: t(`theme.checks.mode.${m.mode}`) }),
          h("td", { text: t(`theme.checks.contrast.${m.contrast}`) }),
          h("td", {
            text: t("theme.checks.movedRow", {
              from: number(m.lightness, { maximumFractionDigits: 3 }),
              to: number(m.solvedLightness, { maximumFractionDigits: 3 }),
              by: number(m.by, { signDisplay: "always", maximumFractionDigits: 3 }),
            }),
          }),
        ),
      ),
    ),
  );
}

function swatchRow(colors, label) {
  const list = h("ul", { class: "t-chart-colors", "aria-label": label });
  for (let i = 1; i <= 8; i++) {
    const value = colors[`chart-${i}`];
    if (!value) continue;
    const swatch = h("span", { class: "t-swatch", role: "img", "aria-label": value });
    swatch.style.setProperty("--t-swatch", value);
    list.append(h("li", {}, swatch));
  }
  return list;
}

function icon(name) {
  const NS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("class", "u-icon");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("focusable", "false");
  const use = document.createElementNS(NS, "use");
  use.setAttribute("href", `../dist/icons.svg#u-icon-${name}`);
  svg.append(use);
  return svg;
}
function paint(swatch, color) {
  swatch.style.setProperty("--t-swatch", color);
  return swatch;
}
// A phrase from the catalog, or its "other" form for a name the catalog does not list.
function phrase(prefix, name) {
  const key = `theme.plain.${prefix}.${name}`;
  const text = t(key);
  return text === key ? t(`theme.plain.${prefix}.other`) : text;
}
const modeWords = (mode, level) => t(`theme.plain.mode.${mode}.${level}`);

// "What we changed and why": the brand colors the engine moved far enough to see, yours beside the one used.
function renderChanges({ brand, css, report }) {
  const colors = solvedColors(css).light;
  const rows = brandAdjustments(report).filter((m) => typeof brand.keys[m.slot] === "string");
  const box = $("t-changes-list");
  if (!rows.length) return box.replaceChildren(h("p", { text: t("theme.changes.none") }));
  box.replaceChildren(
    h("p", { text: t("theme.changes.intro") }),
    h(
      "ul",
      { class: "t-changes__list" },
      rows.map((m) => {
        const yours = brand.keys[m.slot];
        const used = colors[m.role];
        const how = t(`theme.changes.${m.darker ? "darkened" : "lightened"}${m.slight ? "Slight" : ""}`);
        const known = ["primary", "link", "brand"].includes(m.role) ? m.role : "other";
        const pair = (word, color) =>
          h(
            "span",
            { class: "t-pair" },
            paint(
              h("span", { class: "t-swatch t-swatch--lg", role: "img", "aria-label": `${word} ${color}` }),
              color,
            ),
            h("span", { class: "u-meta", text: `${word} ${color}` }),
          );
        return h(
          "li",
          { class: "t-change", "data-slot": m.slot },
          h(
            "span",
            { class: "t-pairs" },
            pair(t("theme.changes.yours"), yours),
            pair(t("theme.changes.used"), used),
          ),
          h("p", {}, h("strong", { text: slotLabel(m.slot) + ". " }), t(`theme.changes.${known}`, { how })),
        );
      }),
    ),
  );
}

// "Locked for safety": the meaning colors and the focus ring, which no brand can set. Each row shows the
// locked text/background pair (or a control wearing the focus ring) and its measured contrast.
const LOCKED = [
  { role: "success", tag: "ok", need: 4.5 },
  { role: "warning", tag: "warn", need: 4.5 },
  { role: "danger", tag: "danger", need: 4.5 },
  { role: "info", tag: "info", need: 4.5 },
  { role: "focus", need: 3 },
];
function renderLocked(css) {
  const { light, dark } = solvedColors(css);
  const measure = (mode, role) =>
    contrastRatio(mode[role], mode[role === "focus" ? "surface-raised" : `${role}-container`]);
  const short = (value) => number(value, { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ":1";
  $("t-locked-list").replaceChildren(
    ...LOCKED.map(({ role, tag, need }) => {
      const l = measure(light, role);
      const d = measure(dark, role);
      const pass = Math.min(l, d) >= need;
      const sample = tag
        ? h("span", {
            class: `u-tag u-tag--${tag} t-locked__text t-locked__text--${role}`,
            text: t(`theme.locked.${role}.sample`),
          })
        : h("button", {
            type: "button",
            class: "u-button u-button--quiet t-locked__ring",
            text: t("theme.locked.focus.sample"),
          });
      const name = t(role === "focus" ? "theme.locked.focusLabel" : `theme.locked.${role}`);
      const cell = (label, ...children) => h("td", { "data-u-label": label }, ...children);
      return h(
        "tr",
        { class: "t-locked__item", "data-role": role },
        h(
          "th",
          { scope: "row" },
          h("span", { class: "t-locked__name", text: name }),
          h("span", {
            class: "u-hint t-locked__use",
            id: role === "focus" ? "t-locked-focus" : null,
            text: t(`theme.locked.${role}.use`),
          }),
        ),
        cell(t("theme.locked.colSample"), h("span", { class: "t-locked__sample" }, sample)),
        cell(t("theme.checks.mode.light"), h("span", { class: "t-locked__ratio", text: short(l) })),
        cell(t("theme.checks.mode.dark"), h("span", { class: "t-locked__ratio", text: short(d) })),
        cell(
          t("theme.locked.colResult"),
          h("span", {
            class: `u-tag ${pass ? "u-tag--ok" : "u-tag--danger"} t-locked__result`,
            text: t(pass ? "theme.locked.pass" : "theme.locked.fail"),
          }),
        ),
      );
    }),
  );
  $("t-locked-text").textContent = t("theme.locked.text");
  $("t-locked-note").textContent = t("theme.locked.note");
}

function renderChecks({ brand, css, report }) {
  const items = failingItems(report);
  const vision = failingVision(report);
  const failing = report.pairs.filter((p) => !p.pass).length + vision.length;
  const colors = solvedColors(css);
  const groups = groupPairs(report);
  const moved = report.moved;
  const isBrand = (m) => isBrandRole(brand, m.role);
  const needs = report.cvd.needs;
  const tint = report.glass.opacities;
  const glassRows = tint.map((o) =>
    h(
      "tr",
      {},
      h("td", { text: t(`theme.checks.mode.${o.mode}`) }),
      h("td", { text: t(`theme.checks.contrast.${o.contrast}`) }),
      ...["frosted", "glass", "solid"].map((m) => h("td", { text: percent(o[m]) })),
    ),
  );
  // Failing items first, in plain words; the tables stay behind the disclosure.
  $("t-failing").replaceChildren(
    ...(failing
      ? [
          h(
            "div",
            { class: "u-callout u-callout--danger t-failing" },
            h("h3", { class: "u-section-heading", text: t("theme.tech.failing") }),
            h("ul", {}, [
              ...items.map((i) =>
                h("li", {
                  text: t("theme.plain.fail", {
                    what: phrase("role", i.role),
                    where: phrase("on", i.on),
                    mode: modeWords(i.mode, i.contrast),
                  }),
                }),
              ),
              ...vision.map((c) =>
                h("li", { text: t("theme.plain.vision", { mode: modeWords(c.mode, c.contrast) }) }),
              ),
            ]),
          ),
        ]
      : []),
  );
  if (failing) $("t-tech").open = true;
  $("t-checks").replaceChildren(
    h("h3", { class: "u-section-heading", text: t("theme.checks.headingRoles") }),
    h("div", { class: "t-roles" }, groups.map(roleDetails)),
    h("h3", { class: "u-section-heading", text: t("theme.checks.headingMoved") }),
    moved.length
      ? h(
          "div",
          { class: "u-stack" },
          movedTable(t("theme.checks.movedBrand"), moved.filter(isBrand)),
          movedTable(
            t("theme.checks.movedSystem"),
            moved.filter((m) => !isBrand(m)),
          ),
        )
      : h("p", { text: t("theme.checks.movedNone") }),
    h("h3", { class: "u-section-heading", text: t("theme.checks.headingGlass") }),
    h("p", { class: "u-hint", text: t("theme.checks.glassNote") }),
    table(
      t("theme.checks.headingGlass"),
      [
        "theme.checks.colMode",
        "theme.checks.colContrast",
        "theme.checks.colFrosted",
        "theme.checks.colGlass",
        "theme.checks.colSolid",
      ].map((k) => t(k)),
      glassRows,
    ),
    h("h3", { class: "u-section-heading", text: t("theme.checks.headingCvd") }),
    h("p", { text: t("theme.checks.cvdIntro", { types: t("theme.checks.cvdTypes") }) }),
    h("p", {
      class: "u-hint",
      text: t("theme.checks.cvdNeeds", {
        a: number(needs.minDifference),
        b: number(needs.minDifferenceWithOther),
        c: number(needs.minStatusDifference),
      }),
    }),
    h(
      "div",
      { class: "t-chart-rows" },
      swatchRow(colors.light, t("theme.checks.mode.light")),
      swatchRow(colors.dark, t("theme.checks.mode.dark")),
    ),
    table(
      t("theme.checks.headingCvd"),
      [
        "theme.checks.colMode",
        "theme.checks.colContrast",
        "theme.checks.colSmallest",
        "theme.checks.colWithOther",
        "theme.checks.colStatus",
        "theme.checks.colResult",
      ].map((k) => t(k)),
      report.cvd.combos.map((c) =>
        h(
          "tr",
          {},
          h("td", { text: t(`theme.checks.mode.${c.mode}`) }),
          h("td", { text: t(`theme.checks.contrast.${c.contrast}`) }),
          h("td", { text: number(c.minDifference) }),
          h("td", { text: number(c.minDifferenceWithOther) }),
          h("td", { text: number(c.minStatusDifference) }),
          h("td", {}, resultTag(c.pass)),
        ),
      ),
    ),
    h("p", { class: "u-hint", text: t("theme.checks.apcaNote") }),
  );
  renderChanges({ brand, css, report });
  renderLocked(css);
  // The one verdict on the page.
  $("t-result").hidden = false;
  $("t-result-tag").className = `u-tag ${failing ? "u-tag--warn" : "u-tag--ok"}`;
  $("t-result-tag").textContent = failing
    ? t("theme.summary.fail", { count: failing })
    : t("theme.summary.pass");
  $("t-result-why").textContent = t(failing ? "theme.summary.failWhy" : "theme.summary.passWhy");
  return { failing, total: report.pairs.length + report.cvd.combos.length };
}

// The verdict badge opens the details behind it.
$("t-result-button").addEventListener("click", () => {
  $("t-tech").open = true;
  $("t-tech-summary").scrollIntoView({ block: "start" });
  $("t-tech-summary").focus();
});

// --- Outputs -------------------------------------------------------------------------------------------

const outputs = {
  css: $("t-download-css"),
  json: $("t-download-json"),
  png: $("t-download-png"),
};
const urls = {};
let outputRevision = 0;
let outputsReady = false;
let pngReady = false;
let pngFailed = false;
let pngTask = Promise.resolve(false);
function invalidatePng() {
  ++outputRevision;
  pngReady = false;
  pngFailed = false;
  $("t-retry-png").hidden = true;
  outputs.png.setAttribute("aria-disabled", "true");
}
function offer(link, blob, filename) {
  if (urls[link.id]) URL.revokeObjectURL(urls[link.id]);
  urls[link.id] = URL.createObjectURL(blob);
  link.href = urls[link.id];
  link.download = filename;
}
function setOutputs(ready) {
  outputsReady = ready;
  for (const link of Object.values(outputs)) {
    if (ready && (link !== outputs.png || pngReady)) link.removeAttribute("aria-disabled");
    else link.setAttribute("aria-disabled", "true");
  }
  for (const id of ["t-copy-link", "t-copy-snippet", "t-copy-install"]) {
    if (ready) $(id).removeAttribute("aria-disabled");
    else $(id).setAttribute("aria-disabled", "true");
  }
}
// Acting on something that is not valid raises the error summary instead (GOV.UK pattern). Acting while a
// solve is still running waits for it, then goes ahead with `again`.
function guard(event, again) {
  const items = errors().map((e) => ({ field: e.field, text: message(e) }));
  if (!items.length && serverError?.field) items.push({ field: serverError.field, text: serverError.text });
  if (!items.length && !busy && !serverError) return true;
  event?.preventDefault();
  if (items.length) {
    attempted = true;
    renderErrors();
    showSummary(items);
  } else if (serverError) notice(serverError.text);
  else {
    announce(t("theme.status.preparing"));
    whenIdle().then(() => {
      if (!busy && guard(null, null)) again?.();
    });
  }
  return false;
}
for (const link of Object.values(outputs))
  link.addEventListener("click", (event) => {
    if (!guard(event, () => link.click())) return;
    if (link === outputs.png && !pngReady) {
      event.preventDefault();
      if (pngFailed) renderOutputs(current.theme);
      announce(t("theme.status.preparingImage"));
      const pending = pngTask;
      pending.then((ok) => {
        if (ok && pending === pngTask && pngReady && guard(null, null)) link.click();
      });
      return;
    }
    announce(t("theme.status.downloaded", { file: link.download }));
  });
$("t-retry-png").addEventListener("click", (event) => {
  if (guard(event, () => $("t-retry-png").click())) renderOutputs(current.theme);
});

// Keep feedback timers per control so repeated activation cannot restore stale icon state.
const copyTimers = new WeakMap();
const copyVersions = new WeakMap();
const copyIcons = new WeakMap();
function flash(button) {
  const use = button?.querySelector("use");
  if (!use) return;
  clearTimeout(copyTimers.get(button));
  const was = copyIcons.get(button) ?? use.getAttribute("href");
  copyIcons.set(button, was);
  use.setAttribute("href", was.replace(/u-icon-(?:copy|link)/, "u-icon-check"));
  button.dataset.copied = "true";
  copyTimers.set(
    button,
    setTimeout(() => {
      use.setAttribute("href", was);
      delete button.dataset.copied;
      copyTimers.delete(button);
    }, 1500),
  );
}
async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const area = document.createElement("textarea");
    area.value = text;
    area.className = "u-sr";
    document.body.append(area);
    const focused = document.activeElement;
    area.select();
    let copied = false;
    try {
      copied = document.execCommand("copy");
    } catch {}
    area.remove();
    focused?.focus({ preventScroll: true });
    return copied;
  }
}
// Share links need their own editable recovery value; source snippets use the kit behavior.
function selectCopySource(text, button) {
  const field = document.createElement("div");
  field.id = "t-copy-recovery";
  field.className = "u-field";
  const label = document.createElement("label");
  label.htmlFor = "t-copy-recovery-value";
  label.textContent = button.getAttribute("aria-label") || button.textContent.trim();
  const area = document.createElement("textarea");
  area.id = "t-copy-recovery-value";
  area.readOnly = true;
  area.rows = 2;
  area.value = text;
  field.append(label, area);
  $("t-vision").before(field);
  area.focus();
  area.select();
  announce(t("theme.status.copyFailed"));
}

async function copy(text, done, button) {
  if (button.id !== "t-copy-link") {
    const source = $(button.id === "t-copy-install" ? "t-install" : "t-snippet");
    return globalThis.UniformInteractions.copyCode(button, source, { status: $("t-status") });
  }
  const version = (copyVersions.get(button) ?? 0) + 1;
  copyVersions.set(button, version);
  clearTimeout(copyTimers.get(button));
  copyTimers.delete(button);
  $("t-copy-recovery")?.remove();
  const previousUse = button?.querySelector("use");
  if (previousUse && button.dataset.copied) {
    previousUse.setAttribute("href", copyIcons.get(button));
    delete button.dataset.copied;
  }
  const copied = await copyText(text);
  if (copyVersions.get(button) !== version) return;
  if (!copied) {
    selectCopySource(text, button);
    return;
  }
  flash(button);
  announce(done);
}
$("t-copy-link").addEventListener("click", (event) => {
  const go = () => copy(location.href, t("theme.status.copied"), $("t-copy-link"));
  if (guard(event, go)) go();
});
$("t-copy-install").addEventListener("click", () => {
  const go = () => copy($("t-install").textContent, t("theme.status.copiedSnippet"), $("t-copy-install"));
  if (guard(null, go)) go();
});
$("t-copy-snippet").addEventListener("click", () => {
  const go = () => copy($("t-snippet").textContent, t("theme.status.copiedSnippet"), $("t-copy-snippet"));
  if (guard(null, go)) go();
});

let snippetFor = DEFAULTS.name;
function showSnippet() {
  $("t-install").textContent = shortInstall(snippetFor);
  const source = $("t-snippet-source").value;
  const box = $("t-snippet-box");
  $("t-snippet").textContent = installSnippet(snippetFor, `${snippetFor}.css`, source, {
    url: box.dataset.tCdnUrl,
    integrity: box.dataset.tCdnIntegrity,
  });
  for (const caption of document.querySelectorAll("[data-t-caption]"))
    caption.hidden = caption.dataset.tCaption !== source;
}
$("t-snippet-source").addEventListener("change", showSnippet);

function renderOutputs({ brand, css, dtcg }) {
  invalidatePng();
  const mine = outputRevision;
  const name = brand.name;
  offer(outputs.css, new Blob([css], { type: "text/css" }), `${name}.css`);
  offer(
    outputs.json,
    new Blob([JSON.stringify(dtcg, null, 2) + "\n"], { type: "application/json" }),
    `brand-${name}.tokens.json`,
  );
  snippetFor = name;
  showSnippet();
  const canvas = $("t-card");
  pngTask = (async () => {
    try {
      const font = getComputedStyle(document.documentElement).getPropertyValue("--u-font-sans");
      await document.fonts?.load?.(`700 64px ${font}`).catch(() => {});
      if (mine !== outputRevision) return false;
      drawCard(canvas, {
        name,
        colors: solvedColors(css),
        keys: brand.keys,
        labels: {
          light: t("theme.image.light"),
          dark: t("theme.image.dark"),
          footer: t("theme.image.footer"),
          button: t("theme.slot.primary"),
        },
        font,
      });
      canvas.setAttribute("aria-label", t("theme.image.alt", { name }));
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
      if (mine !== outputRevision) return false;
      if (!blob) throw new Error("PNG encoding failed");
      offer(outputs.png, blob, `${name}-brand.png`);
      pngReady = true;
      setOutputs(outputsReady);
      return true;
    } catch {
      if (mine !== outputRevision) return false;
      pngFailed = true;
      $("t-retry-png").hidden = false;
      announce(t("theme.status.imageExportFailed"));
      return false;
    }
  })();
}

// --- The update loop -----------------------------------------------------------------------------------

async function run() {
  const found = errors();
  if (found.length) return setBusy(false);
  const mine = ++sequence;
  const input = toInput(state);
  $("t-vision").setAttribute("aria-busy", "true");
  announce(t("theme.status.solving"));
  const answer = await solver.solve(input);
  if (mine !== sequence) return; // a newer edit is on its way
  $("t-vision").setAttribute("aria-busy", "false");
  if (!answer.ok) {
    const failure = classify(answer.message);
    serverError = { field: failure.field, text: message(failure), technical: answer.message };
    setOutputs(false);
    if (failure.field) showFieldError(failure.field, serverError.text);
    else notice(serverError.text);
    announce(serverError.text);
    setBusy(false);
    return;
  }
  serverError = null;
  current = { input, theme: answer.theme };
  notice(shareNotice);
  attempted = false;
  $("t-summary").hidden = true;
  applyPreview(answer.theme);
  const { failing } = renderChecks(answer.theme);
  renderOutputs(answer.theme);
  setOutputs(true);
  history.replaceState(null, "", "#" + shareState(input));
  announce(failing ? t("theme.summary.fail", { count: failing }) : t("theme.status.ready"));
  setBusy(false);
}

// --- Share links ---------------------------------------------------------------------------------------

function restoreFromHash() {
  const raw = location.hash.slice(1);
  if (!/^\d+\./.test(raw)) return false;
  try {
    const restored = fromInput(fromShareState(decodeURIComponent(raw)));
    Object.assign(state, restored);
    state.colors = restored.colors;
    label = titleFromSlug(restored.name);
    touched.clear();
    attempted = false;
    writeInputs();
    return true;
  } catch (error) {
    shareNotice = message(classify(`fromShareState: ${error.message}`));
    return false;
  }
}
addEventListener("hashchange", () => {
  if (restoreFromHash()) {
    shareNotice = t("theme.status.shared");
    changed({ delay: 0, immediate: true, keep: true });
  } else if (current) {
    history.replaceState(null, "", "#" + shareState(current.input)); // an in-page link must not drop the state
  }
});

// --- Start ---------------------------------------------------------------------------------------------

// Side by side only where two previews fit comfortably (1600px); below that one mode at a time.
if (matchMedia("(min-width: 100em)").matches) {
  mode = "both";
  const bothInput = document.querySelector('input[name="t-mode"][value="both"]');
  if (bothInput) bothInput.checked = true;
} else {
  mode = "light";
  const lightInput = document.querySelector('input[name="t-mode"][value="light"]');
  if (lightInput) lightInput.checked = true;
}
// On a phone the verdict badge lives in the bottom bar; it is the same element, so it is never shown twice.
const phone = matchMedia("(max-width: 47.99em)");
function placeBadge() {
  const home = $("t-bar-badge");
  if (home && $("t-result") && $("t-result").parentNode !== home) home.append($("t-result"));
}
phone.addEventListener("change", placeBadge);
placeBadge();
$("t-bar").hidden = false;
app.hidden = false; // whatever the link holds, the builder opens
// The colors panel becomes a sheet below 48em; the kit's sheet part does it, and mounts only on request.
globalThis.UniformInteractions?.mount(document);
$("t-logo-hint").textContent = t("theme.logo.hint");
const fromLink = restoreFromHash();
writeInputs();
applyView();
showSnippet();
if (fromLink) shareNotice = t("theme.status.shared");
setOutputs(false);
changed({ delay: 0, immediate: true, keep: true });
