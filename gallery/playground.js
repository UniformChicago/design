import { presets } from "./presets.js";
const $ = (id) => document.getElementById(id);
const drafts = new Map();
let active = presets[0];
let mode = "live";
const liveFrame = $("live-preview");
// The preview follows the page theme (the one theme script, theme.js) until its own Light/Dark control
// overrides it; the override changes only the preview.
const pageTheme = () =>
  (globalThis.UniformDocsTheme?.theme() ?? document.documentElement.dataset.uTheme) === "light"
    ? "light"
    : "dark";
let override = null;
let theme = pageTheme();
let renderTimer;
let copyTimer;
$("customize-toggle").addEventListener("click", () => {
  const open = $("customize-toggle").getAttribute("aria-expanded") !== "true";
  $("customize-toggle").setAttribute("aria-expanded", String(open));
  $("starter-settings").classList.toggle("g-settings--open", open);
});
const css = new URL("../dist/design.css", location.href).href;
const widgetsCss = new URL("../dist/widgets.css", location.href).href;
const mapCss = new URL("../dist/map.css", location.href).href;
const previewCss = new URL("preview.css", location.href).href;
const escapeAttribute = (s) => s.replaceAll("&", "&amp;").replaceAll('"', "&quot;");

// Keep the sandbox and its styles loaded across edits. Replacing srcdoc for every
// state restarts navigation, fonts and scroll position even though the frame is fixed.
const frame = $("preview");
let previewReady = Boolean(frame.contentDocument?.querySelector(".p-content"));
let pendingContent;
function updatePreview() {
  const doc = frame.contentDocument;
  const content = doc?.querySelector(".p-content");
  if (!previewReady || !content || !pendingContent) return;
  doc.documentElement.dataset.uTheme = theme;
  doc.documentElement.dataset.uThemePinned = "";
  content.replaceChildren(doc.importNode(pendingContent, true));
}
frame.addEventListener("load", () => {
  previewReady = true;
  updatePreview();
});
const policy = `default-src 'none'; img-src 'self' ${new URL("../gallery/img/", location.href).href}; style-src ${css} ${previewCss} ${mapCss} ${widgetsCss}; font-src ${new URL("../dist/fonts/", location.href).href}; base-uri 'none'; form-action 'none'`;
// Firefox does not match 'self' inside an about:srcdoc document, so the preview's policy always names
// the exact stylesheet, image and font URLs. The built page's initial preview keeps its content.
const previewShell =
  frame.getAttribute("srcdoc") ||
  `<!doctype html><html lang="en" data-u-theme="${theme}"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content=""><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="${css}"><link rel="stylesheet" href="${widgetsCss}"><link rel="stylesheet" href="${previewCss}"><link rel="stylesheet" href="${mapCss}"><title>Pattern preview</title></head><body class="u-root"><main class="p-content" aria-label="Component preview"></main></body></html>`;
const previewDocument = previewShell.replace(
  /(<meta http-equiv="Content-Security-Policy" content=")[^"]*(")/,
  `$1${escapeAttribute(policy)}$2`,
);
if (previewDocument !== frame.getAttribute("srcdoc")) frame.srcdoc = previewDocument;

function syncPreview() {
  const live = Boolean(active.live && mode === "live");
  frame.hidden = live;

  let targetFrame = frame;
  if (live) {
    targetFrame = document.querySelector(`iframe[src="${active.live}"]`);
    if (!targetFrame) {
      targetFrame = document.createElement("iframe");
      targetFrame.src = active.live;
      targetFrame.title = "Interactive starter preview";
      targetFrame.referrerPolicy = "no-referrer";
      targetFrame.id = "live-preview-" + active.id;
      targetFrame.addEventListener("load", syncPreview);
      targetFrame.addEventListener("load", () => watchPreview(targetFrame));
      $("canvas").appendChild(targetFrame);
    }
    document.querySelectorAll("#canvas iframe:not(#preview)").forEach((f, index) => {
      f.hidden = f !== targetFrame;
      f.id = f === targetFrame ? "live-preview" : "live-preview-cache-" + index;
    });
    if (targetFrame.contentDocument?.documentElement) {
      targetFrame.contentDocument.documentElement.dataset.uTheme = theme;
      targetFrame.contentDocument.documentElement.dataset.uThemePinned = "";
    }
  } else {
    document.querySelectorAll("#canvas iframe:not(#preview)").forEach((f) => {
      f.hidden = true;
    });
  }
  syncMobileOverlay();
  requestAnimationFrame(() => sizePreview(targetFrame));
  $("preview-mode-label").textContent = live ? "Interactive preview" : "Markup preview";
  document.querySelectorAll("[data-preview-mode]").forEach((button) => {
    button.disabled = button.dataset.previewMode === "live" && !active.live;
    button.setAttribute("aria-pressed", String(button.dataset.previewMode === (live ? "live" : "markup")));
  });
}
liveFrame.addEventListener("load", syncPreview);
// Let mobile previews grow with their content. HTML height attributes keep this CSP-safe.
const phone = matchMedia("(max-width: 43.75em)");
const previewObservers = new Map();
const overlayPositions = new WeakMap();
// The page's place when a person last acted in a preview: opening an overlay can scroll the page before
// anything here sees it.
const before = new WeakMap();
function syncMobileOverlay() {
  let open = false;
  let locked = false;
  for (const target of document.querySelectorAll("#canvas iframe")) {
    const doc = target.contentDocument;
    const expanded =
      phone.matches &&
      !target.hidden &&
      Boolean(doc?.querySelector(".u-viewer[open], .u-sheet__dialog[open]"));
    locked ||= !target.hidden && Boolean(doc?.querySelector("dialog:modal"));
    let page = null;
    if (expanded && !target.classList.contains("g-preview-fullscreen")) {
      overlayPositions.set(target, {
        height: target.height,
        x: target.contentWindow.scrollX,
        y: target.contentWindow.scrollY,
        pageX: (before.get(target) ?? { x: scrollX }).x,
        pageY: (before.get(target) ?? { y: scrollY }).y,
      });
      const spacer = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      spacer.setAttribute("height", String(target.getBoundingClientRect().height));
      spacer.setAttribute("width", "1");
      spacer.setAttribute("aria-hidden", "true");
      spacer.classList.add("g-overlay-spacer");
      target.before(spacer);
    } else if (!expanded && target.classList.contains("g-preview-fullscreen")) {
      // Restore the embedded viewport before returning the frame to document flow.
      const position = overlayPositions.get(target);
      doc.querySelector(".u-sheet__dialog")?.scrollTo({ top: 0, behavior: "instant" });
      if (position) {
        target.height = position.height;
        target.contentWindow.scrollTo({ left: position.x, top: position.y, behavior: "instant" });
        overlayPositions.delete(target);
      }
      target.previousElementSibling?.matches(".g-overlay-spacer") && target.previousElementSibling.remove();
      page = position;
    }
    target.classList.toggle("g-preview-fullscreen", expanded);
    // Some engines anchor the page to a frame that moves out of or into flow and scroll it: keep the reader's
    // place, now and once the engine has settled.
    page ||= expanded ? overlayPositions.get(target) : null;
    if (page) {
      const keep = () => scrollTo({ left: page.pageX, top: page.pageY, behavior: "instant" });
      keep();
      requestAnimationFrame(keep);
    }
    open ||= expanded;
  }
  document.body.classList.toggle("g-preview-open", open || locked);
}
function sizePreview(target) {
  const body = target.contentDocument?.body;
  if (!phone.matches || target.hidden || !body || target.classList.contains("g-preview-fullscreen")) return;
  target.height = String(Math.max(240, Math.ceil(body.getBoundingClientRect().height)));
  target.contentWindow.scrollTo({ top: 0, behavior: "instant" });
}
function watchPreview(target) {
  previewObservers.get(target)?.disconnect();
  const doc = target.contentDocument;
  if (!doc?.body) return;
  const observer = new ResizeObserver(() => sizePreview(target));
  const overlayObserver = new MutationObserver(() => {
    syncMobileOverlay();
    sizePreview(target);
  });
  overlayObserver.observe(doc.body, { subtree: true, attributes: true, attributeFilter: ["hidden", "open"] });
  observer.observe(doc.body);
  previewObservers.set(target, {
    disconnect() {
      observer.disconnect();
      overlayObserver.disconnect();
      doc.removeEventListener("toggle", syncMobileOverlay, true);
    },
  });
  doc.addEventListener("toggle", syncMobileOverlay, true);
  for (const type of ["pointerdown", "click", "keydown"])
    doc.addEventListener(type, () => before.set(target, { x: scrollX, y: scrollY }), true);
  syncMobileOverlay();
  sizePreview(target);
}
for (const target of [frame, liveFrame]) {
  target.addEventListener("load", () => watchPreview(target));
  if (target.contentDocument?.readyState === "complete") watchPreview(target);
}
phone.addEventListener("change", () => {
  syncMobileOverlay();
  for (const target of document.querySelectorAll("#canvas iframe")) sizePreview(target);
});
window.addEventListener("resize", () => {
  for (const target of document.querySelectorAll("#canvas iframe")) sizePreview(target);
});

function render(forceMarkup = true) {
  if (forceMarkup) mode = "markup";
  clearTimeout(renderTimer);
  const parsed = new DOMParser().parseFromString($("editor").value, "text/html");
  parsed
    .querySelectorAll("script, style, link, meta, base, iframe, object, embed")
    .forEach((node) => node.remove());
  parsed.querySelectorAll("*").forEach((node) => {
    for (const attr of [...node.attributes]) {
      if (attr.name === "src" && node.localName === "img") {
        const match = attr.value.match(
          /(?:^|\/)gallery\/img\/(house_exterior|apartment_exterior|modern_interior|outdoor_space)\.jpg$/,
        );
        if (match && !/^[a-z]+:/i.test(attr.value) && !attr.value.startsWith("//")) {
          node.setAttribute("src", new URL(`../gallery/img/${match[1]}.jpg`, location.href).href);
          continue;
        }
      }
      if (
        /^on/i.test(attr.name) ||
        ["style", "src", "srcset", "action", "formaction", "target", "ping", "autofocus"].includes(
          attr.name,
        ) ||
        (attr.name === "href" && !(node.localName === "use" && /^#[\w-]+$/.test(attr.value)))
      )
        node.removeAttribute(attr.name);
    }
  });
  const content = parsed.createDocumentFragment();
  const heading = parsed.createElement("h1");
  heading.className = "u-sr";
  heading.textContent = "Component preview";
  content.append(heading);
  if (active.live) {
    const app = parsed.createElement("div");
    app.className = "u-app p-markup";
    app.append(...parsed.body.childNodes);
    content.append(app);
  } else content.append(...parsed.body.childNodes);
  pendingContent = content;
  updatePreview();
  $("canvas").dataset.uTheme = theme;
  syncPreview();
}
function save() {
  drafts.set(active.id, {
    code: $("editor").value,
    title: $("sample-title").value,
    state: $("variant").value,
    mode,
  });
}
function generate() {
  $("editor").value = active.render($("sample-title").value, $("variant").value);
  render();
  save();
}
function select(preset) {
  active = preset;
  $("starter-picker").value = preset.id;
  const draft = drafts.get(active.id);
  mode = draft?.mode ?? (active.live ? "live" : "markup");
  $("variant").replaceChildren(...active.states.map((state) => new Option(state, state)));
  $("variant").value = draft?.state ?? active.states[0];
  $("variant").disabled = active.states.length === 1;
  $("sample-title").value = draft?.title ?? active.title;
  $("editor").value = draft?.code ?? active.render(active.title, active.states[0]);
  $("component-docs").href = `../#${active.section}`;
  $("preview-caption").textContent = active.name;

  const headingEl = document.querySelector(".g-heading h1");
  const hintEl = document.querySelector(".g-heading .u-hint");
  if (headingEl) {
    const dot = document.createElement("span");
    dot.className = "u-dot";
    dot.setAttribute("aria-hidden", "true");
    headingEl.replaceChildren(document.createTextNode(active.name), dot);
  }
  if (hintEl) hintEl.textContent = active.description;
  document
    .querySelectorAll("[data-preset]")
    .forEach((button) => button.setAttribute("aria-pressed", String(button.dataset.preset === active.id)));
  render(false);
}
if (!$("starter-picker").options.length)
  $("starter-picker").replaceChildren(...presets.map((preset) => new Option(preset.name, preset.id)));
$("starter-picker").addEventListener("change", () => {
  const preset = presets.find((preset) => preset.id === $("starter-picker").value);
  if (!preset) return;
  save();
  select(preset);
  history.replaceState(null, "", `#${preset.id}`);
});
for (const preset of presets) {
  let button = document.querySelector(`[data-preset="${preset.id}"]`);
  if (!button) {
    button = document.createElement("button");
    button.type = "button";
    button.dataset.preset = preset.id;
    const name = document.createElement("strong");
    name.textContent = preset.name;
    const description = document.createElement("span");
    description.textContent = preset.description;
    button.append(name, description);
    $("presets").append(button);
  }
  button.addEventListener("click", () => {
    save();
    select(preset);
    history.replaceState(null, "", `#${preset.id}`);
  });
}
$("variant").addEventListener("change", generate);
$("sample-title").addEventListener("input", generate);
$("editor").addEventListener("input", () => {
  mode = "markup";
  syncPreview();
  save();
  clearTimeout(renderTimer);
  renderTimer = setTimeout(render, 250);
});
$("reset").addEventListener("click", () => {
  drafts.delete(active.id);
  select(active);
  $("status").textContent = "Pattern reset to its starting point.";
});
$("copy").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText($("editor").value);
    clearTimeout(copyTimer);
    $("copy").textContent = "Copied";
    $("status").textContent = "HTML copied to clipboard.";
    copyTimer = setTimeout(() => {
      $("copy").textContent = "Copy HTML";
    }, 1500);
  } catch {
    $("status").textContent = "Copy unavailable. Select the HTML and copy it manually.";
  }
});
// A badge shows when the preview differs from the page; activating it returns the preview to the page.
const themeBadge = document.createElement("button");
themeBadge.type = "button";
themeBadge.className = "u-button u-button--quiet";
themeBadge.hidden = true;
themeBadge.textContent = "Differs from page · Reset";
document.querySelector("[data-theme-choice]").closest(".g-segment").after(themeBadge);
function syncThemeControls() {
  document
    .querySelectorAll("[data-theme-choice]")
    .forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.themeChoice === theme)));
  themeBadge.hidden = theme === pageTheme();
}
function setPreviewTheme(next) {
  theme = next;
  syncThemeControls();
  render(false);
}
document
  .querySelectorAll("[data-theme-choice]")
  .forEach((button) =>
    button.addEventListener("click", () => setPreviewTheme((override = button.dataset.themeChoice))),
  );
themeBadge.addEventListener("click", () => setPreviewTheme(((override = null), pageTheme())));
document.addEventListener("uniform:theme", () => {
  if (override === null) setPreviewTheme(pageTheme());
  else syncThemeControls();
});
syncThemeControls();
document.querySelectorAll("[data-width]").forEach((button) =>
  button.addEventListener("click", () => {
    $("canvas").dataset.width = button.dataset.width;
    document
      .querySelectorAll("[data-width]")
      .forEach((b) => b.setAttribute("aria-pressed", String(b === button)));
  }),
);
document.querySelectorAll("[data-preview-mode]").forEach((button) =>
  button.addEventListener("click", () => {
    mode = button.dataset.previewMode;
    syncPreview();
    save();
  }),
);
window.addEventListener("hashchange", () => {
  const starter = presets.find((preset) => `#${preset.id}` === location.hash);
  if (starter) {
    save();
    select(starter);
  }
});
select(presets.find((preset) => `#${preset.id}` === location.hash) ?? presets[0]);
