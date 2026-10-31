import { mountAtmosphere } from "./dist/waves.js";
import { say } from "./copy.js";

// The docs home. Each chapter proves its claim with a short demo, [data-h-demo], whose states are in the markup.
// The engine below moves data-h-step along the demo's timeline; home.css shows each state with opacity and
// transform. Without this script, or under reduced motion, the markup is the finished state.
//
// Markup vocabulary (all on elements inside a demo):
//   data-h-at="n" / data-h-to="m"  the element is on from step n until step m (data-h-on marks it)
//   data-h-out="n"                 leaves the layout at step n (it fades, the others slide into place)
//   data-h-type                    text that types in when the element comes on (data-h-type-ms sets the time)
//   data-h-current="a-b"           aria-current="step" from step a to b; data-h-complete="n" marks it done from n
//   data-h-progress="v" or "a>b"   --u-step-progress while current (a, then b halfway through the step)
//   data-h-expand="n" (details), data-h-pressed-at="n" (toggle button), data-h-select (a select's two values)
//   data-h-pane-at="1:0 3:1"       the console pane from each step

// ---- Timing: the one table. Milliseconds before each step; a demo finishes in 4 to 8 seconds. ---------------
const TIMING = {
  find: [1100, 1300, 1500, 1500], // arrive, price filter, search, save
  deal: [1200, 1300, 1300, 1500], // accepted, steps advance, activity, documents open
  brand: [1500, 1500, 1500, 1500], // Lakeshore, Prairie, Brick, back to Uniform
  run: [900, 1400, 1600, 1600, 1200], // read, set up, write, check, done
};
const BRANDS = ["uniform", "lakeshore", "prairie", "brick", "uniform"];
const CODE_LINES_PER_TICK = 3;
const CODE_TICK = 45;
const CODE_WINDOW = 28;
const HEADER = 64;

const reduce = matchMedia("(prefers-reduced-motion: reduce)");
const token = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
const motion = () => ({
  duration: parseFloat(token("--u-motion-duration-base")) || 0,
  easing: token("--u-motion-easing-enter") || "ease-out",
});
const scrollBehavior = () => (reduce.matches ? "auto" : "smooth");

// Preview presentation is separate from the archived agent output and the kit components.
const presentPreview = (frame) => {
  const doc = frame.contentDocument;
  if (!doc?.head || doc.location.href === "about:blank") return;
  doc.documentElement.dataset.hPreview = "agent";
  if (!doc.getElementById("h-preview-presentation")) {
    const link = doc.createElement("link");
    link.id = "h-preview-presentation";
    link.rel = "stylesheet";
    link.href = new URL("home-preview.css", location.href).href;
    doc.head.append(link);
  }
};

// ---- The engine -------------------------------------------------------------------------------------------
const demos = [...document.querySelectorAll("[data-h-demo]")].map((el) => {
  const name = el.dataset.hDemo;
  return { el, name, gaps: TIMING[name], step: 0, run: 0, state: "final", visible: false, timer: 0 };
});
const watched = new Set();
// Elements that leave but stay in the layout carry hidden in the finished markup; the engine owns it from then on.
const swaps = new Set(document.querySelectorAll("[data-h-demo] [data-h-to][hidden]:not([data-h-out])"));
const full = new WeakMap(); // the finished text of everything that types
const typing = new WeakMap();
const setText = (el, text) => {
  if (el.matches("input")) el.value = text;
  else el.textContent = text;
};
for (const demo of demos)
  for (const el of demo.el.querySelectorAll("[data-h-type]"))
    full.set(el, el.matches("input") ? el.value : el.textContent.replace(/\s+/g, " ").trim());

const type = (el, instant) => {
  cancelAnimationFrame(typing.get(el));
  const text = full.get(el) ?? "";
  if (instant) return setText(el, text);
  const ms = Number(el.dataset.hTypeMs) || 300;
  const start = performance.now();
  const tick = (now) => {
    const share = Math.min(1, (now - start) / ms);
    setText(el, text.slice(0, Math.ceil(text.length * share)));
    if (share < 1) typing.set(el, requestAnimationFrame(tick));
  };
  setText(el, "");
  typing.set(el, requestAnimationFrame(tick));
};

// Leaving the layout: fade, hide, and slide the others into place with transform only.
const leave = (elements) => {
  const { duration, easing } = motion();
  for (const el of elements) el.setAttribute("data-h-leaving", "");
  setTimeout(() => {
    const parents = new Set(elements.map((el) => el.parentElement));
    for (const parent of parents) {
      const stay = [...parent.children].filter((c) => !c.hidden && !elements.includes(c));
      const before = stay.map((c) => c.getBoundingClientRect());
      for (const el of elements) if (el.parentElement === parent) el.hidden = true;
      stay.forEach((c, i) => {
        const after = c.getBoundingClientRect();
        const dx = before[i].left - after.left;
        const dy = before[i].top - after.top;
        if ((dx || dy) && duration)
          c.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "none" }], {
            duration,
            easing,
          });
      });
    }
  }, motion().duration);
};

// Console panes, the streamed code and the page the agent built.
let source = null;
const getSource = () =>
  (source ??= fetch("runs/document-upload/index.html")
    .then((response) => (response.ok ? response.text() : ""))
    .catch(() => ""));
const streams = new WeakMap();
const streamCode = (demo, step, instant) => {
  const code = demo.el.querySelector("[data-h-code]");
  if (!code) return;
  clearInterval(streams.get(code));
  if (step < 2) return void (code.textContent = "");
  getSource().then((text) => {
    if (demo.step < 2) return;
    const lines = text.split("\n");
    const show = (count) =>
      (code.textContent = lines.slice(Math.max(0, count - CODE_WINDOW), count).join("\n"));
    if (instant || demo.step > 3) return show(lines.length);
    if (demo.step !== 3) return;
    let count = 0;
    streams.set(
      code,
      setInterval(() => {
        count = Math.min(lines.length, count + CODE_LINES_PER_TICK);
        show(count);
        if (count >= lines.length) clearInterval(streams.get(code));
      }, CODE_TICK),
    );
  });
};
const ensurePreview = (demo) => {
  const holder = demo.el.querySelector("[data-h-preview]");
  if (!holder || holder.querySelector("iframe")) return;
  // A phone shows the finished page behind its button, not a console.
  if (getComputedStyle(holder.closest(".h-window")).display === "none") return;
  const frame = document.createElement("iframe");
  frame.className = "h-run__frame";
  frame.title = "The page the agent built, live";
  frame.addEventListener("load", () => presentPreview(frame));
  frame.src = holder.dataset.hPreview;
  holder.append(frame);
};

const brandApi = {};
const HOOKS = {
  brand(demo, step) {
    brandApi.wear?.(BRANDS[step]);
    demo.el
      .querySelectorAll(".h-spec")
      .forEach((spec, i) => spec.toggleAttribute("data-h-active", i === step % 2));
  },
  run(demo, step, instant) {
    const win = demo.el.querySelector(".h-window");
    if (win) {
      const pane = (win.dataset.hPaneAt || "")
        .split(" ")
        .map((pair) => pair.split(":").map(Number))
        .filter(([from]) => step >= from)
        .at(-1);
      win.dataset.hPane = String(pane ? pane[1] : 0);
    }
    streamCode(demo, step, instant);
    if (step >= 4) ensurePreview(demo);
  },
};

const progressTimers = new WeakMap();
const showProgress = (li, step, instant, gap) => {
  const tokens = li.dataset.hProgress.trim().split(/\s+/);
  const index = Math.min(step, tokens.length - 1);
  if (li._pi === index) return;
  li._pi = index;
  const [a, b] = tokens[index].split(">");
  clearTimeout(progressTimers.get(li));
  li.style.setProperty("--u-step-progress", instant || b === undefined ? (b ?? a) : a);
  if (!instant && b !== undefined)
    progressTimers.set(
      li,
      setTimeout(() => li.style.setProperty("--u-step-progress", b), gap / 2),
    );
};

// Put a demo in the state of one step. instant skips the arriving and leaving motion.
const apply = (demo, step, instant = false) => {
  demo.step = step;
  const { el } = demo;
  el.dataset.hStep = String(step);
  const leaving = [];
  for (const node of el.querySelectorAll("[data-h-at], [data-h-to]")) {
    const on = step >= Number(node.dataset.hAt ?? -Infinity) && step < Number(node.dataset.hTo ?? Infinity);
    node.toggleAttribute("data-h-on", on);
    if (swaps.has(node)) node.hidden = !on;
    if (node.hasAttribute("data-h-type")) {
      if (on) type(node, instant || reduce.matches);
      else {
        cancelAnimationFrame(typing.get(node));
        setText(node, "");
      }
    }
  }
  for (const node of el.querySelectorAll("[data-h-out]")) {
    const keep = step < Number(node.dataset.hOut);
    if (keep) {
      node.hidden = false;
      node.removeAttribute("data-h-leaving");
    } else if (!node.hidden) {
      if (instant) node.hidden = true;
      else leaving.push(node);
    }
  }
  if (leaving.length) leave(leaving);
  for (const li of el.querySelectorAll("[data-h-current], [data-h-complete], [data-h-progress]")) {
    const [from, to = "Infinity"] = (li.dataset.hCurrent ?? "").split("-");
    const current = li.dataset.hCurrent !== undefined && step >= Number(from) && step < Number(to);
    if (li.dataset.hCurrent !== undefined) {
      if (current) li.setAttribute("aria-current", "step");
      else li.removeAttribute("aria-current");
    }
    if (li.dataset.hComplete !== undefined) {
      if (step >= Number(li.dataset.hComplete)) li.setAttribute("data-u-complete", "true");
      else li.removeAttribute("data-u-complete");
    }
    if (li.dataset.hProgress !== undefined) {
      if (current) showProgress(li, step, instant, demo.gaps[step - 1] ?? 1000);
      else li._pi = -1;
    }
  }
  for (const node of el.querySelectorAll("details[data-h-expand]"))
    node.open = step >= Number(node.dataset.hExpand);
  for (const node of el.querySelectorAll("[data-h-pressed-at]"))
    node.setAttribute("aria-pressed", String(step >= Number(node.dataset.hPressedAt)));
  for (const node of el.querySelectorAll("select[data-h-select]")) {
    const [before, after] = node.dataset.hSelect.split(" ");
    node.value = step >= Number(node.dataset.hSelectAt) ? after : before;
  }
  HOOKS[demo.name]?.(demo, step, instant);
};

const sleep = (demo, ms) => new Promise((done) => (demo.timer = setTimeout(done, ms)));
// The arrival of content goes through the kit's loading(), so its skeleton, busy state and arrival are the kit's.
const wait = (demo, next, ms) => {
  const region = demo.el.querySelector("[data-u-region]");
  const indicator = region?.querySelector("[data-u-loading]");
  const loading = globalThis.UniformInteractions?.loading;
  if (loading && indicator && next === Number(indicator.dataset.hTo))
    return loading(region, sleep(demo, ms), { delay: 0 });
  return sleep(demo, ms);
};

const tally = document.querySelector("[data-h-tally]");
const tallyLine = tally?.querySelector("[data-h-tally-line]");
const marks = tally ? [...tally.querySelectorAll("[data-h-mark]")] : [];
const rail = document.querySelector("[data-h-rail]");
const railLinks = rail ? [...rail.querySelectorAll("a")] : [];
const keepTally = () => {
  for (const mark of marks) mark.toggleAttribute("data-h-done", watched.has(mark.dataset.hMark));
  for (const link of railLinks) link.toggleAttribute("data-h-done", watched.has(link.hash.slice(1)));
  if (tallyLine)
    tallyLine.textContent =
      watched.size === 0
        ? `${marks.length} short demos above`
        : watched.size === marks.length
          ? `You watched all ${marks.length} demos`
          : `You watched ${watched.size} of ${marks.length} demos`;
};

const finish = (demo) => {
  demo.state = "done";
  demo.el.dataset.hState = "done";
  watched.add(demo.el.closest("[id]").id);
  keepTally();
  if (demo.announce) {
    demo.announce = false;
    say(demo.el.querySelector(".h-demo__result")?.textContent.trim() ?? "");
  }
};

// One function plays a demo from where it is; replaying resets it and plays it again.
const play = async (demo) => {
  const run = ++demo.run;
  demo.state = "playing";
  demo.el.dataset.hState = "playing";
  apply(demo, demo.step, true);
  while (demo.step < demo.gaps.length) {
    const next = demo.step + 1;
    await wait(demo, next, demo.gaps[demo.step]);
    if (demo.run !== run) return;
    apply(demo, next);
  }
  finish(demo);
};
const stop = (demo, state) => {
  demo.run++;
  clearTimeout(demo.timer);
  demo.state = state;
  demo.el.dataset.hState = state;
};
const replay = (demo) => {
  stop(demo, "idle");
  apply(demo, 0, true);
  demo.announce = true;
  say("Replaying");
  play(demo);
};

// ---- Starting, pausing and the first frame --------------------------------------------------------------------
// The stage is what must be on screen (the run demo also carries the agent picker below it).
const stageOf = (demo) => demo.el.querySelector(".h-demo__stage") ?? demo.el;
const byElement = new Map(demos.map((demo) => [stageOf(demo), demo]));
let brandReady = () => {};

const remeasure = (demo) => {
  for (const el of demo.el.querySelectorAll("[data-h-reserve]")) {
    el.style.removeProperty("--h-reserve");
    setText(el, full.get(el) ?? el.textContent);
    el.style.setProperty("--h-reserve", `${el.offsetHeight}px`);
  }
  if (!reduce.matches) apply(demo, demo.step, true);
};

for (const demo of demos) {
  const seconds = demo.el.querySelector("[data-h-seconds]");
  if (seconds) seconds.textContent = String(Math.round(demo.gaps.reduce((a, b) => a + b, 0) / 1000));
  const button = demo.el.querySelector("[data-h-replay]");
  if (button) {
    button.hidden = reduce.matches;
    button.addEventListener("click", () => replay(demo));
  }
  if (!reduce.matches) {
    demo.state = "idle";
    demo.el.dataset.hState = "idle";
    demo.el.querySelectorAll("[data-h-reserve]").length && remeasure(demo);
    apply(demo, 0, true);
  }
}

const io = new IntersectionObserver(
  (entries) => {
    for (const entry of entries) {
      const demo = byElement.get(entry.target);
      const need = Math.min(0.6, (innerHeight * 0.5) / Math.max(1, entry.boundingClientRect.height));
      const visible = entry.isIntersecting && entry.intersectionRatio >= need - 0.02;
      if (visible === demo.visible) continue;
      demo.visible = visible;
      if (visible) {
        if (demo.name === "brand") brandReady();
        if (reduce.matches) {
          if (demo.name === "run") ensurePreview(demo);
          finish(demo);
        } else if (demo.state === "idle" || demo.state === "paused") play(demo);
      } else if (demo.state === "playing") stop(demo, "paused");
    }
  },
  { threshold: Array.from({ length: 21 }, (_, i) => i / 20) },
);
for (const demo of demos) io.observe(stageOf(demo));

let width = innerWidth;
addEventListener("resize", () => {
  if (innerWidth === width) return;
  width = innerWidth;
  for (const demo of demos) if (demo.el.querySelector("[data-h-reserve]")) remeasure(demo);
});

// Saving a home is a real toggle.
for (const button of document.querySelectorAll("[data-h-save]"))
  button.addEventListener("click", () => {
    const on = button.getAttribute("aria-pressed") !== "true";
    button.setAttribute("aria-pressed", String(on));
    say(on ? "Saved" : "Removed from saved");
  });

// ---- Make it yours: the palettes dress both specimens; the checks are the contrast the browser renders -----------
const brandDemo = demos.find((demo) => demo.name === "brand");
const specs = brandDemo ? [...brandDemo.el.querySelectorAll(".h-spec")] : [];
const palettes = brandDemo ? [...brandDemo.el.querySelectorAll('input[name="h-palette"]')] : [];
const fileName = brandDemo?.el.querySelector("[data-h-file]");
const fileSize = brandDemo?.el.querySelector("[data-h-size]");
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
    const out = brandDemo.el.querySelector(`[data-h-ratio="${key}"]`);
    if (out && Number.isFinite(value)) out.textContent = `${value.toFixed(1)}:1`;
  }
};
const showSize = (brand) => {
  if (fileSize) fileSize.textContent = sizes[brand] ? `About ${Math.ceil(sizes[brand] / 1024)} KB.` : "";
};
brandApi.wear = (brand) => {
  if (!specs.length || specs[0].dataset.uBrand === brand) return;
  for (const spec of specs) spec.dataset.uBrand = brand;
  const input = palettes.find((radio) => radio.value === brand);
  if (input) input.checked = true;
  if (fileName) fileName.textContent = brand;
  showSize(brand);
  requestAnimationFrame(measure);
};
if (brandDemo) {
  // Touching the palettes ends the cycle: the reader's choice stays.
  const fieldset = brandDemo.el.querySelector(".h-palettes");
  const touched = () => {
    if (brandDemo.state === "playing" || brandDemo.state === "paused" || brandDemo.state === "idle")
      stop(brandDemo, "stopped");
  };
  fieldset.addEventListener("pointerdown", touched);
  fieldset.addEventListener("keydown", touched);
  for (const radio of palettes) radio.addEventListener("change", () => brandApi.wear(radio.value));
  let loaded = false;
  brandReady = () => {
    if (loaded) return;
    loaded = true;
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
        showSize(specs[0]?.dataset.uBrand);
      })
      .catch(() => {});
  };
  requestAnimationFrame(measure);
}

// ---- Atmosphere: at most one canvas animates at a time, and only while it is on screen ----------------------------
const watch = (canvas, target, away) => {
  if (!canvas) return;
  let dispose = null;
  new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting) {
      canvas.toggleAttribute("data-h-away", false);
      dispose ??= mountAtmosphere(canvas);
    } else {
      dispose?.();
      dispose = null;
      if (away) canvas.setAttribute("data-h-away", "");
    }
  }).observe(target);
};
watch(document.getElementById("atmosphere"), document.querySelector(".h-main"), false);
const finale = document.getElementById("get-started");
watch(finale?.querySelector("[data-h-atmosphere]"), finale, false);

// ---- Chapters: the rail, the tally, and the arrow keys ----------------------------------------------------------------
const scenes = [...document.querySelectorAll("[data-h-scene]")];
const top = (scene) => scene.getBoundingClientRect().top + scrollY - HEADER;
if (rail) {
  rail.hidden = false;
  for (const link of railLinks) {
    const label = document.createElement("span");
    label.textContent = link.textContent;
    link.replaceChildren(label);
  }
}
if (tally) tally.hidden = false;
keepTally();

let ticking = false;
const update = () => {
  ticking = false;
  const current =
    scenes.findLast((scene) => scene.getBoundingClientRect().top <= HEADER + innerHeight * 0.4) ?? scenes[0];
  for (const link of railLinks) {
    if (link.hash.slice(1) === current?.id) link.setAttribute("aria-current", "step");
    else link.removeAttribute("aria-current");
  }
};
addEventListener(
  "scroll",
  () => {
    if (!ticking) {
      ticking = true;
      requestAnimationFrame(update);
    }
  },
  { passive: true },
);
update();

// "Open the page it built" shows it full size in a dialog, so the reader never leaves the home.
const open = document.querySelector("[data-h-open]");
const dialog = document.getElementById("h-run-dialog");
if (open && dialog && typeof dialog.showModal === "function") {
  open.addEventListener("click", (event) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
    event.preventDefault();
    const holder = dialog.querySelector("[data-h-dialog-view]");
    if (!holder.firstElementChild) {
      const view = document.createElement("iframe");
      view.className = "h-dialog__view";
      view.title = "The page the agent built, full size";
      view.addEventListener("load", () => presentPreview(view));
      view.src = open.href;
      holder.append(view);
    }
    dialog.showModal();
  });
}

// The kit's behaviors the home uses: loading() for the arrival, tabs for the agent picker.
globalThis.UniformInteractions?.mount?.(document);

// One viewport, with explicit navigation and addressable views. Without JS the document remains readable.
const stage = document.querySelector(".h-main");
const stageNav = stage.querySelector(".h-stage-nav");
const viewTabs = [...stageNav.querySelectorAll('[role="tab"]')];
const viewPanels = viewTabs.map((tab) => document.getElementById(tab.getAttribute("aria-controls")));
function showView(id, focusPanel = false) {
  const target = viewPanels.find((panel) => panel.id === id) ?? viewPanels[0];
  for (const [index, panel] of viewPanels.entries()) {
    const active = panel === target;
    panel.hidden = !active;
    panel.setAttribute("role", "tabpanel");
    panel.setAttribute("aria-labelledby", viewTabs[index].id);
    panel.tabIndex = -1;
    viewTabs[index].setAttribute("aria-selected", String(active));
    viewTabs[index].tabIndex = active ? 0 : -1;
  }
  if (focusPanel) target.focus({ preventScroll: true });
}
stage.dataset.hStage = "";
stageNav.hidden = false;
showView(location.hash.slice(1));
for (const tab of viewTabs) {
  tab.addEventListener("click", () => {
    const id = tab.getAttribute("aria-controls");
    history.pushState(null, "", `#${id}`);
    showView(id);
  });
  tab.addEventListener("keydown", (event) => {
    const index = viewTabs.indexOf(tab);
    let next;
    if (event.key === "ArrowRight") next = (index + 1) % viewTabs.length;
    if (event.key === "ArrowLeft") next = (index + viewTabs.length - 1) % viewTabs.length;
    if (event.key === "Home") next = 0;
    if (event.key === "End") next = viewTabs.length - 1;
    if (next === undefined) return;
    event.preventDefault();
    viewTabs[next].focus();
    viewTabs[next].click();
  });
}
for (const link of stage.querySelectorAll('a[href^="#"]')) {
  const id = link.hash.slice(1);
  if (!viewPanels.some((panel) => panel.id === id)) continue;
  link.addEventListener("click", (event) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
    event.preventDefault();
    history.pushState(null, "", `#${id}`);
    showView(id, true);
  });
}
addEventListener("popstate", () => showView(location.hash.slice(1)));
addEventListener("hashchange", () => showView(location.hash.slice(1)));
