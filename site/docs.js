import { icon } from "./icons.js";
// Docs-site enhancements: copy buttons and the current section in the sidebar (theme toggle: shell.js).
// The page reads fine without it; the buttons stay hidden until this runs.
const status = document.getElementById("s-status");
const say = (text) => {
  if (!status) return;
  status.textContent = "";
  setTimeout(() => (status.textContent = text), 50);
};

if (navigator.clipboard) {
  for (const button of document.querySelectorAll("button[data-copy]")) {
    button.innerHTML = icon("copy");
    button.hidden = false;
    let reset;
    button.addEventListener("click", async () => {
      const target = button.dataset.copyFrom && document.getElementById(button.dataset.copyFrom);
      const text = target ? target.textContent : button.dataset.copy;
      try {
        await navigator.clipboard.writeText(text);
        clearTimeout(reset);
        button.innerHTML = icon("check");
        button.dataset.copied = "true";
        say(target ? "Copied to clipboard" : `Copied ${text}`);
        reset = setTimeout(() => {
          button.innerHTML = icon("copy");
          delete button.dataset.copied;
        }, 1500);
      } catch {
        say("Copy failed");
      }
    });
  }
}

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
const groupOf = new Map(
  [...links].map(([id, a]) => [id, a.closest(".s-navgroup")?.querySelector(":scope > .s-group a")]),
);
const sections = [...links.keys()].map((id) => document.getElementById(id)).filter(Boolean);
if ("IntersectionObserver" in window && sections.length) {
  const visible = new Set();
  let group;
  const mark = () => {
    const current = sections.find((s) => visible.has(s.id));
    if (!current) return; // between observations: keep the last mark
    for (const [id, a] of links) {
      if (id === current.id) a.setAttribute("aria-current", "location");
      else a.removeAttribute("aria-current");
    }
    const next = groupOf.get(current.id);
    if (next && next !== group) {
      group?.removeAttribute("aria-current");
      next.setAttribute("aria-current", "true");
      group = next;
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

// Find a component: the sidebar filter and the one in the phone Contents sheet are the same filter. It
// matches each section's title and its keywords; filler words are ignored, and when several words match
// the best matches stay. "/" focuses the filter, or opens Contents on a phone.
const filters = [...document.querySelectorAll("[data-s-filter]")];
const navItems = [...document.querySelectorAll("li[data-s-keys]")];
const FILLER = new Set(
  "a an and are at can do does for from get how i in is it make me my of on or show the to use want with".split(
    " ",
  ),
);
const matchWords = (query) =>
  query
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w && !FILLER.has(w));
const applyFilter = (query) => {
  const words = matchWords(query);
  const score = (item) =>
    words.filter((w) => item.dataset.sKeys.includes(w) || item.dataset.sKeys.includes(w.replace(/s$/, "")))
      .length;
  const scores = new Map(navItems.map((item) => [item, words.length ? score(item) : 1]));
  const best = Math.max(0, ...scores.values());
  let shown = 0;
  for (const [item, n] of scores) {
    item.hidden = !(n > 0 && n === best);
    if (!item.hidden) shown++;
  }
  for (const box of document.querySelectorAll(".s-navsub, .s-navgroup"))
    box.hidden = !box.querySelector("li:not([hidden])");
  for (const note of document.querySelectorAll("[data-s-nomatch]")) note.hidden = shown > 0 || !words.length;
  if (words.length) say(shown ? `${shown} ${shown === 1 ? "match" : "matches"}` : "No matches");
};
const mounted = (form) => form.querySelector("[data-s-filter-input]");
for (const form of filters) {
  form.hidden = false;
  const input = mounted(form);
  input.addEventListener("input", () => {
    for (const other of filters) if (mounted(other) !== input) mounted(other).value = input.value;
    applyFilter(input.value);
  });
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const first = navItems.find((item) => !item.hidden && form.parentElement.contains(item));
    first?.querySelector("a")?.click();
  });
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
document.addEventListener("keydown", (event) => {
  if (event.key !== "/" || event.ctrlKey || event.metaKey || event.altKey) return;
  if (event.target.closest?.("input, textarea, select, [contenteditable], dialog[open]")) return;
  const input = filters.map(mounted).find((i) => i.offsetParent);
  event.preventDefault();
  if (input) return input.focus();
  globalThis.UniformInteractions?.sheet(contents, true);
  setTimeout(
    () =>
      filters
        .map(mounted)
        .find((i) => i.offsetParent)
        ?.focus(),
    80,
  );
});

if (globalThis.UniformContextMenu) globalThis.UniformContextMenu.mount(document);
document.addEventListener("uniform:context-action", (event) => {
  if (event.detail.trigger.dataset.uContextMenu === "example-context") {
    document.getElementById("example-context-status").textContent = "Sample opened for review.";
  }
});

// Initialize examples after all deferred scripts have loaded.
const mountExamples = () => globalThis.UniformInteractions?.mount(document);
if (globalThis.UniformInteractions || document.readyState === "complete") mountExamples();
else document.addEventListener("DOMContentLoaded", mountExamples, { once: true });
// The toast example: archiving shows a toast with Undo next to the button; nothing is changed.
document
  .getElementById("toast-archive")
  ?.addEventListener("click", (event) =>
    globalThis.UniformInteractions?.toast("Example archived.", { undo() {}, near: event.currentTarget }),
  );
document.addEventListener("uniform:dialog-close", (event) => {
  if (event.target.dataset.uDialogOpen !== "example-dialog") return;
  document.getElementById("example-dialog-status").textContent =
    event.detail.value === "confirmed"
      ? "Sample action confirmed. No records were changed."
      : "Action canceled. Your sample stays in place.";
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

// Command Palette
let catalogCache = null;
const openSearch = async () => {
  let backdrop = document.getElementById("s-palette-backdrop");
  if (!backdrop) {
    backdrop = document.createElement("div");
    backdrop.id = "s-palette-backdrop";
    backdrop.className = "s-palette-backdrop";
    backdrop.innerHTML = `
      <div class="s-palette" role="dialog" aria-modal="true">
        <input type="text" class="s-palette-input" placeholder="Search docs, components, tokens..." aria-label="Search" autocomplete="off" spellcheck="false" />
        <div class="s-palette-results" role="listbox"></div>
      </div>
    `;
    document.body.appendChild(backdrop);

    const input = backdrop.querySelector(".s-palette-input");
    const results = backdrop.querySelector(".s-palette-results");

    let items = [];
    let selectedIndex = -1;

    const render = (query) => {
      results.innerHTML = "";
      if (!catalogCache) return;

      const q = query.toLowerCase();
      items = [];

      for (const [id, comp] of Object.entries(catalogCache.components || {})) {
        if (
          id.toLowerCase().includes(q) ||
          comp.name.toLowerCase().includes(q) ||
          comp.description.toLowerCase().includes(q)
        ) {
          items.push({ id: `#${id}`, name: comp.name, cat: "Component" });
        }
      }
      for (const [id, pat] of Object.entries(catalogCache.patterns || {})) {
        if (
          id.toLowerCase().includes(q) ||
          pat.name.toLowerCase().includes(q) ||
          pat.description.toLowerCase().includes(q)
        ) {
          items.push({ id: `patterns/#${id}`, name: pat.name, cat: "Pattern" });
        }
      }
      for (const [id, tok] of Object.entries(catalogCache.tokens?.themes?.light || {})) {
        if (id.toLowerCase().includes(q)) {
          items.push({ id: `#theme`, name: `var(--${id})`, cat: "Token" });
        }
      }

      items = items.slice(0, 8); // Max 8 results
      selectedIndex = items.length > 0 ? 0 : -1;

      items.forEach((item, index) => {
        const el = document.createElement("a");
        el.className = "s-palette-item";
        el.href = item.id;
        el.role = "option";
        el.setAttribute("aria-selected", index === selectedIndex);
        el.innerHTML = `<span class="s-palette-item-name">${item.name}</span><span class="s-palette-item-cat">${item.cat}</span>`;
        el.addEventListener("click", () => closeSearch());
        el.addEventListener("mouseenter", () => {
          selectedIndex = index;
          updateSelection();
        });
        results.appendChild(el);
      });
    };

    const updateSelection = () => {
      const els = results.querySelectorAll(".s-palette-item");
      els.forEach((el, i) => el.setAttribute("aria-selected", i === selectedIndex));
    };

    input.addEventListener("input", (e) => render(e.target.value));
    input.addEventListener("keydown", (e) => {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        selectedIndex = (selectedIndex + 1) % items.length;
        updateSelection();
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        selectedIndex = (selectedIndex - 1 + items.length) % items.length;
        updateSelection();
      } else if (e.key === "Enter" && selectedIndex >= 0) {
        e.preventDefault();
        window.location.href = items[selectedIndex].id;
        closeSearch();
      } else if (e.key === "Escape") {
        e.preventDefault();
        closeSearch();
      }
    });

    backdrop.addEventListener("click", (e) => {
      if (e.target === backdrop) closeSearch();
    });
  }

  backdrop.hidden = false;
  backdrop.querySelector("input").value = "";
  backdrop.querySelector("input").focus();

  if (!catalogCache) {
    try {
      const res = await fetch("dist/catalog.json");
      catalogCache = await res.json();
      backdrop.querySelector("input").dispatchEvent(new Event("input"));
    } catch (e) {
      console.error("Failed to load catalog", e);
    }
  } else {
    backdrop.querySelector("input").dispatchEvent(new Event("input"));
  }
};

const closeSearch = () => {
  const backdrop = document.getElementById("s-palette-backdrop");
  if (backdrop) backdrop.hidden = true;
};

document.addEventListener("keydown", (e) => {
  if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
    e.preventDefault();
    openSearch();
  }
});
document.querySelector(".s-side-search")?.addEventListener("click", openSearch);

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
