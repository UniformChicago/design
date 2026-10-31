// The home's live products: one frame showing the chosen product at the chosen screen size, scaled to fit the
// column, in the chosen brand and in this page's light or dark setting. Without this script the frame shows
// the home search at the column's width, and the controls stay hidden.
const controls = document.querySelector("[data-h-controls]");
const box = document.querySelector("[data-h-frame]");
const frame = box?.querySelector("iframe");
const SIZES = { phone: [390, 780], tablet: [768, 900], desktop: [1280, 820] };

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
  // The screen size, at most the column's width. A wide screen is as tall as the page it shows (within
  // bounds), so the frame never ends in empty space; a phone or tablet keeps its screen's height.
  const fit = () => {
    const device = chosen("h-device")?.value;
    const [width, screen] = SIZES[device] ?? SIZES.desktop;
    let height = screen;
    if (device === "desktop") {
      // As tall as the screen allows below the scene's title and controls, and never taller than the page it
      // shows (a frame's scrollHeight is never less than the frame itself, so measure what the page draws).
      const body = frame.contentDocument?.body;
      const content =
        body && Math.ceil(Math.max(...[...body.children].map((el) => el.getBoundingClientRect().bottom)));
      const fits = Math.max(480, Math.min(innerHeight - 280, screen));
      if (content) height = Math.max(480, Math.min(fits, content));
    }
    const scale = Math.min(1, box.parentElement.clientWidth / width);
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

  frame.addEventListener("load", () => {
    dress();
    fit();
  });
  controls.addEventListener("change", (event) => {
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
}

// Sections rise in as they reach the screen. The attribute that hides them is set only here, so without the
// script (or for reduced motion, where the stylesheet moves nothing) every section is simply there.
const main = document.querySelector(".h-main");
// A browser with scroll timelines moves the scenes with the scroll itself (home.css); this is the fallback.
if (main && "IntersectionObserver" in window && !CSS.supports("animation-timeline: view()")) {
  main.dataset.hMotion = "";
  const seen = new IntersectionObserver(
    (entries) => {
      for (const entry of entries)
        if (entry.isIntersecting) {
          entry.target.dataset.hIn = "";
          seen.unobserve(entry.target);
        }
    },
    { threshold: 0.12 },
  );
  for (const section of main.querySelectorAll("[data-h-snap]")) seen.observe(section);
}

// The agent run: "Watch it build" replays the run, sped up: each step of the log lights in turn while the page
// it built assembles block by block in its frame. "Open the page it built" shows it full size in a dialog.
const run = document.querySelector(".h-run__view");
const log = document.querySelector("[data-h-log]");
const replay = document.querySelector("[data-h-replay]");
const still = matchMedia("(prefers-reduced-motion: reduce)");
if (run && log && replay) {
  replay.hidden = false;
  log.hidden = false;
  const steps = [...log.children];
  const blocks = () => [...(run.contentDocument?.querySelectorAll("main > *") ?? [])];
  let timers = [];
  const finish = () => {
    timers.forEach(clearTimeout);
    timers = [];
    delete log.dataset.hPlaying;
    steps.forEach((step) => (step.dataset.hDone = ""));
    blocks().forEach((block) => {
      block.style.removeProperty("opacity");
      block.style.removeProperty("transform");
    });
    replay.disabled = false;
  };
  replay.addEventListener("click", () => {
    if (still.matches) return finish();
    replay.disabled = true;
    log.dataset.hPlaying = "";
    steps.forEach((step) => delete step.dataset.hDone);
    const parts = blocks();
    // Set on the page from here (it is shown as the agent left it): each block fades and rises into place.
    parts.forEach((block) => {
      block.style.setProperty("transition", "opacity 0.4s ease-out, transform 0.4s ease-out");
      block.style.setProperty("opacity", "0");
      block.style.setProperty("transform", "translateY(16px)");
    });
    const beat = 700;
    steps.forEach((step, i) => timers.push(setTimeout(() => (step.dataset.hDone = ""), i * beat)));
    // The page appears from the fourth step, when the agent wrote it.
    parts.forEach((block, i) =>
      timers.push(
        setTimeout(
          () => {
            block.style.removeProperty("opacity");
            block.style.removeProperty("transform");
          },
          3 * beat + i * (beat / 2),
        ),
      ),
    );
    timers.push(setTimeout(finish, 3 * beat + parts.length * (beat / 2) + beat));
  });
  steps.forEach((step) => (step.dataset.hDone = ""));
}
const open = document.querySelector("[data-h-open]");
const dialog = document.getElementById("h-run-dialog");
if (open && dialog && typeof dialog.showModal === "function") {
  open.addEventListener("click", (event) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
    event.preventDefault();
    const view = dialog.querySelector("[data-h-dialog-view]");
    if (!view.src) view.src = open.href;
    dialog.showModal();
  });
}
