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
const policy = `default-src 'none'; img-src 'self' ${new URL("../gallery/img/", location.href).href} ${new URL("../media/", location.href).href}; style-src ${css} ${previewCss} ${mapCss} ${widgetsCss}; font-src ${new URL("../dist/fonts/", location.href).href}; base-uri 'none'; form-action 'none'`;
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
      $("device").appendChild(targetFrame);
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
  syncModeControls(live);
}
function syncModeControls(live) {
  // Parts have no live example, so there is nothing to switch between.
  $("mode-group").hidden = !active.live;
  $("edit-chip").hidden = !(active.live && !live);
  document.querySelectorAll("[data-preview-mode]").forEach((input) => {
    input.checked = input.dataset.previewMode === (live ? "live" : "markup");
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
  const viewport = $("viewport");
  let open = false;
  let locked = false;
  for (const target of document.querySelectorAll("#canvas iframe")) {
    const doc = target.contentDocument;
    const expanded =
      phone.matches &&
      !target.hidden &&
      Boolean(doc?.querySelector(".u-viewer[open], .u-sheet__dialog[open]"));
    const overlay =
      !phone.matches &&
      !target.hidden &&
      Boolean(doc?.querySelector(".u-viewer[open], .u-sheet__dialog[open], dialog:modal"));
    locked ||= !target.hidden && Boolean(doc?.querySelector("dialog:modal"));
    let page = null;
    if ((expanded || overlay) && !overlayPositions.has(target)) {
      const saved = before.get(target);
      const position = {
        height: target.height,
        x: target.contentWindow.scrollX,
        y: target.contentWindow.scrollY,
        pageX: (saved ?? { x: scrollX }).x,
        pageY: (saved ?? { y: scrollY }).y,
        stageY: (saved ?? { stageY: viewport.scrollTop }).stageY,
      };
      overlayPositions.set(target, position);
      if (expanded) {
        const spacer = document.createElementNS("http://www.w3.org/2000/svg", "svg");
        spacer.setAttribute("height", String(target.getBoundingClientRect().height));
        spacer.setAttribute("width", "1");
        spacer.setAttribute("aria-hidden", "true");
        spacer.classList.add("g-overlay-spacer");
        target.before(spacer);
      } else {
        sizePreview(target);
        viewport.scrollTop = 0;
        target.contentWindow.scrollTo({ left: position.x, top: position.stageY, behavior: "instant" });
      }
    } else if (!expanded && !overlay && overlayPositions.has(target)) {
      // Restore the embedded viewport before returning the frame to document flow.
      const position = overlayPositions.get(target);
      overlayPositions.delete(target);
      doc.querySelector(".u-sheet__dialog")?.scrollTo({ top: 0, behavior: "instant" });
      target.height = position.height;
      target.contentWindow.scrollTo({ left: position.x, top: position.y, behavior: "instant" });
      target.previousElementSibling?.matches(".g-overlay-spacer") && target.previousElementSibling.remove();
      page = position;
    }
    target.classList.toggle("g-preview-fullscreen", expanded);
    // Some engines anchor the page to a frame that moves out of or into flow and scroll it: keep the reader's
    // place, now and once the engine has settled.
    page ||= expanded || overlay ? overlayPositions.get(target) : null;
    if (page) {
      const keep = () => {
        scrollTo({ left: page.pageX, top: page.pageY, behavior: "instant" });
        if (!expanded && !overlay) {
          viewport.scrollTop = page.stageY;
          updateStage();
        }
      };
      keep();
      requestAnimationFrame(keep);
    }
    open ||= expanded;
  }
  document.body.classList.toggle("g-preview-open", open || locked);
}
// The frame is as tall as its content (never shorter than FLOOR); the stage around it is the one scroller.
const FLOOR = 480;
function contentHeight(target) {
  const doc = target.contentDocument;
  const body = doc?.body;
  if (!body) return 0;
  const style = target.contentWindow.getComputedStyle(body);
  let height = Math.ceil(
    body.getBoundingClientRect().height + parseFloat(style.marginTop) + parseFloat(style.marginBottom),
  );
  // Anything reaching past the body (positioned or overflowing content) still counts.
  const reach = doc.documentElement.scrollHeight;
  if (reach > target.clientHeight + 1) height = Math.max(height, reach);
  return height;
}
function sizePreview(target) {
  if (target.hidden || target.classList.contains("g-preview-fullscreen")) return;
  if (!phone.matches && overlayPositions.has(target)) {
    const viewport = $("viewport");
    const cap = parseFloat(getComputedStyle(viewport).maxHeight) || viewport.clientHeight;
    const chrome = Math.max(0, viewport.scrollHeight - target.offsetHeight);
    const saved = Number(overlayPositions.get(target)?.height) || Infinity;
    const next = Math.max(FLOOR, Math.min(saved, Math.floor(cap - chrome)));
    if (next !== Number(target.height)) target.height = String(next);
    updateStage();
    return;
  }
  const height = contentHeight(target);
  if (!height) return;
  const next = Math.max(FLOOR, height);
  if (next !== Number(target.height)) target.height = String(next);
  updateStage();
}
// The size label and the scroll cue follow the frame.
function updateStage() {
  const viewport = $("viewport");
  const more = viewport.scrollHeight - viewport.clientHeight > 4;
  $("scroll-cue").hidden = !(more && viewport.scrollTop + viewport.clientHeight < viewport.scrollHeight - 4);
  const shown = document.querySelector("#device iframe:not([hidden])");
  const mobile = $("canvas").dataset.stage === "mobile";
  $("device-label").hidden = !mobile;
  if (mobile && shown) $("device-label").textContent = `Mobile · ${Math.round(shown.clientWidth)} px`;
}
const propertyDialog = $("property-detail");
const propertyFrame = $("property-frame");
let propertyOpener;
function closeProperty() {
  propertyDialog.close();
}
$("property-close").addEventListener("click", closeProperty);
propertyDialog.addEventListener("close", () => {
  propertyFrame.removeAttribute("src");
  propertyOpener?.focus({ preventScroll: true });
});
function openProperty(url, opener) {
  propertyOpener = opener;
  propertyFrame.src = url.pathname.replace("/examples/", "/previews/");
  if (!propertyDialog.open) propertyDialog.showModal();
}
propertyFrame.addEventListener("load", () => {
  const doc = propertyFrame.contentDocument;
  if (!doc?.querySelector(".u-listing")) return;
  doc.documentElement.setAttribute("data-u-theme", theme);
  doc.addEventListener(
    "keydown",
    (event) => {
      if (event.key === "Escape" && !doc.querySelector("dialog[open]")) {
        event.preventDefault();
        closeProperty();
      }
    },
    true,
  );
  doc.addEventListener("click", routeExampleLink);
});
function routeExampleLink(event) {
  if (
    event.defaultPrevented ||
    event.button !== 0 ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey
  )
    return;
  const link = event.target.closest?.("a[href]");
  if (!link || link.hasAttribute("download")) return;
  const url = new URL(link.href, link.ownerDocument.baseURI);
  if (url.origin !== location.origin) return;
  if (url.pathname === "/playground/" && url.hash) {
    const [id, property] = url.hash.slice(1).split("/");
    if (!presets.some((preset) => preset.id === id)) return;
    event.preventDefault();
    if (property && /^property-[\w-]+$/.test(property)) {
      location.hash = "property-detail";
    } else location.hash = id;
    return;
  }
  if (/^\/playground\/(?:examples|previews)\/property-[\w-]+\.html$/.test(url.pathname)) {
    event.preventDefault();
    location.hash = "property-detail";
  } else if (/^\/playground\/(?:examples|previews)\/(?:map|map-list)\.html$/.test(url.pathname)) {
    event.preventDefault();
    location.hash = "map-list";
  } else {
    const match = url.pathname.match(/^\/playground\/(?:examples|previews)\/([\w-]+)\.html$/);
    if (match && presets.some((preset) => preset.id === match[1])) {
      event.preventDefault();
      location.hash = match[1];
    }
  }
}
function watchPreview(target) {
  previewObservers.get(target)?.disconnect();
  const doc = target.contentDocument;
  if (!doc?.body) return;
  const observer = new ResizeObserver(() => requestAnimationFrame(() => sizePreview(target)));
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
  doc.addEventListener("click", routeExampleLink);
  // A full page belongs to the browser, not inside the example. Let handled interactions
  // (selection, photo viewers and local anchors) finish before routing remaining document links.
  doc.addEventListener("click", (event) => {
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    )
      return;
    const link = event.target.closest?.("a[href]");
    if (!link || link.hasAttribute("download") || (link.target && link.target !== "_self")) return;
    const href = link.getAttribute("href");
    if (!href || href.startsWith("#")) return;
    const url = new URL(link.href, doc.baseURI);
    if (!/^https?:$/.test(url.protocol)) return;
    if (url.pathname === doc.location.pathname && url.search === doc.location.search && url.hash) return;
    link.target = "_top";
  });
  doc.addEventListener("toggle", syncMobileOverlay, true);
  for (const type of ["pointerdown", "click", "keydown"])
    doc.addEventListener(
      type,
      () => before.set(target, { x: scrollX, y: scrollY, stageY: $("viewport").scrollTop }),
      true,
    );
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
        const suffix = theme === "light" ? "-light" : "";
        const match = attr.value.match(
          /(?:^|\/)gallery\/img\/(house_exterior|apartment_exterior|modern_interior|outdoor_space)(?:-light)?\.jpg$/,
        );
        if (match && !/^[a-z]+:/i.test(attr.value) && !attr.value.startsWith("//")) {
          node.setAttribute("src", new URL(`../gallery/img/${match[1]}${suffix}.jpg`, location.href).href);
          continue;
        }
        // The example dataset's own photos: a property folder and a file, nothing else.
        const media = attr.value.match(
          /(?:^|\/)(media\/[a-z-]+\/(?:tour\/)?[\w-]+-(?:480|960|1600|2048)\.(?:jpg|webp))$/,
        );
        if (media && !/^[a-z]+:/i.test(attr.value) && !attr.value.startsWith("//")) {
          // The shared theme script decides which photos have a light version.
          const path = globalThis.UniformDocsTheme?.swapUrl(media[1], theme === "light") ?? media[1];
          node.setAttribute("src", new URL(`../${path}`, location.href).href);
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
  updateActions();
}
function save() {
  drafts.set(active.id, {
    code: $("editor").value,
    title: $("sample-title").value,
    state: $("variant").value,
    mode,
  });
}
// Reset is quiet and off while the pattern still matches its starting point.
function isDirty() {
  return $("editor").value !== active.render(active.title, active.states[0]);
}
function updateActions() {
  $("reset").disabled = !isDirty();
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
  $("pattern-name").textContent = active.name;
  $("pattern-description").textContent = active.description;
  document.querySelectorAll("[data-preset]").forEach((link) => {
    if (link.dataset.preset === active.id) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });
  render(false);
}
const open = (preset, push) => {
  save();
  select(preset);
  if (push && location.hash !== `#${preset.id}`) history.pushState(null, "", `#${preset.id}`);
};
$("starter-picker").addEventListener("change", () => {
  const preset = presets.find((preset) => preset.id === $("starter-picker").value);
  if (preset) open(preset, true);
});
// Each pattern has its own address. Without scripts the links open its static preview; with them they
// become the deep link and select in place.
for (const link of document.querySelectorAll("[data-preset]")) {
  const preset = presets.find((p) => p.id === link.dataset.preset);
  if (!preset) continue;
  link.setAttribute("href", `#${preset.id}`);
  link.addEventListener("click", (event) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.button) return;
    event.preventDefault();
    open(preset, true);
  });
}
$("variant").addEventListener("change", generate);
$("sample-title").addEventListener("input", generate);
$("editor").addEventListener("input", () => {
  mode = "markup";
  syncPreview();
  save();
  updateActions();
  clearTimeout(renderTimer);
  renderTimer = setTimeout(render, 250);
});
const say = (text) => {
  $("status").textContent = text;
};
$("reset").addEventListener("click", () => {
  save();
  const previous = drafts.get(active.id);
  const preset = active;
  drafts.delete(preset.id);
  select(preset);
  say("Pattern reset to its starting point.");
  const toast = globalThis.UniformInteractions?.toast;
  toast?.("Pattern reset.", {
    near: $("reset"),
    undo() {
      if (previous) drafts.set(preset.id, previous);
      select(preset);
      say("Your edits are back.");
    },
  });
});
$("copy").addEventListener("click", () => {
  globalThis.UniformInteractions.copyCode($("copy"), $("editor"), { status: $("status") });
});
// A badge shows when the preview differs from the page; activating it returns the preview to the page.
const themeBadge = document.createElement("button");
themeBadge.type = "button";
themeBadge.className = "u-button u-button--quiet";
themeBadge.hidden = true;
themeBadge.textContent = "Differs from page · Reset";
document.querySelector("[data-theme-choice]").closest(".u-segmented").after(themeBadge);
function syncThemeControls() {
  document.querySelectorAll("[data-theme-choice]").forEach((input) => {
    input.checked = input.dataset.themeChoice === theme;
  });
  themeBadge.hidden = theme === pageTheme();
}
function setPreviewTheme(next) {
  theme = next;
  syncThemeControls();
  render(false);
}
document
  .querySelectorAll("[data-theme-choice]")
  .forEach((input) =>
    input.addEventListener("change", () => setPreviewTheme((override = input.dataset.themeChoice))),
  );
themeBadge.addEventListener("click", () => setPreviewTheme(((override = null), pageTheme())));
document.addEventListener("uniform:theme", () => {
  if (override === null) setPreviewTheme(pageTheme());
  else syncThemeControls();
});
syncThemeControls();

// The device stage: Desktop fills the stage; Mobile is a phone frame that snaps to 390, 768 or 1280.
function setDevice() {
  const mobile = document.querySelector("[data-device]:checked").dataset.device === "mobile";
  const size = document.querySelector("[data-width]:checked").dataset.width;
  $("canvas").dataset.stage = mobile ? "mobile" : "desktop";
  $("canvas").dataset.size = size;
  $("size-group").hidden = !mobile;
  const stage = $("device");
  stage.classList.remove("g-device--settle");
  void stage.offsetWidth;
  stage.classList.add("g-device--settle");
  requestAnimationFrame(() => {
    for (const target of document.querySelectorAll("#device iframe")) sizePreview(target);
    updateStage();
  });
}
$("device").addEventListener("animationend", () => $("device").classList.remove("g-device--settle"));
document
  .querySelectorAll("[data-device], [data-width]")
  .forEach((input) => input.addEventListener("change", setDevice));
new ResizeObserver(() => requestAnimationFrame(updateStage)).observe($("device"));
$("viewport").addEventListener("scroll", updateStage, { passive: true });

document.querySelectorAll("[data-preview-mode]").forEach((input) =>
  input.addEventListener("change", () => {
    mode = input.dataset.previewMode;
    syncPreview();
    save();
  }),
);
$("back-to-live").addEventListener("click", () => {
  mode = "live";
  syncPreview();
  save();
});
function followLocation() {
  const [id, property] = location.hash.slice(1).split("/");
  const starter = presets.find((preset) => preset.id === id);
  if (starter && starter !== active) open(starter, false);
  if (property && /^property-[\w-]+$/.test(property)) {
    openProperty(new URL(`/playground/previews/${property}.html`, location.href), $("starter-picker"));
  }
}
window.addEventListener("hashchange", followLocation);
select(presets.find((preset) => `#${preset.id}` === location.hash.split("/")[0]) ?? presets[0]);
followLocation();
