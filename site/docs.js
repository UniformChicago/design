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

if (globalThis.UniformContextMenu) globalThis.UniformContextMenu.mount(document);
document.addEventListener("uniform:context-action", (event) => {
  if (event.detail.trigger.dataset.uContextMenu === "example-context") {
    document.getElementById("example-context-status").textContent = "Offer opened for review.";
  }
});

// Initialize examples after all deferred scripts have loaded.
const mountExamples = () => globalThis.UniformInteractions?.mount(document);
if (globalThis.UniformInteractions || document.readyState === "complete") mountExamples();
else document.addEventListener("DOMContentLoaded", mountExamples, { once: true });
// The toast example: archiving shows a toast with Undo next to the button; nothing is changed.
document.getElementById("toast-archive")?.addEventListener("click", (event) =>
  globalThis.UniformInteractions?.toast("Listing archived.", {
    undo() {},
    placement: document.querySelector('input[name="toast-placement"]:checked')?.value,
  }),
);
document.addEventListener("uniform:dialog-close", (event) => {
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
      const res = await fetch(new URL("dist/catalog.json", import.meta.url));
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
