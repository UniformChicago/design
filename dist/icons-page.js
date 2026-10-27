// The icons the docs site draws inline: each is the Lucide icon named in LUCIDE, byte for byte (the markup
// inside its <svg>), checked by tests/unit/icons.test.mjs. Everything else comes from the shipped sprite.
const LUCIDE = {
  workspace: "layout-panel-left",
  copy: "copy",
  check: "check",
  sun: "sun",
  moon: "moon",
  book: "book",
};
const paths = {
  workspace:
    '<rect width="7" height="18" x="3" y="3" rx="1"/><rect width="7" height="7" x="14" y="3" rx="1"/><rect width="7" height="7" x="14" y="14" rx="1"/>',
  copy: '<rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>',
  moon: '<path d="M20.985 12.486a9 9 0 1 1-9.473-9.472c.405-.022.617.46.402.803a6 6 0 0 0 8.268 8.268c.344-.215.825-.004.803.401"/>',
  book: '<path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H19a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H6.5a1 1 0 0 1 0-5H20"/>',
};
const icon = (name) =>
  `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name]}</svg>`;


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
    toggle.innerHTML = choice === "system" ? monitor : icon(choice === "light" ? "sun" : "moon");
    toggle.dataset.uState = choice;
    // The name says the current state and what activating does.
    toggle.setAttribute("aria-label", `Theme: ${NAMES[choice]}. Switch to ${NAMES[NEXT[choice]]}.`);
    toggle.title = toggle.getAttribute("aria-label");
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

// The icon browser's behavior (dist/icons.html). The page works without it: the grid and names are
// plain links to each icon's file. This adds search, filters, the detail panel and copy. Docs script, so its
// strings are inline English.
(() => {
  const grid = document.getElementById("ip-results");
  if (!grid) return;
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const tiles = $$(".ip-tile");
  const cells = new Map(tiles.map((tile) => [tile, tile.parentElement]));
  const input = $("#ip-q");
  const clear = $("#ip-clear");
  const count = $("#ip-count");
  const empty = $("#ip-empty");
  const total = tiles.length;

  // Real estate terms people search by, mapped to the icons that answer them.
  const SYNONYMS = {
    "open house": ["listing-open-house", "door-open", "calendar-days"],
    hoa: ["hoa", "users", "landmark"],
    "homeowners association": ["hoa"],
    "sq ft": ["area", "ruler", "land-plot"],
    sqft: ["area", "ruler", "land-plot"],
    "square feet": ["area", "ruler", "land-plot"],
    bed: ["bed"],
    beds: ["bed"],
    bedroom: ["bed"],
    bedrooms: ["bed"],
    bath: ["bath"],
    baths: ["bath"],
    bathroom: ["bath"],
    bathrooms: ["bath"],
    parking: ["square-parking", "garage", "car"],
    price: ["tag", "dollar-sign", "circle-dollar-sign", "listing-price-reduced"],
    "for sale": ["yard-sign", "tag"],
    "just listed": ["listing-new"],
    tour: ["listing-virtual-tour", "listing-open-house", "video"],
    showing: ["listing-open-house", "lockbox", "calendar"],
    "floor plan": ["floor-plan", "layout-grid"],
    key: ["lockbox", "key-round"],
    home: ["house", "property-house"],
    lot: ["land-plot", "trees", "fence"],
  };
  const STARTERS = ["bed", "hoa", "open house", "parking", "sq ft"];
  const norm = (text) => text.toLowerCase().replace(/\s+/g, " ").trim();
  const haystack = new Map(
    tiles.map((tile) => {
      const d = tile.dataset;
      return [
        tile,
        norm(
          `${d.icon.replace(/-/g, " ")} ${d.icon} ${d.label} ${d.keywords} ${d.category.replace(/-/g, " ")}`,
        ),
      ];
    }),
  );

  function expand(query) {
    const found = new Set();
    for (const [term, names] of Object.entries(SYNONYMS))
      if (term === query || (query.length >= 3 && term.startsWith(query))) names.forEach((n) => found.add(n));
    return found;
  }
  function matches(tile, query, extra) {
    if (!query) return true;
    if (extra.has(tile.dataset.icon)) return true;
    return query.split(" ").every((word) => haystack.get(tile).includes(word));
  }

  const state = { q: "", source: "all", category: "all" };
  const pass = (tile, extra, skip) =>
    (skip === "source" || state.source === "all" || tile.dataset.source === state.source) &&
    (skip === "category" || state.category === "all" || tile.dataset.category === state.category) &&
    matches(tile, state.q, extra);

  const sources = $$('input[name="ip-source"]');
  const chips = $$(".ip-chip[data-category]");
  const shelves = $$(".ip-shelf");

  function apply() {
    const extra = expand(state.q);
    let shown = 0;
    for (const tile of tiles) {
      const ok = pass(tile, extra);
      cells.get(tile).hidden = !ok;
      if (ok) shown++;
    }
    for (const shelf of shelves) {
      const n = $$("li:not([hidden])", shelf).length;
      shelf.hidden = n === 0;
      const badge = $(".ip-shelf__n", shelf);
      if (badge) badge.textContent = String(n);
    }
    for (const radio of sources) {
      const value = radio.value;
      const n = tiles.filter(
        (t) => (value === "all" || t.dataset.source === value) && pass(t, extra, "source"),
      ).length;
      $(".ip-source__n", radio.closest("label")).textContent = String(n);
    }
    for (const chip of chips) {
      const value = chip.dataset.category;
      const n = tiles.filter(
        (t) => (value === "all" || t.dataset.category === value) && pass(t, extra, "category"),
      ).length;
      $(".ip-chip__n", chip).textContent = String(n);
      chip.disabled = n === 0 && state.category !== value;
      chip.setAttribute("aria-pressed", String(state.category === value));
    }
    count.textContent = `${shown} of ${total} icons`;
    empty.hidden = shown !== 0;
    if (shown === 0) suggest();
    clear.hidden = state.q === "";
    const url = new URL(location.href);
    if (state.q) url.searchParams.set("q", state.q);
    else url.searchParams.delete("q");
    history.replaceState(null, "", url);
    roving();
  }

  // Nearby terms for an empty result: close spellings of known words, else the starters.
  const vocabulary = [
    ...new Set([...Object.keys(SYNONYMS), ...[...haystack.values()].flatMap((h) => h.split(" "))]),
  ].filter((w) => w.length > 2);
  function distance(a, b) {
    const row = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      let prev = row[0];
      row[0] = i;
      for (let j = 1; j <= b.length; j++) {
        const keep = row[j];
        row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
        prev = keep;
      }
    }
    return row[b.length];
  }
  function suggest() {
    const word = state.q.split(" ")[0] || "";
    const near = vocabulary
      .map((w) => [w, distance(word, w.slice(0, Math.max(word.length, 3)))])
      .filter(([, d]) => d <= 2)
      .sort((a, b) => a[1] - b[1] || a[0].length - b[0].length)
      .map(([w]) => w);
    const list = [...new Set([...near.slice(0, 3), ...STARTERS])].slice(0, 5);
    const holder = $(".ip-chips", empty);
    holder.textContent = "";
    for (const term of list) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "ip-chip";
      button.textContent = term;
      button.dataset.term = term;
      holder.append(button);
    }
    $("#ip-empty-q").textContent = state.q;
  }
  empty.addEventListener("click", (event) => {
    const term = event.target.closest("[data-term]");
    if (!term) return;
    setQuery(term.dataset.term);
    input.focus();
  });

  function setQuery(value) {
    input.value = value;
    state.q = norm(value);
    apply();
  }

  input.addEventListener("input", () => {
    state.q = norm(input.value);
    apply();
  });
  input.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && input.value) {
      event.preventDefault();
      setQuery("");
    } else if (event.key === "ArrowDown") {
      const first = visible()[0];
      if (first) {
        event.preventDefault();
        first.focus();
      }
    }
  });
  $("#ip-search").addEventListener("submit", (event) => event.preventDefault());
  clear.addEventListener("click", () => {
    setQuery("");
    input.focus();
  });
  sources.forEach((radio) =>
    radio.addEventListener("change", () => {
      state.source = radio.value;
      apply();
    }),
  );
  chips.forEach((chip) =>
    chip.addEventListener("click", () => {
      state.category = chip.dataset.category;
      apply();
    }),
  );
  document.addEventListener("keydown", (event) => {
    if (event.key !== "/" || event.metaKey || event.ctrlKey || event.altKey) return;
    if (/^(input|textarea|select)$/i.test(event.target.tagName) || event.target.isContentEditable) return;
    if (dialog.open) return;
    event.preventDefault();
    input.focus();
    input.select();
  });

  // Grid keyboard: one tab stop, arrows move by tile, Enter or Space opens.
  const visible = () => tiles.filter((t) => !cells.get(t).hidden);
  function roving() {
    const list = visible();
    const current = list.find((t) => t.tabIndex === 0) || list[0];
    tiles.forEach((t) => (t.tabIndex = t === current ? 0 : -1));
  }
  function move(from, key) {
    const list = visible();
    const i = list.indexOf(from);
    if (key === "ArrowRight") return list[Math.min(i + 1, list.length - 1)];
    if (key === "ArrowLeft") return list[Math.max(i - 1, 0)];
    if (key === "Home") return list[0];
    if (key === "End") return list[list.length - 1];
    const rect = from.getBoundingClientRect();
    const down = key === "ArrowDown";
    const candidates = list.filter((t) => {
      const r = t.getBoundingClientRect();
      return down ? r.top > rect.bottom - 2 : r.bottom < rect.top + 2;
    });
    if (!candidates.length) return from;
    const rowEdge = down
      ? Math.min(...candidates.map((t) => t.getBoundingClientRect().top))
      : Math.max(...candidates.map((t) => t.getBoundingClientRect().top));
    const row = candidates.filter((t) => Math.abs(t.getBoundingClientRect().top - rowEdge) < 4);
    return row.reduce((best, t) =>
      Math.abs(t.getBoundingClientRect().left - rect.left) <
      Math.abs(best.getBoundingClientRect().left - rect.left)
        ? t
        : best,
    );
  }
  grid.addEventListener("keydown", (event) => {
    const tile = event.target.closest(".ip-tile");
    if (!tile) return;
    if (event.key === " ") {
      event.preventDefault();
      openDetail(tile);
    } else if (["ArrowRight", "ArrowLeft", "ArrowUp", "ArrowDown", "Home", "End"].includes(event.key)) {
      event.preventDefault();
      const next = move(tile, event.key);
      tiles.forEach((t) => (t.tabIndex = t === next ? 0 : -1));
      next.focus();
    }
  });
  grid.addEventListener("click", (event) => {
    const tile = event.target.closest(".ip-tile");
    if (!tile || event.metaKey || event.ctrlKey || event.shiftKey || event.button) return;
    event.preventDefault();
    openDetail(tile);
  });
  tiles.forEach((tile) => tile.setAttribute("role", "button"));

  // Copy: the button itself says "Copied", and a live region repeats it.
  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      const area = document.createElement("textarea");
      area.value = text;
      area.className = "u-sr";
      document.body.append(area);
      area.select();
      let ok = false;
      try {
        ok = document.execCommand("copy");
      } catch {}
      area.remove();
      return ok;
    }
  }
  const timers = new WeakMap();
  async function copyFrom(button, text, status, what) {
    const label = $(".ip-copy__label", button);
    const ok = await copyText(text);
    label.textContent = ok ? "Copied" : "Copy failed";
    status.textContent = "";
    setTimeout(() => (status.textContent = ok ? `Copied ${what}.` : `Could not copy ${what}.`), 30);
    clearTimeout(timers.get(button));
    timers.set(
      button,
      setTimeout(() => (label.textContent = "Copy"), 2000),
    );
  }
  $$("[data-copy-target]").forEach((button) => {
    button.hidden = false;
    button.addEventListener("click", () => {
      const source = document.getElementById(button.dataset.copyTarget);
      copyFrom(
        button,
        source.textContent,
        button.closest("[data-copy-scope]").querySelector("[role=status]"),
        button.dataset.copyWhat,
      );
    });
  });

  // Detail panel
  const dialog = document.getElementById("ip-detail");
  const IN_CONTEXT = {
    bed: "3 beds",
    bath: "2 baths",
    hoa: "$320/mo",
    area: "1,850 sq ft",
    garage: "2-car garage",
    "square-parking": "2 spaces",
    car: "2 spaces",
    "listing-open-house": "Sun 1 to 3 pm",
    "listing-sold": "Sold",
    "listing-new": "Just listed",
    "listing-price-reduced": "Reduced $10,000",
    "listing-virtual-tour": "Virtual tour",
    lockbox: "Lockbox",
    "floor-plan": "Floor plan",
    "property-house": "Single family",
    "property-condo": "Condo",
    "property-townhouse": "Townhouse",
    "yard-sign": "For sale",
    trees: "0.3 acre lot",
    fence: "Fenced yard",
    sofa: "Furnished",
    "map-pin": "Example City",
  };
  let opener = null;
  let current = null;
  let size = 24;
  const svgCache = new Map();
  const symbolFor = (tile, s) => tile.dataset[`s${s}`];
  const useMarkup = (tile, s) =>
    `<svg class="u-icon u-icon--${s}" aria-hidden="true"><use href="icons.svg#${symbolFor(tile, s)}"/></svg>`;

  function sprite(tile, s) {
    const cls = s === 24 ? "u-icon" : `u-icon u-icon--${s}`;
    const use = `<use href="icons.svg#${symbolFor(tile, s)}"/>`;
    return tile.dataset.abstract
      ? `<svg class="${cls}" role="img" aria-label="${tile.dataset.label}">${use}</svg>`
      : `<svg class="${cls}" aria-hidden="true">${use}</svg>`;
  }
  async function inline(tile, s) {
    const file = `icons/${tile.dataset.icon}${s === 24 ? "" : `-${s}`}.svg`;
    if (!svgCache.has(file)) {
      svgCache.set(
        file,
        fetch(file)
          .then((r) => (r.ok ? r.text() : Promise.reject()))
          .then((t) => t.trim())
          .catch(() => `Could not load ${file}. Open it from the icon's link.`),
      );
    }
    return svgCache.get(file);
  }
  async function render() {
    const tile = current;
    $("#ip-sprite").textContent = sprite(tile, size);
    const text = await inline(tile, size);
    if (tile === current) $("#ip-inline").textContent = text;
  }
  function openDetail(tile) {
    opener = tile;
    current = tile;
    const d = tile.dataset;
    const custom = d.source === "custom";
    $("#ip-detail-title").textContent = d.label;
    $("#ip-detail-meta").textContent = `${d.icon} · ${d.categoryLabel}`;
    $("#ip-sizes").innerHTML = [16, 20, 24]
      .map((s) => `<figure>${useMarkup(tile, s)}<figcaption>${s}</figcaption></figure>`)
      .join("");
    size = 24;
    $$('input[name="ip-size"]').forEach((r) => (r.checked = r.value === "24"));
    $("#ip-size-note").textContent = custom
      ? `Drawn separately at each size: ${symbolFor(tile, 16)}, ${symbolFor(tile, 20)} and ${symbolFor(tile, 24)}.`
      : `One symbol, ${symbolFor(tile, 24)}, scaled to every size.`;
    $("#ip-label-note").hidden = !d.abstract;
    if (d.abstract) $("#ip-label").textContent = d.label;
    $("#ip-source").textContent = custom
      ? `Uniform custom glyph, ${dialog.dataset.customLicense}.`
      : `Lucide, ${dialog.dataset.lucideLicense}.`;
    const lead = $(".ip-context__lead");
    lead.innerHTML = `${useMarkup(tile, 20)}<span></span>`;
    $("span", lead).textContent = IN_CONTEXT[d.icon] || d.label;
    lead.removeAttribute("data-u-state");
    $("#ip-copy-status").textContent = "";
    $$("#ip-detail .ip-copy__label").forEach((l) => (l.textContent = "Copy"));
    render();
    dialog.showModal();
    void lead.offsetWidth;
    lead.dataset.uState = "entering";
  }
  $$('input[name="ip-size"]').forEach((radio) =>
    radio.addEventListener("change", () => {
      size = Number(radio.value);
      render();
    }),
  );
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog || event.target.closest("[data-close]")) dialog.close();
  });
  dialog.addEventListener("close", () => {
    if (opener) opener.focus();
  });

  $("#ip-search").dataset.uReady = "";
  $("#ip-toolbar").hidden = false;
  const start = new URLSearchParams(location.search).get("q");
  if (start) input.value = start;
  state.q = norm(input.value);
  apply();
})();
