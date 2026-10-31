import { mountAtmosphere } from "./dist/waves.js";

// The docs home tells its story in scenes. Each scene is its finished state in the flow until this script pins
// it (a wide, tall enough screen without reduced motion): then the scene is a scroll track several screens long,
// its stage stays on screen, and scrolling plays it step by step. The scene's progress is --p (0 to 1) and its
// step is data-h-step; the stylesheet moves only transform and opacity from them. A rail shows the reader where
// they are and what they have seen, and the arrow keys move a step at a time.
const main = document.querySelector(".h-main");
const HEADER = 64;

// ---- The live products ----------------------------------------------------------------------------------
// One frame shows the chosen product at the chosen screen size, scaled to fit the column, in the chosen brand
// and in this page's light or dark setting. Without this script the frame shows the home search at the
// column's width, and the controls stay hidden.
const controls = document.querySelector("[data-h-controls]");
const box = document.querySelector("[data-h-frame]");
const frame = box?.querySelector("iframe");
const SIZES = { phone: [390, 780], tablet: [768, 900], desktop: [1280, 820] };
const stage = {};

if (controls && frame) {
  controls.hidden = false;
  const chosen = (name) => controls.querySelector(`input[name="${name}"]:checked`);
  const dark = matchMedia("(prefers-color-scheme: dark)");
  const theme = () => document.documentElement.dataset.uTheme || (dark.matches ? "dark" : "light");

  // A narrow column starts on the phone size, so the product is readable where the reader is.
  if (box.parentElement.clientWidth < SIZES.tablet[0]) {
    const phone = controls.querySelector('input[name="h-device"][value="phone"]');
    if (phone) phone.checked = true;
  }
  // The screen size, at most the column's width and the room the scene leaves for it.
  const fit = () => {
    const device = chosen("h-device")?.value;
    const [width, screen] = SIZES[device] ?? SIZES.desktop;
    const pinned = main?.hasAttribute("data-h-pinned");
    const room = innerHeight - HEADER - (pinned ? 300 : 200);
    let height = screen;
    if (device === "desktop") {
      // Never taller than the page it shows (a frame's scrollHeight is never less than the frame itself, so
      // measure what the page draws).
      const body = frame.contentDocument?.body;
      const content =
        body && Math.ceil(Math.max(...[...body.children].map((el) => el.getBoundingClientRect().bottom)));
      height = Math.max(420, Math.min(room, screen, content || screen));
    }
    const fitsWidth = box.parentElement.clientWidth / width;
    const fitsHeight = pinned ? Math.max(0.3, room / height) : 1;
    const scale = Math.min(1, fitsWidth, fitsHeight);
    box.style.setProperty("--h-w", `${width}px`);
    box.style.setProperty("--h-h", `${height}px`);
    box.style.setProperty("--h-scale", String(scale));
  };

  // The brand and the theme, inside the frame. The brand styles are generated from the theme builder's samples.
  const dress = () => {
    const doc = frame.contentDocument;
    if (!doc?.head || doc.location.href === "about:blank") return;
    if (!doc.getElementById("h-brands")) {
      const link = doc.createElement("link");
      link.id = "h-brands";
      link.rel = "stylesheet";
      link.href = new URL("home-brands.css", location.href).href;
      doc.head.append(link);
    }
    const root = doc.documentElement;
    root.dataset.uBrand = chosen("h-brand")?.value ?? "uniform";
    root.dataset.uThemePinned = "";
    root.dataset.uTheme = theme();
  };
  // A change of size, product or brand crossfades the frame.
  const blink = () => {
    box.dataset.hChanging = "";
    setTimeout(() => delete box.dataset.hChanging, 250);
  };
  const choose = (name, value) => {
    const input = controls.querySelector(`input[name="${name}"][value="${value}"]`);
    if (!input || input.checked) return;
    input.checked = true;
    blink();
    if (name === "h-product") {
      frame.title = input.dataset.hTitle;
      frame.src = input.value;
    } else {
      fit();
      dress();
    }
  };

  frame.addEventListener("load", () => {
    dress();
    fit();
  });
  controls.addEventListener("change", (event) => {
    // The reader took the controls: the scene stops choosing for them.
    stage.taken = true;
    blink();
    if (event.target.name === "h-product") {
      frame.title = event.target.dataset.hTitle;
      frame.src = event.target.value;
    } else {
      fit();
      dress();
    }
  });
  new ResizeObserver(fit).observe(box.parentElement);
  new MutationObserver(dress).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-u-theme"],
  });
  dark.addEventListener("change", dress);
  fit();
  dress();
  Object.assign(stage, { choose, fit });
}

// ---- Scenes -------------------------------------------------------------------------------------------------
const scenes = main ? [...main.querySelectorAll("[data-h-scene]")] : [];
const pinnable = matchMedia(
  "(min-width: 48em) and (min-height: 40em) and (prefers-reduced-motion: no-preference)",
);
const steps = (scene) => Number(scene.dataset.hSteps) || 1;
const isPinned = () => Boolean(main?.hasAttribute("data-h-pinned"));
const track = (scene) => Math.max(0, scene.offsetHeight - (innerHeight - HEADER));
const top = (scene) => scene.getBoundingClientRect().top + scrollY - HEADER;
const clamp = (value) => Math.min(1, Math.max(0, value));
const progress = (scene) => {
  if (!isPinned() || !track(scene)) return 1;
  return clamp((scrollY - top(scene)) / track(scene));
};

// What a scene does when it reaches a step. The products scene shows the search, then a phone, then cycles
// brands, until the reader takes the controls.
const BRANDS = ["lakeshore", "prairie", "brick", "uniform"];
let cycle = 0;
const onStep = {
  "h-live"(step) {
    clearInterval(cycle);
    if (stage.taken || !stage.choose || !isPinned()) return;
    if (step === 0) {
      stage.choose("h-product", "workflows/previews/map.html");
      stage.choose("h-device", "desktop");
      stage.choose("h-brand", "uniform");
    } else if (step === 1) stage.choose("h-device", "phone");
    else if (step === 2) {
      stage.choose("h-device", "desktop");
      let i = 0;
      cycle = setInterval(() => {
        if (stage.taken) return clearInterval(cycle);
        stage.choose("h-brand", BRANDS[i++ % BRANDS.length]);
      }, 1400);
    }
  },
};

// The agent run, from the scene's progress. The brief types into the chat (first quarter); the terminal shows
// what the agent ran, line by line (second); the code it wrote streams into index.html (third); then the preview
// assembles block by block and the results count up (last). Without pinning everything is shown finished.
const run = document.getElementById("h-run");
const typed = run?.querySelector("[data-h-type]");
const brief = typed?.textContent.replace(/\s+/g, " ").trim() ?? "";
const log = run ? [...run.querySelectorAll("[data-h-log] > li")] : [];
const windowBox = run?.querySelector(".h-window");
const code = run?.querySelector("[data-h-code]");
const view = run?.querySelector(".h-run__view");
const stats = run
  ? [...run.querySelectorAll(".h-stats strong")].map((el) => [el, Number(el.textContent)])
  : [];
let source = "";
if (run)
  fetch("runs/document-upload/index.html")
    .then((response) => (response.ok ? response.text() : ""))
    .then((text) => (source = text))
    .catch(() => {});
const playRun = (p) => {
  if (!run) return;
  const pinned = isPinned();
  const part = (from) => clamp((p - from) * 4);
  const step = pinned ? Math.min(3, Math.floor(p * 4)) : 3;
  if (typed) {
    const next = pinned ? brief.slice(0, Math.round(brief.length * part(0))) : brief;
    if (typed.textContent !== next) typed.textContent = next;
  }
  if (windowBox) {
    const pane = String(step === 3 ? 2 : step === 2 ? 1 : 0);
    if (!pinned) delete windowBox.dataset.hPane;
    else if (windowBox.dataset.hPane !== pane) windowBox.dataset.hPane = pane;
  }
  log.forEach((li, i) => li.toggleAttribute("data-h-lit", !pinned || part(0.25) > i / log.length));
  if (code && pinned && source) {
    const lines = source.split("\n");
    const count = Math.round(lines.length * part(0.5));
    // The pane shows the latest lines, as an editor would while they are written.
    const text = lines.slice(Math.max(0, count - 32), count).join("\n");
    if (code.textContent !== text) code.textContent = text;
  }
  for (const [el, value] of stats) {
    const shown = String(pinned ? Math.round(value * clamp(part(0.75) * 1.6)) : value);
    if (el.textContent !== shown) el.textContent = shown;
  }
  const blocks = [...(view?.contentDocument?.querySelectorAll("main > *") ?? [])];
  blocks.forEach((block, i) => {
    const on = !pinned || part(0.75) > i / Math.max(1, blocks.length);
    // Set on the page from here (it is shown as the agent left it): each block fades and rises into place.
    block.style.setProperty("transition", "opacity 0.35s ease-out, transform 0.35s ease-out");
    block.style.setProperty("opacity", on ? "1" : "0");
    block.style.setProperty("transform", on ? "none" : "translateY(16px)");
  });
};
view?.addEventListener("load", () => playRun(progress(run)));

// Your brand: the palettes dress both specimens; the checks are the contrast the browser actually renders
// (WCAG ratios, the lower of light and dark); the file is the chosen brand's stylesheet and its real size.
// Pinned and before the reader picks, the first step walks the four brands as they scroll.
const themeScene = document.getElementById("h-theme");
const specs = themeScene ? [...themeScene.querySelectorAll(".h-spec")] : [];
const palettes = themeScene ? [...themeScene.querySelectorAll('input[name="h-palette"]')] : [];
const fileName = themeScene?.querySelector("[data-h-file]");
const fileSize = themeScene?.querySelector("[data-h-size]");
const sizes = {};
const luminance = (rgb) => {
  const [r, g, b] = (rgb.match(/[\d.]+/g) ?? []).slice(0, 3).map((v) => {
    const c = Number(v) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};
const measure = () => {
  const lowest = { button: Infinity, text: Infinity, link: Infinity };
  for (const spec of specs) {
    const surface = getComputedStyle(spec).backgroundColor;
    const button = getComputedStyle(spec.querySelector('[data-h-measure="button"]'));
    lowest.button = Math.min(lowest.button, ratio(button.color, button.backgroundColor));
    lowest.text = Math.min(
      lowest.text,
      ratio(getComputedStyle(spec.querySelector(".u-card__title")).color, surface),
    );
    lowest.link = Math.min(
      lowest.link,
      ratio(getComputedStyle(spec.querySelector('[data-h-measure="link"]')).color, surface),
    );
  }
  for (const [key, value] of Object.entries(lowest)) {
    const out = themeScene.querySelector(`[data-h-ratio="${key}"]`);
    if (out && Number.isFinite(value)) out.textContent = `${value.toFixed(1)}:1`;
  }
};
let brandTaken = false;
const wear = (brand) => {
  if (!specs.length || specs[0].dataset.uBrand === brand) return;
  for (const spec of specs) {
    spec.dataset.uBrand = brand;
    spec.dataset.hChanging = "";
    setTimeout(() => delete spec.dataset.hChanging, 200);
  }
  const input = palettes.find((radio) => radio.value === brand);
  if (input) input.checked = true;
  if (fileName) fileName.textContent = brand;
  if (fileSize) fileSize.textContent = sizes[brand] ? `About ${Math.ceil(sizes[brand] / 1024)} KB.` : "";
  requestAnimationFrame(measure);
};
for (const radio of palettes)
  radio.addEventListener("change", () => {
    brandTaken = true;
    wear(radio.value);
  });
if (themeScene) {
  Promise.all([
    fetch("home-brands.css").then((r) => (r.ok ? r.text() : "")),
    fetch("dist/uniform.css").then((r) => (r.ok ? r.text() : "")),
  ])
    .then(([samples, uniform]) => {
      sizes.uniform = new Blob([uniform]).size;
      for (const block of samples.split("/* @uniformchicago/design").slice(1)) {
        const id = block.match(/Brand "([\w-]+)"/)?.[1];
        if (id) sizes[id] = new Blob([block]).size;
      }
      if (fileSize && sizes[specs[0]?.dataset.uBrand])
        fileSize.textContent = `About ${Math.ceil(sizes[specs[0].dataset.uBrand] / 1024)} KB.`;
    })
    .catch(() => {});
  requestAnimationFrame(measure);
}
const playTheme = (p) => {
  if (brandTaken || !isPinned() || !palettes.length) return;
  const order = ["uniform", "lakeshore", "prairie", "brick"];
  wear(order[Math.min(order.length - 1, Math.floor(clamp(p * 3) * order.length))]);
};

// The rail: one link per scene, the current one marked, the ones the reader has seen through marked done.
const rail = document.querySelector("[data-h-rail]");
const railLinks = rail ? [...rail.querySelectorAll("a")] : [];
for (const link of railLinks) {
  const label = document.createElement("span");
  label.textContent = link.textContent;
  link.replaceChildren(label);
}
const seen = new Set();

// The finale's tally: what the reader has seen of the three middle scenes, each a way back if they skipped it.
const tally = document.querySelector("[data-h-tally]");
const tallyLine = tally?.querySelector("[data-h-tally-line]");
const marks = tally ? [...tally.querySelectorAll("[data-h-mark]")] : [];
if (tally) tally.hidden = false;
const keepTally = () => {
  if (!tally) return;
  const done = marks.filter((mark) => seen.has(mark.dataset.hMark) || !isPinned());
  marks.forEach((mark) => mark.toggleAttribute("data-h-done", done.includes(mark)));
  tallyLine.textContent =
    done.length === marks.length
      ? "You've seen the whole story."
      : `You've seen ${done.length} of ${marks.length}. The rest is a click away:`;
};
// The finale's atmosphere: the same moving contour lines as the promise, mounted on its own canvas.
const finaleCanvas = document.querySelector("[data-h-atmosphere]");
if (finaleCanvas) mountAtmosphere(finaleCanvas);

let ticking = false;
const update = () => {
  ticking = false;
  for (const scene of scenes) {
    const p = progress(scene);
    scene.style.setProperty("--p", p.toFixed(4));
    const n = steps(scene);
    const step = Math.min(n - 1, Math.floor(p * n));
    if (scene.dataset.hStep !== String(step)) {
      scene.dataset.hStep = String(step);
      scene
        .querySelectorAll("[data-h-steps-list] > li")
        .forEach((li, i) => li.toggleAttribute("data-h-current", i === step));
      onStep[scene.id]?.(step);
    }
    if (scene === run) playRun(p);
    if (scene === themeScene) playTheme(p);
    if (p >= 0.98 && scene.getBoundingClientRect().top < innerHeight * 0.5) seen.add(scene.id);
  }
  const current =
    scenes.findLast((scene) => scene.getBoundingClientRect().top <= HEADER + innerHeight * 0.4) ?? scenes[0];
  for (const link of railLinks) {
    const id = link.hash.slice(1);
    link.toggleAttribute("data-h-done", seen.has(id) && id !== current?.id);
    if (id === current?.id) link.setAttribute("aria-current", "step");
    else link.removeAttribute("aria-current");
  }
  main?.style.setProperty("--h-seen", String(seen.size / Math.max(1, scenes.length)));
  keepTally();
};
const schedule = () => {
  if (ticking) return;
  ticking = true;
  requestAnimationFrame(update);
};
const layout = () => {
  main?.toggleAttribute("data-h-pinned", pinnable.matches);
  if (rail) rail.hidden = !pinnable.matches;
  for (const scene of scenes) delete scene.dataset.hStep;
  stage.fit?.();
  update();
};
if (main && scenes.length) {
  addEventListener("scroll", schedule, { passive: true });
  addEventListener("resize", schedule);
  pinnable.addEventListener("change", layout);
  layout();
}

// The arrow keys move a step at a time: Down or Right to the next step (or the next scene), Up or Left back.
// They stay with whatever owns them (a field, a segmented control, a frame, a dialog), and modified keys are left
// alone.
const stops = () =>
  scenes
    .flatMap((scene) => {
      const n = isPinned() ? steps(scene) : 1;
      return Array.from({ length: n }, (_, i) =>
        Math.round(top(scene) + (track(scene) * i) / n + (i ? 2 : 0)),
      );
    })
    .sort((a, b) => a - b);
addEventListener("keydown", (event) => {
  const next = event.key === "ArrowDown" || event.key === "ArrowRight";
  const back = event.key === "ArrowUp" || event.key === "ArrowLeft";
  if (!(next || back) || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  if (
    event.target.closest?.("input, select, textarea, [contenteditable], iframe, dialog[open], .u-segmented")
  )
    return;
  const all = stops();
  const target = next ? all.find((y) => y > scrollY + 4) : all.findLast((y) => y < scrollY - 4);
  if (target === undefined) return;
  event.preventDefault();
  scrollTo({ top: target, behavior: pinnable.matches ? "smooth" : "auto" });
});

// "Open the page it built" shows it full size in a dialog, so the reader never leaves the home.
const open = document.querySelector("[data-h-open]");
const dialog = document.getElementById("h-run-dialog");
if (open && dialog && typeof dialog.showModal === "function") {
  open.addEventListener("click", (event) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
    event.preventDefault();
    const frameView = dialog.querySelector("[data-h-dialog-view]");
    if (!frameView.src) frameView.src = open.href;
    dialog.showModal();
  });
}
