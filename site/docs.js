import { say } from "./copy.js";
// Docs-site enhancements: copy buttons and the current section in the sidebar (theme toggle: shell.js).
// The page reads fine without it; the buttons stay hidden until this runs.
// Deep links: the browser's own jump on load is instant. Widgets mount and fonts load after it, so the
// target is kept at the top until the person scrolls or the page settles. Clicks on in-page links
// scroll smoothly (the stylesheet leaves reduced motion alone).
const hashTarget = () => {
  try {
    return location.hash.length > 1
      ? document.getElementById(decodeURIComponent(location.hash.slice(1)))
      : null;
  } catch {
    return null;
  }
};
if (hashTarget()) {
  const events = ["wheel", "touchstart", "keydown", "pointerdown"];
  const pin = () => hashTarget()?.scrollIntoView({ block: "start", behavior: "instant" });
  const stop = () => {
    observer.disconnect();
    for (const type of events) removeEventListener(type, stop);
  };
  const observer = new ResizeObserver(pin);
  observer.observe(document.querySelector(".s-main"));
  for (const type of events) addEventListener(type, stop, { passive: true });
  pin();
  addEventListener("load", () => {
    pin();
    document.fonts?.ready.then(pin);
    setTimeout(stop, 1500);
  });
}
document.addEventListener("click", (event) => {
  const link = event.target.closest?.("a[href^='#']");
  if (!link) return;
  document.documentElement.classList.add("s-smooth");
  // The # beside a heading also copies the link to that section.
  if (link.classList.contains("s-anchor") && navigator.clipboard)
    navigator.clipboard.writeText(new URL(link.getAttribute("href"), location.href).href).then(
      () => say("Link copied"),
      () => {},
    );
});

const links = new Map(
  [...document.querySelectorAll(".s-side li a[href^='#']")].map((a) => [a.getAttribute("href").slice(1), a]),
);
// Mark the active section and its group. The sidebar's item is the kit's current marker (aria-current), and
// it is kept in view inside the scrolling sidebar.
const side = document.querySelector(".s-side");
const sections = [...links.keys()].map((id) => document.getElementById(id)).filter(Boolean);
if ("IntersectionObserver" in window && sections.length) {
  const visible = new Set();
  const mark = () => {
    const current = sections.find((s) => visible.has(s.id));
    if (!current) return; // between observations: keep the last mark
    for (const [id, a] of links) {
      if (id === current.id) a.setAttribute("aria-current", "location");
      else a.removeAttribute("aria-current");
    }
    const activeLink = links.get(current.id);
    if (activeLink && side.offsetParent && !activeLink.closest("[hidden]")) {
      const box = side.getBoundingClientRect();
      const at = activeLink.getBoundingClientRect();
      if (at.top < box.top + 48 || at.bottom > box.bottom - 8)
        side.scrollTo({
          top: side.scrollTop + at.top - box.top - box.height / 2,
          behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
        });
    }
  };
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) e.isIntersecting ? visible.add(e.target.id) : visible.delete(e.target.id);
      mark();
    },
    // Below the shared header; the top part of the viewport identifies the active section.
    { rootMargin: "-180px 0px -55% 0px" },
  );
  sections.forEach((s) => io.observe(s));
}

const contents = document.getElementById("s-contents");
const closeContents = () => globalThis.UniformInteractions?.sheet(contents, false);
// A link in the Contents sheet closes it first, then goes to the section.
document.addEventListener("click", (event) => {
  const link = event.target.closest?.("a[href^='#']");
  if (!link || !contents?.contains(link) || !link.closest("li[data-s-keys]")) return;
  const target = document.getElementById(link.getAttribute("href").slice(1));
  if (!target) return;
  event.preventDefault();
  contents.addEventListener(
    "uniform:sheet-close",
    () =>
      setTimeout(() => {
        document.documentElement.classList.remove("s-smooth");
        target.scrollIntoView({ block: "start" });
        history.replaceState(null, "", "#" + target.id);
      }, 150),
    { once: true },
  );
  closeContents();
});

// Component demos own their initial mount and every subsequent replacement.
// Keep the page mount from retaining listeners or body-level sheets for them.
const pageExamples = {
  querySelectorAll: (selector) =>
    [...document.querySelectorAll(selector)].filter((element) => !element.closest("[data-component-demo]")),
  querySelector: (selector) => document.querySelector(selector),
};
if (globalThis.UniformContextMenu) globalThis.UniformContextMenu.mount(pageExamples);
document.addEventListener("uniform:context-action", (event) => {
  if (event.target.closest("[data-component-demo]")) return;
  if (event.detail.trigger.dataset.uContextMenu === "example-context") {
    document.getElementById("example-context-status").textContent = "Offer opened for review.";
  }
});

// Initialize examples after all deferred scripts have loaded.
const mountExamples = () => globalThis.UniformInteractions?.mount(pageExamples);
if (globalThis.UniformInteractions || document.readyState === "complete") mountExamples();
else document.addEventListener("DOMContentLoaded", mountExamples, { once: true });
// Older composite examples have no stage controller; keep their local feedback.
const legacyToast = document.getElementById("toast-archive");
if (legacyToast && !legacyToast.closest("[data-component-demo]")) {
  legacyToast.addEventListener("click", () =>
    globalThis.UniformInteractions?.toast("Listing archived.", {
      undo() {},
      placement: document.querySelector('input[name="toast-placement"]:checked')?.value,
    }),
  );
}
document.addEventListener("uniform:dialog-close", (event) => {
  if (event.target.closest("[data-component-demo]")) return;
  if (event.target.dataset.uDialogOpen !== "example-dialog") return;
  document.getElementById("example-dialog-status").textContent =
    event.detail.value === "confirmed"
      ? "Offer accepted. Nothing was changed."
      : "Canceled. The offer stays as it was.";
});

// Animate components into view as you scroll out of the landing page
if ("IntersectionObserver" in window) {
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("s-in-view");
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.1, rootMargin: "0px 0px -50px 0px" },
  );
  document.addEventListener("DOMContentLoaded", () => {
    document.querySelectorAll(".s-example").forEach((example) => {
      observer.observe(example);
    });
  });
}

// Contrast ratios on the color chips, computed from the colors the page is showing now, so they follow the
// brand, the light or dark setting and the contrast level.
{
  const probe = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  const rgb = (value) => {
    probe.clearRect(0, 0, 1, 1);
    probe.fillStyle = "#000";
    probe.fillStyle = value;
    probe.fillRect(0, 0, 1, 1);
    return probe.getImageData(0, 0, 1, 1).data;
  };
  const luminance = ([r, g, b]) => {
    const lin = (c) => ((c /= 255) <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
    return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
  };
  const ratio = (a, b) => {
    const [hi, lo] = [luminance(rgb(a)), luminance(rgb(b))].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
  };
  const ratios = [...document.querySelectorAll("[data-s-ratio]")];
  const draw = () => {
    const page = getComputedStyle(document.body).backgroundColor;
    for (const el of ratios) {
      const sw = getComputedStyle(el.closest(".s-role").querySelector(".s-role__sw"));
      const value =
        el.dataset.sRatio === "text" ? ratio(sw.color, sw.backgroundColor) : ratio(sw.backgroundColor, page);
      el.textContent = `${value.toFixed(1)} : 1 ${el.dataset.sOn}`;
    }
  };
  if (ratios.length) {
    const later = () => setTimeout(draw, 150);
    draw();
    new MutationObserver(later).observe(document.documentElement, { attributes: true });
    for (const query of ["(prefers-color-scheme: dark)", "(prefers-contrast: more)"])
      matchMedia(query).addEventListener("change", later);
  }
}
