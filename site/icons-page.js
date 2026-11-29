// The icon browser's behavior (the docs site's /icons/ page). The page works without it: the grid and names are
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
  const SPRITE = grid.closest("main").dataset.sprite;
  const FILES = grid.closest("main").dataset.files;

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
      const n = $$(".ip-grid > li:not([hidden]) > .ip-tile", shelf).length;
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
    if (current && !visible().includes(current)) closeDetail(false);
    updateNavigation();
    writeUrl();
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
    $("#ip-empty-message").textContent = state.q
      ? `No icons match “${state.q}” with these filters.`
      : "No icons match these filters.";
  }
  empty.addEventListener("click", (event) => {
    const term = event.target.closest("[data-term]");
    if (!term) return;
    resetFilters();
    setQuery(term.dataset.term);
    input.focus();
  });

  function resetFilters() {
    state.source = "all";
    state.category = "all";
    sources.forEach((radio) => (radio.checked = radio.value === "all"));
  }
  $("#ip-reset").addEventListener("click", () => {
    resetFilters();
    setQuery("");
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

  // The kit owns copy feedback and selection recovery; this page owns icon revision validity.
  function copyFrom(button, source, status) {
    const attempt = revision;
    return globalThis.UniformInteractions.copyCode(button, source, {
      status,
      valid: () => attempt === revision,
    });
  }
  $$("[data-copy-target]").forEach((button) => {
    button.hidden = false;
    button.addEventListener("click", () => {
      const source = document.getElementById(button.dataset.copyTarget);
      copyFrom(
        button,
        source,
        button.closest("[data-copy-scope]").querySelector("#ip-copy-status") ||
          button.closest("[data-copy-scope]").querySelector("[role=status]"),
      );
    });
  });

  // Detail panel
  const detail = $("#ip-detail");
  const inspector = $("#ip-inspector");
  const previewEmpty = $("#ip-preview-empty");
  const previous = $("#ip-previous");
  const next = $("#ip-next");
  const sizeControls = $$('input[name="ip-size"]');
  let opener = null;
  let current = null;
  let size = 24;
  let revision = 0;
  const inlineCopy = $('[data-copy-target="ip-inline"]');
  const svgCache = new Map();
  const symbolFor = (tile, s) => tile.dataset[`s${s}`];
  const useMarkup = (tile, s) =>
    `<svg class="u-icon u-icon--${s}" aria-hidden="true"><use href="${SPRITE}#${symbolFor(tile, s)}"/></svg>`;

  function sprite(tile, s) {
    const cls = s === 24 ? "u-icon" : `u-icon u-icon--${s}`;
    const use = `<use href="icons.svg#${symbolFor(tile, s)}"/>`;
    const label = tile.dataset.label.replace(
      /[&<>"]/g,
      (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[char],
    );
    return `<svg class="${cls}" role="img" aria-label="${label}">${use}</svg>`;
  }
  async function inline(tile, s) {
    const file = `${FILES}${symbolFor(tile, s).replace(/^u-icon-/, "")}.svg`;
    if (!svgCache.has(file)) {
      svgCache.set(
        file,
        fetch(file)
          .then((r) => (r.ok ? r.text() : Promise.reject()))
          .then((t) => t.trim()),
      );
    }
    let text;
    try {
      text = await svgCache.get(file);
    } catch (error) {
      svgCache.delete(file);
      throw error;
    }
    const doc = new DOMParser().parseFromString(text, "image/svg+xml");
    const svg = doc.documentElement;
    if (svg.localName !== "svg" || doc.querySelector("parsererror")) {
      svgCache.delete(file);
      throw new Error("Invalid SVG");
    }
    svg.setAttribute("width", String(s));
    svg.setAttribute("height", String(s));
    if (symbolFor(tile, s) === symbolFor(tile, 24)) {
      svg.setAttribute("stroke-width", getComputedStyle($(`#ip-sizes .u-icon--${s}`)).strokeWidth);
    }
    svg.removeAttribute("aria-hidden");
    svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", tile.dataset.label);
    return new XMLSerializer().serializeToString(svg);
  }
  async function render() {
    const tile = current;
    const selectedSize = size;
    const attempt = ++revision;
    $("#ip-specimen-glyph").innerHTML = useMarkup(tile, size);
    $("#ip-sprite").textContent = sprite(tile, size);
    $("#ip-inline").textContent = "";
    $("#ip-inline-status").textContent = "";
    inlineCopy.disabled = true;
    $("#ip-inline-recovery").hidden = true;
    try {
      const text = await inline(tile, selectedSize);
      if (attempt !== revision) return;
      $("#ip-inline").textContent = text;
      inlineCopy.disabled = false;
      $("#ip-inline-status").textContent = "";
    } catch {
      if (attempt !== revision) return;
      $("#ip-inline-status").textContent = "Inline SVG could not load. Retry or open the SVG file.";
      $("#ip-inline-recovery").hidden = false;
      $("#ip-file").href = `${FILES}${symbolFor(tile, selectedSize).replace(/^u-icon-/, "")}.svg`;
    }
  }
  $("#ip-inline-retry").addEventListener("click", render);
  function openDetail(tile) {
    const firstSelection = !current;
    opener = tile;
    current = tile;
    const d = tile.dataset;
    const custom = d.source === "custom";
    $("#ip-detail-title").textContent = d.label;
    $("#ip-detail-meta").textContent = d.icon;
    $$("#ip-sizes .ip-size-glyph").forEach((slot) => {
      slot.innerHTML = useMarkup(tile, Number(slot.dataset.size));
    });
    if (firstSelection) $("#ip-markup").open = false;
    $("#ip-source").textContent = custom
      ? `Uniform custom glyph, ${detail.dataset.customLicense}.`
      : `Lucide, ${detail.dataset.lucideLicense}.`;
    renderExample(tile);
    $("#ip-copy-status").textContent = "";
    $$("#ip-detail .ip-copy__label").forEach(
      (l) => (l.textContent = l.closest("button")?.dataset.copyInitial || "Copy"),
    );
    tiles.forEach((item) => {
      item.setAttribute("aria-pressed", String(item === current));
      item.tabIndex = item === current ? 0 : -1;
    });
    updateNavigation();
    render();
    placeDetail();
    writeUrl();
  }

  function renderExample(tile) {
    const { exampleKind: kind, exampleLabel: label } = tile.dataset;
    const sample = $("#ip-context-sample");
    const names = {
      button: "Button",
      link: "Navigation",
      fact: "Detail",
      status: "Status",
      reorder: "Reorder",
    };
    $("#ip-context-preview").setAttribute("aria-label", `${names[kind]} example: ${label}`);
    const glyph = useMarkup(tile, ["button", "link", "reorder"].includes(kind) ? 20 : 16);
    // Actual kit markup inside an inert illustration: no dead interactive controls in the tab order.
    if (kind === "button") {
      sample.innerHTML = `<button class="u-button u-button--quiet" type="button">${glyph}<span></span></button>`;
    } else if (kind === "reorder") {
      sample.innerHTML = `<div class="u-cluster"><button class="u-icon-button" type="button" aria-label="Reorder photo">${glyph}</button><span class="ip-reorder-label"></span></div>`;
    } else if (kind === "link") {
      sample.innerHTML = `<ul class="u-nav"><li><a href="#ip-context-title">${glyph}<span></span></a></li></ul>`;
    } else if (kind === "status") {
      sample.innerHTML = `<span class="u-tag">${glyph}<span></span></span>`;
    } else {
      sample.innerHTML = `<ul class="u-card__facts"><li class="ip-context__lead">${glyph}<span></span></li></ul>`;
    }
    // Select the text span, not the outer status tag.
    $(kind === "reorder" ? ".ip-reorder-label" : "svg + span", sample).textContent = label;
  }

  function updateNavigation() {
    const list = visible();
    const index = list.indexOf(current);
    previous.disabled = index <= 0;
    next.disabled = index < 0 || index >= list.length - 1;
    const position = $("#ip-position");
    position.textContent = index < 0 ? "" : `${index + 1} of ${list.length}`;
    if (index >= 0) {
      const name = document.createElement("span");
      name.className = "u-sr";
      name.textContent = `${current.dataset.label}, `;
      position.prepend(name);
    }
  }
  function navigate(direction) {
    const list = visible();
    const target = list[list.indexOf(current) + direction];
    const focused = document.activeElement;
    if (target) openDetail(target);
    if (focused === previous && previous.disabled && !next.disabled) next.focus();
    if (focused === next && next.disabled && !previous.disabled) previous.focus();
  }
  previous.addEventListener("click", () => navigate(-1));
  next.addEventListener("click", () => navigate(1));

  function setSize(value) {
    size = [16, 20, 24].includes(value) ? value : 24;
    sizeControls.forEach((radio) => (radio.checked = Number(radio.value) === size));
    for (const tile of tiles) {
      const svg = $("svg", tile);
      svg.setAttribute("class", `u-icon u-icon--${size}`);
      $("use", svg).setAttribute("href", `${SPRITE}#${symbolFor(tile, size)}`);
    }
    if (current) {
      render();
    }
    writeUrl();
  }
  sizeControls.forEach((radio) => radio.addEventListener("change", () => setSize(Number(radio.value))));

  function writeUrl() {
    const url = new URL(location.href);
    for (const [key, value] of Object.entries({
      q: state.q,
      source: state.source === "all" ? "" : state.source,
      category: state.category === "all" ? "" : state.category,
      size: size === 24 ? "" : String(size),
      icon: current?.dataset.icon || "",
    })) {
      if (value) url.searchParams.set(key, value);
      else url.searchParams.delete(key);
    }
    history.replaceState(history.state, "", url);
  }

  // A reserved preview updates in place: selection never changes the grid geometry or scroll position.
  function placeDetail() {
    previewEmpty.hidden = !!current;
    detail.hidden = !current;
    tiles.forEach((tile) => tile.setAttribute("aria-controls", "ip-detail"));
  }
  function closeDetail(restoreFocus = true) {
    current = null;
    revision++;
    detail.hidden = true;
    previewEmpty.hidden = false;
    tiles.forEach((tile) => tile.setAttribute("aria-pressed", "false"));
    updateNavigation();
    writeUrl();
    if (restoreFocus) {
      const target = opener && !cells.get(opener).hidden ? opener : visible()[0] || input;
      target.focus({ preventScroll: true });
    }
  }
  detail.addEventListener("click", (event) => {
    if (event.target.closest("[data-close]")) closeDetail();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || event.defaultPrevented || !current) return;
    const markup = $("#ip-markup");
    if (markup.open) {
      event.preventDefault();
      markup.open = false;
      markup.querySelector("summary").focus({ preventScroll: true });
    } else if (
      detail.contains(event.target) ||
      grid.contains(event.target) ||
      event.target === document.body
    ) {
      event.preventDefault();
      closeDetail();
    }
  });
  document.addEventListener("pointerdown", (event) => {
    if (!inspector.contains(event.target)) $("#ip-markup").open = false;
  });
  $("#ip-close-code").addEventListener("click", () => {
    $("#ip-markup").open = false;
    $("#ip-markup summary").focus({ preventScroll: true });
  });
  $("#ip-search").dataset.uReady = "";
  $("#ip-toolbar").removeAttribute("inert");
  const params = new URLSearchParams(location.search);
  input.value = params.get("q") || "";
  state.q = norm(input.value);
  if (sources.some((radio) => radio.value === params.get("source"))) state.source = params.get("source");
  if (chips.some((chip) => chip.dataset.category === params.get("category")))
    state.category = params.get("category");
  sources.forEach((radio) => (radio.checked = radio.value === state.source));
  const selected = tiles.find((tile) => tile.dataset.icon === params.get("icon"));
  setSize(Number(params.get("size")));
  $("#ip-browser").dataset.ready = "";
  tiles.forEach((tile) => tile.setAttribute("aria-pressed", "false"));
  apply();
  placeDetail();
  if (selected && visible().includes(selected)) openDetail(selected);
  else if (visible().length) openDetail(visible()[0]);
})();
