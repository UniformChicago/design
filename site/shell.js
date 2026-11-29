import { icon } from "./icons.js";
// Shared header behavior for the documentation and the Playground: the three-state theme control.
// The one theme script (theme.js, loaded in <head>) resolves the stored choice, else the device setting,
// before first paint and exposes UniformDocsTheme. The control stays hidden until this runs.
const toggle = document.getElementById("s-theme");
const themeApi = globalThis.UniformDocsTheme;
if (toggle && themeApi) {
  const NAMES = { system: "System", light: "Light", dark: "Dark" };
  const NEXT = { system: "light", light: "dark", dark: "system" };
  // System draws a monitor; Light and Dark draw the sun and the moon, as before.
  const monitor =
    '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="20" height="14" x="2" y="3" rx="2"/><path d="M8 21h8"/><path d="M12 17v4"/></svg>';
  const sync = () => {
    const choice = themeApi.choice();
    toggle.dataset.uState = choice;
    // The name says the current state and what activating does.
    toggle.setAttribute("aria-label", `Theme: ${NAMES[choice]}. Switch to ${NAMES[NEXT[choice]]}.`);
    toggle.title = toggle.getAttribute("aria-label");
    if (!toggle.querySelector(".s-theme-icon")) {
      toggle.innerHTML = choice === "system" ? monitor : icon(choice === "light" ? "sun" : "moon");
    }
  };
  sync();
  toggle.hidden = false;
  document.addEventListener("uniform:theme", sync);
  toggle.addEventListener("click", () => {
    themeApi.next();
    const status = document.getElementById("s-status");
    if (status) {
      status.textContent = "";
      setTimeout(() => (status.textContent = `Theme: ${NAMES[themeApi.choice()]}`), 50);
    }
  });
}

// Warm the cache for the other page (docs <-> Playground) once this one is idle: its HTML, then the
// stylesheets and scripts it references, so the header link opens from cache. Skipped on Save-Data.
const other = document.querySelector("a[data-prefetch]");
if (other && !navigator.connection?.saveData) {
  const warm = async () => {
    try {
      const html = await (await fetch(other.href)).text();
      const refs = [...html.matchAll(/(?:href|src)="([^"]+\.(?:css|js)\?v=\w+)"/g)];
      await Promise.all(refs.map(([, ref]) => fetch(new URL(ref, other.href))));
    } catch {} // best effort: the link still works without it
  };
  const idle = () => (window.requestIdleCallback ? requestIdleCallback(warm) : setTimeout(warm, 500));
  if (document.readyState === "complete") idle();
  else addEventListener("load", idle, { once: true });
}

// Activating the current destination should keep the workspace and its drafts intact.
// Preserve native modified clicks and ordinary navigation from other pages.
const playground = document.querySelector('.s-pages a[aria-label="Playground"]');
playground?.addEventListener("click", (event) => {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const destination = new URL(playground.href);
  if (destination.origin === location.origin && destination.pathname === location.pathname)
    event.preventDefault();
});

// One quiet return control, shown only once the first viewport is behind the reader.
const returnLink = document.querySelector(".s-top");
if (returnLink) {
  returnLink.dataset.sFloating = "";
  const updateReturn = () => {
    returnLink.hidden = window.scrollY < window.innerHeight;
  };
  updateReturn();
  window.addEventListener("scroll", updateReturn, { passive: true });
  window.addEventListener("resize", updateReturn);
  // A page's own fixed bottom bar (marked data-s-bottom-bar) keeps its controls: the return control rises above
  // it by the bar's height, and settles back when the bar is hidden.
  const bar = document.querySelector("[data-s-bottom-bar]");
  if (bar && "ResizeObserver" in window) {
    const clear = () =>
      document.documentElement.style.setProperty(
        "--s-bottom-clearance",
        `${bar.getBoundingClientRect().height}px`,
      );
    new ResizeObserver(clear).observe(bar);
    clear();
  }
}

// A short, single reveal; the content and palette remain visible without scripting.
const themeInvite = document.querySelector(".s-theme-invite");
if (themeInvite && "IntersectionObserver" in window) {
  const reveal = new IntersectionObserver(
    (entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      themeInvite.dataset.sReveal = "";
      reveal.disconnect();
    },
    { threshold: 0.3 },
  );
  reveal.observe(themeInvite);
}
