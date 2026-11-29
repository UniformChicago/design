// The one theme script for every page of the docs, the Playground, the reference patterns and the
// agent contract. A blocking script in <head>, so the right theme is set before first paint.
// Choice: "system" (nothing stored), "light" or "dark" (stored under u-docs-theme). While this runs,
// data-u-theme holds the resolved theme. Without it the attribute is absent and the kit's
// prefers-color-scheme CSS decides, so a page with scripts off still matches the device.
(() => {
  const KEY = "u-docs-theme";
  const root = document.documentElement;
  root.classList.remove("no-js");
  root.classList.add("js");
  const dark = matchMedia("(prefers-color-scheme: dark)");
  const read = () => {
    try {
      const v = localStorage.getItem(KEY);
      return v === "light" || v === "dark" ? v : "system";
    } catch {
      return "system";
    }
  };
  let choice = read();
  const resolved = () => (choice === "system" ? (dark.matches ? "dark" : "light") : choice);
  const GALLERY_RE =
    /(^|\/)(gallery\/img\/(?:house_exterior|apartment_exterior|modern_interior|outdoor_space))(-light)?(\.jpg(?:[?#].*)?)$/;
  // Only photos that have a light twin swap: the bungalow and hero sets have one for every image; the
  // other homes have light versions of the pictures named here and nothing else.
  const MEDIA_IMG_RE =
    /(^|\/)(media\/(?:bungalow\/(?:tour\/)?[\w-]+?|condo\/(?:exterior|living|view)|(?:courtyard|greystone|townhouse)\/(?:exterior|kitchen|living)|hero\/(?:hero-interior-light|(?!hero-interior-light)[\w-]+?)))(-light)?(-(?:480|960|1600|2048)\.(?:jpg|webp)(?:[?#].*)?)$/;
  const MEDIA_VID_RE = /(^|\/)(media\/bungalow\/tour\/[\w-]+?)(-light)?(\.mp4(?:[?#].*)?)$/;

  const swapUrl = (url, isLight) => {
    if (!url) return url;
    const suffix = isLight ? "-light" : "";
    if (GALLERY_RE.test(url)) return url.replace(GALLERY_RE, `$1$2${suffix}$4`);
    if (MEDIA_IMG_RE.test(url)) return url.replace(MEDIA_IMG_RE, `$1$2${suffix}$4`);
    if (MEDIA_VID_RE.test(url)) return url.replace(MEDIA_VID_RE, `$1$2${suffix}$4`);
    return url;
  };

  const swapSrcset = (srcset, isLight) =>
    srcset
      .split(",")
      .map((part) => {
        const trimmed = part.trim();
        if (!trimmed) return part;
        return trimmed.replace(/^(\S+)/, (u) => swapUrl(u, isLight));
      })
      .join(", ");

  const syncNodeMedia = (node, isLight) => {
    if (!node || node.nodeType !== 1) return;
    const elements = [
      ...(node.matches?.("img, source, video, a[href], [data-u-tour]") ? [node] : []),
      ...(node.querySelectorAll?.("img, source, video, a[href], [data-u-tour]") ?? []),
    ];
    for (const el of elements) {
      for (const attr of ["src", "href", "data-u-tour"]) {
        const cur = el.getAttribute(attr);
        if (cur) {
          const next = swapUrl(cur, isLight);
          if (next !== cur) el.setAttribute(attr, next);
        }
      }
      const srcset = el.getAttribute("srcset");
      if (srcset) {
        const nextSet = swapSrcset(srcset, isLight);
        if (nextSet !== srcset) el.setAttribute("srcset", nextSet);
      }
    }
  };

  const currentMode = () => (root.dataset.uTheme === "light" ? "light" : "dark");
  const syncAllMedia = () => syncNodeMedia(document.documentElement, currentMode() === "light");

  const updateThemeToggle = () => {
    const toggle = document.getElementById("s-theme");
    if (!toggle) return;
    const NAMES = { system: "System", light: "Light", dark: "Dark" };
    const NEXT = { system: "light", light: "dark", dark: "system" };
    toggle.dataset.uState = choice;
    toggle.setAttribute("aria-label", `Theme: ${NAMES[choice]}. Switch to ${NAMES[NEXT[choice]]}.`);
    toggle.title = toggle.getAttribute("aria-label");
  };

  // A page that embeds this one (the Playground) pins the theme with data-u-theme-pinned and sets it itself.
  const apply = () => {
    if (root.hasAttribute("data-u-theme-pinned")) {
      syncAllMedia();
      return;
    }
    const mode = resolved();
    root.dataset.uTheme = mode;
    root.dataset.uChoice = choice;
    syncAllMedia();
    updateThemeToggle();
    document.dispatchEvent(new CustomEvent("uniform:theme", { detail: { choice, theme: mode } }));
  };
  const set = (next) => {
    choice = next === "light" || next === "dark" ? next : "system";
    try {
      if (choice === "system") localStorage.removeItem(KEY);
      else localStorage.setItem(KEY, choice);
    } catch {}
    apply();
  };
  // Live: a change of the device setting matters only while the choice is "System".
  dark.addEventListener("change", () => {
    if (choice === "system") apply();
  });
  addEventListener("storage", (event) => {
    if (event.key === KEY || event.key === null) {
      choice = read();
      apply();
    }
  });
  globalThis.UniformDocsTheme = {
    choice: () => choice,
    theme: resolved,
    set,
    next: () => set({ system: "light", light: "dark", dark: "system" }[choice]),
    swapUrl,
  };
  root.dataset.uTheme = resolved();
  root.dataset.uChoice = choice;
  if (typeof MutationObserver === "function") {
    let lastMode = currentMode();
    new MutationObserver((records) => {
      const mode = currentMode();
      if (mode !== lastMode) {
        lastMode = mode;
        syncAllMedia();
        return;
      }
      const isLight = mode === "light";
      for (const rec of records) {
        for (const added of rec.addedNodes) {
          if (added.nodeType === 1) {
            syncNodeMedia(added, isLight);
            if (added.id === "s-theme" || added.querySelector?.("#s-theme")) {
              updateThemeToggle();
            }
          }
        }
      }
    }).observe(root, {
      attributes: true,
      attributeFilter: ["data-u-theme"],
      childList: true,
      subtree: true,
    });
  }
  if (document.readyState === "loading") {
    document.addEventListener(
      "DOMContentLoaded",
      () => {
        syncAllMedia();
        updateThemeToggle();
      },
      { once: true },
    );
  } else {
    syncAllMedia();
    updateThemeToggle();
  }
})();
