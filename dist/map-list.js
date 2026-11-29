(() => {
  // guard:begin (kept equal in every behavior file; see docs/debugging.md)
  const guard = (name, fn, undo) =>
    function (...args) {
      const fail = (error) => {
        const list = (globalThis.UniformErrors ??= []);
        if (!list.some((e) => e.component == name && e.error?.name == error?.name)) {
          console.error(`Uniform: ${name} failed`, error);
          list.push({ component: name, error });
        }
        try {
          undo?.(...args);
        } catch {}
      };
      try {
        const result = fn.apply(this, args);
        return result?.then ? result.catch(fail) : result;
      } catch (error) {
        fail(error);
      }
    };
  const script = globalThis.document?.currentScript?.src;
  if (
    script &&
    (/[?&]u-debug(=|&|$)/.test(location.search) || globalThis.document.documentElement.dataset.uDebug != null)
  )
    import(new URL("debug.js", script));
  // guard:end
  // The phone details are a u-sheet: the page loads the sheet part and calls UniformInteractions.mount().
  // requires: sheet
  // requires: toast
  // Marker prices are format.js's markerPrice: the one compact-price implementation.
  // requires: format.js
  // Every user-visible string this file writes (see interactions/strings.js). Override a key for one mount
  // with mount(root, { strings }) or for a language with UniformStrings.add(locale, { key: text }).
  const EN = {
    "mapList.title": "Property details",
    "mapList.prompt": "Select a marker or result to inspect it.",
    "mapList.empty": "Select a home to explore its photos and facts.",
    "mapList.selected": "Selected {title}.",
    "mapList.selectedNoLocation": "Selected {title}. Location unknown.",
    "mapList.areaNone": "Not provided",
    "mapList.save": "Save property",
    "mapList.saved": "Saved to shortlist",
    "mapList.remove": "Remove from shortlist",
    "mapList.noteSaved": "Saved to shortlist.",
    "mapList.noteRemoved": "Removed from shortlist.",
    "mapList.statusSaved": "Saved {title} to shortlist. {count} saved.",
    "mapList.statusRemoved": "Removed {title} from shortlist. {count} saved.",
    "mapList.shareText": "{title} · {price} · Sample property",
    "mapList.shared": "Property shared.",
    "mapList.linkCopied": "Property link copied.",
    "mapList.shareFailed": "Property could not be shared.",
    "mapList.count": {
      one: "{count} home",
      other: "{count} homes",
    },
    "mapList.showMap": "Show map",
    "mapList.viewDetails": "View full details",
    "mapList.loadingTitle": "Bringing the map into view",
    "mapList.loadingCopy": "Keep exploring your results while the map loads.",
    "mapList.errorTitle": "The map couldn’t load",
    "mapList.errorCopy": "Your places are still here. Try again, or continue in the list.",
    "mapList.announceReady": "Map ready.",
    "mapList.announceLoading": "Map loading. Results remain available.",
    "mapList.announceError": "Map unavailable. Results remain available.",
    "mapList.selectRecord": "Select {title}",
    "mapList.photoOpen": "Open photo {index} of {total}: {room}",
    "mapList.photoCaption": "{room} \u00b7 AI-generated sample",
    "mapList.layers": "Layers",
    "mapList.layersLabel": "Map layers",
    "mapList.layerShown": "{layer} shown on the map.",
    "mapList.layerHidden": "{layer} hidden.",
    "mapList.overlaysUnsupported": "This map can\u2019t draw layers; they are listed here for reference.",
    "mapList.draw": "Filter by area",
    "mapList.drawFailed": "The area tools couldn\u2019t load. The list still works.",
    "mapList.areaCount": {
      one: "{count} home in this area",
      other: "{count} homes in this area",
    },
    "mapList.listOnlyTitle": "Showing the list only",
    "mapList.listOnlyCopy": "The map couldn\u2019t load from any source. Every result is still here.",
    "mapList.listOnlyRetry": "Try the map again",
    "mapList.announceListOnly": "Map unavailable. Showing the list only.",
    "map.select": "Select {title}, {label}",
    "map.cluster": { one: "{count} property. Expand group", other: "{count} properties. Expand group" },
    "map.clusterRange": {
      one: "{count} property, {range}. Expand group",
      other: "{count} properties, {range}. Expand group",
    },
    "map.range": "{from}\u2013{to}",
    "map.clusterText": "{count} \u00b7 {value}",
    "map.withStatus": "{label}. {status}",
    "map.statusSuccess": "Status: good",
    "map.statusWarning": "Status: needs attention",
    "map.statusDanger": "Status: problem",
    "map.statusInfo": "Status: for your information",
    "map.membersLabel": { one: "{count} property in this group", other: "{count} properties in this group" },
    "map.membersHeading": { one: "{count} property here", other: "{count} properties here" },
    "map.membersHint": "Choose a property to see its details.",
    "map.member": "{title} \u00b7 {label}",
    "map.membersClose": "Close properties",
  };
  globalThis.UniformStrings?.define(EN);
  // The catalog when strings.js is loaded; otherwise the built-in English with the same placeholders and plurals.
  const translate = (element, options = {}) => {
    const table = options.defaults ? { ...EN, ...options.defaults } : EN;
    if (globalThis.UniformStrings)
      return globalThis.UniformStrings.translator(element, { ...options, defaults: table });
    let lang = options.locale || element?.closest?.("[lang]")?.lang || "en";
    try {
      lang = Intl.getCanonicalLocales(lang)[0];
    } catch {
      lang = "en";
    }
    const t = (key, values = {}) => {
      let text = options.strings?.[key] ?? table[key];
      if (typeof text === "object")
        text = text[new Intl.PluralRules(lang).select(values.count)] ?? text.other;
      return text.replace(/\{(\w+)\}/g, (_, name) =>
        typeof values[name] === "number" ? values[name].toLocaleString(lang) : (values[name] ?? ""),
      );
    };
    t.locale = lang;
    return t;
  };
  const mounts = new WeakMap();
  // Record fields are the adopter's own data attributes. Map them here instead of renaming markup:
  // mount(root, { fields: { kind: "type" } }) reads data-type wherever this file reads the kind.
  const FIELDS = Object.freeze({
    kind: "kind",
    area: "area",
    description: "description",
    review: "review",
    lat: "lat",
    lng: "lng",
    price: "price",
    beds: "beds",
    currency: "currency",
    status: "status",
    statusLabel: "status-label",
  });
  function fieldConfig(fields = {}) {
    const config = { ...FIELDS };
    for (const [key, name] of Object.entries(fields)) {
      if (!(key in FIELDS)) throw new TypeError(`Unknown map-list field: ${key}`);
      if (typeof name !== "string" || !/^[a-z][a-z0-9-]*$/.test(name))
        throw new TypeError(`Field ${key} must name a data attribute in lower-case kebab case`);
      config[key] = name;
    }
    return config;
  }
  // ---- Marker grammar: one set of rules for every renderer ------------------------------------------------
  // A marker is a 44px button. A single record shows its compact price (never rounded up; the full value is in
  // the accessible name). A group of records shows the price range of its members, or their count when any
  // member has no price (or the currencies differ). Status is a role with a glyph, selection is aria-pressed
  // and preview is data-u-preview. Grouping works in screen space from pixel positions alone, so it is the
  // same whichever tile provider or renderer draws the map; a renderer supplies only the host below.
  // A price marker's hit area in pixels; markers closer than this are grouped.
  const MARKER_WIDTH = 116;
  const MARKER_HEIGHT = 52;
  // Group intersecting marker hit areas in screen space, independent of tile provider.
  function clusterPoints(points, width = MARKER_WIDTH, height = MARKER_HEIGHT) {
    const parents = points.map((_, index) => index);
    const find = (index) => {
      while (parents[index] !== index) {
        parents[index] = parents[parents[index]];
        index = parents[index];
      }
      return index;
    };
    const cells = new Map();
    points.forEach((point, index) => {
      const x = Math.floor(point.x / width),
        y = Math.floor(point.y / height);
      for (let dx = -1; dx <= 1; dx++)
        for (let dy = -1; dy <= 1; dy++) {
          for (const other of cells.get(`${x + dx}:${y + dy}`) || []) {
            if (Math.abs(point.x - points[other].x) < width && Math.abs(point.y - points[other].y) < height)
              parents[find(index)] = find(other);
          }
        }
      const key = `${x}:${y}`;
      if (!cells.has(key)) cells.set(key, []);
      cells.get(key).push(index);
    });
    const groups = new Map();
    points.forEach((point, index) => {
      const key = find(index);
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(point);
    });
    return [...groups.values()];
  }
  // Status words an adopter may use, folded onto the four meaning roles (each draws its own glyph).
  const ROLES = {
    success: "success",
    ok: "success",
    warning: "warning",
    warn: "warning",
    danger: "danger",
    error: "danger",
    info: "info",
  };
  const STATUS_WORDS = {
    success: "map.statusSuccess",
    warning: "map.statusWarning",
    danger: "map.statusDanger",
    info: "map.statusInfo",
  };
  const roleOf = (status) => ROLES[String(status ?? "").toLowerCase()] ?? null;
  // What a marker says for its members: { text, label, range } where label is the full-value wording for the
  // accessible name (null for a plain count). Prices are format.js's markerPrice: a single price and the low
  // end of a range round down, the high end rounds up, and a range collapses to one value only when its two
  // formatted ends are the same text.
  function summarize(members, t) {
    const money = (record, round) => {
      if (!Number.isFinite(record.price)) return null;
      try {
        return globalThis.UniformFormat.markerPrice(record.price, {
          currency: record.currency,
          locale: t.locale,
          round,
        });
      } catch {
        return null;
      }
    };
    if (members.length === 1) {
      const price = money(members[0], "down");
      return { text: price?.text ?? members[0].label, label: price?.label ?? members[0].label, range: false };
    }
    if (
      !members.every((member) => Number.isFinite(member.price)) ||
      new Set(members.map((member) => member.currency || "")).size > 1
    )
      return { text: new Intl.NumberFormat(t.locale).format(members.length), label: null, range: false };
    const ranked = [...members].sort((a, b) => a.price - b.price);
    const low = money(ranked[0], "down");
    // Members at one price have no range to round up: that price is both ends.
    const high = ranked.at(-1).price === ranked[0].price ? low : money(ranked.at(-1), "up");
    if (!low || !high)
      return { text: new Intl.NumberFormat(t.locale).format(members.length), label: null, range: false };
    return low.text === high.text
      ? { text: low.text, label: low.label, range: true }
      : {
          text: t("map.range", { from: low.text, to: high.text }),
          label: t("map.range", { from: low.label, to: high.label }),
          range: true,
        };
  }
  // The status wording every member agrees on, if any.
  const sharedLabel = (members) => {
    const labels = new Set(members.map((member) => member.statusLabel || ""));
    return labels.size === 1 ? [...labels][0] : "";
  };
  // Writes a marker button for its members: class, text, status glyph and accessible name.
  function fillMarker(button, members, t) {
    const clustered = members.length > 1;
    const summary = summarize(members, t);
    const roles = new Set(members.map((member) => roleOf(member.status)));
    const role = roles.size === 1 ? [...roles][0] : null;
    button.className = clustered
      ? summary.range
        ? "u-map-marker u-map-marker--cluster u-map-marker--range"
        : "u-map-marker u-map-marker--cluster"
      : "u-map-marker";
    // A group says how many it holds as well as what they cost, so a group of equal prices is never read as one
    // listing; a plain count already is the count.
    button.textContent =
      clustered && summary.label
        ? t("map.clusterText", {
            count: new Intl.NumberFormat(t.locale).format(members.length),
            value: summary.text,
          })
        : summary.text;
    let name = clustered
      ? summary.label
        ? t("map.clusterRange", { count: members.length, range: summary.label })
        : t("map.cluster", { count: members.length })
      : t("map.select", { title: members[0].title, label: summary.label });
    if (role) {
      const chip = document.createElement("span");
      const mark = document.createElement("span");
      chip.className = "u-map-marker__status";
      chip.setAttribute("aria-hidden", "true");
      mark.className = "u-status";
      mark.setAttribute("data-u-status", role);
      chip.append(mark);
      button.append(chip);
      name = t("map.withStatus", {
        label: name,
        status: sharedLabel(members) || t(STATUS_WORDS[role]),
      });
    }
    button.setAttribute("aria-label", name);
    return summary;
  }
  // The marker layer a renderer drives. host: project(location) -> { x, y } in pixels; unproject({ x, y }) ->
  // [latitude, longitude]; add(element) -> { move(location), remove() }; atMaxZoom(); expand(locations, factor)
  // zooms in by that factor around the locations. Returns { sync, select, preview, filter, setRecords, clear,
  // destroy }; sync() re-groups after the view moved.
  function markerLayer({ root, host, records, clustering = true, strings, locale, onSelect, onPreview }) {
    const t = translate(root, { strings, locale });
    let list = records;
    let visible = new Set(list.map((record) => record.id));
    let selected = null;
    let dialog = null;
    const markers = new Map();
    const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
    function closeMembers(restoreFocus = true) {
      if (!dialog) return;
      dialog.restoreFocus = restoreFocus;
      dialog.close();
      dialog.remove();
      dialog = null;
    }
    function showMembers(members, origin) {
      closeMembers();
      const memberListeners = new AbortController();
      const next = document.createElement("dialog");
      dialog = next;
      next.className = "u-dialog u-map-members";
      next.setAttribute("aria-label", t("map.membersLabel", { count: members.length }));
      const heading = document.createElement("h2");
      heading.className = "u-section-heading";
      heading.textContent = t("map.membersHeading", { count: members.length });
      const hint = document.createElement("p");
      hint.className = "u-hint";
      hint.textContent = t("map.membersHint");
      const choices = document.createElement("div");
      choices.className = "u-map-members__list";
      for (const record of members) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "u-button u-button--quiet";
        button.textContent = t("map.member", { title: record.title, label: summarize([record], t).label });
        button.setAttribute("aria-pressed", String(record.id === selected));
        button.addEventListener(
          "click",
          guard("map", (event) => {
            closeMembers(false);
            onSelect(record.id, event.detail === 0, origin);
          }),
          { signal: memberListeners.signal },
        );
        choices.append(button);
      }
      const close = document.createElement("button");
      close.type = "button";
      close.className = "u-button u-button--quiet";
      close.textContent = t("map.membersClose");
      close.addEventListener("click", guard("map", closeMembers), { signal: memberListeners.signal });
      next.addEventListener(
        "close",
        guard("map", () => {
          memberListeners.abort();
          next.remove();
          if (dialog === next) dialog = null;
          if (next.restoreFocus === false) return;
          if (origin.isConnected) origin.focus({ preventScroll: true });
          else root.focus({ preventScroll: true });
        }),
        { once: true },
      );
      next.append(heading, hint, choices, close);
      root.parentElement.append(next);
      next.showModal();
    }
    function setSelection() {
      for (const { button, members, handle } of markers.values()) {
        const on = members.some((record) => record.id === selected);
        button.setAttribute("aria-pressed", String(on));
        handle.raise?.(on);
      }
    }
    function expand(members) {
      // Zoom just far enough that no two members overlap; distances double per zoom level.
      const projected = members.map((record) => host.project(record.location));
      let factor = 1;
      for (let i = 0; i < projected.length; i++)
        for (let j = i + 1; j < projected.length; j++) {
          const dx = Math.abs(projected[i].x - projected[j].x);
          const dy = Math.abs(projected[i].y - projected[j].y);
          factor = Math.max(
            factor,
            Math.min(dx ? MARKER_WIDTH / dx : Infinity, dy ? MARKER_HEIGHT / dy : Infinity),
          );
        }
      host.expand(
        members.map((record) => record.location),
        factor,
        reduced(),
      );
    }
    function create(key, members) {
      const listeners = new AbortController();
      const button = document.createElement("button");
      button.type = "button";
      fillMarker(button, members, t);
      const clustered = members.length > 1;
      button.addEventListener(
        "click",
        guard("map", (event) => {
          event.stopPropagation();
          if (!clustered) return onSelect(members[0].id, event.detail === 0, button);
          const [first] = members;
          const sameLocation = members.every(
            (record) => record.location[0] === first.location[0] && record.location[1] === first.location[1],
          );
          if (sameLocation || host.atMaxZoom()) return showMembers(members, button);
          expand(members);
          if (event.detail === 0) root.focus({ preventScroll: true });
        }),
        { signal: listeners.signal },
      );
      for (const name of ["pointerenter", "focus"])
        button.addEventListener(
          name,
          guard("map", () => onPreview(clustered ? null : members[0].id)),
          { signal: listeners.signal },
        );
      for (const name of ["pointerleave", "blur"])
        button.addEventListener(
          name,
          guard("map", () => onPreview(null)),
          { signal: listeners.signal },
        );
      markers.set(key, { handle: host.add(button), button, members, listeners });
    }
    function sync() {
      if (host.ready && !host.ready()) return;
      const points = list
        .filter((record) => visible.has(record.id) && record.location)
        .map((record) => ({ record, ...host.project(record.location) }));
      const groups = clustering ? clusterPoints(points) : points.map((point) => [point]);
      const keep = new Set();
      for (const group of groups) {
        const members = group.map((point) => point.record);
        const key = JSON.stringify(members.map((record) => record.id).sort());
        keep.add(key);
        if (!markers.has(key)) create(key, members);
        markers.get(key).handle.move(
          group.length === 1
            ? members[0].location
            : host.unproject({
                x: group.reduce((sum, point) => sum + point.x, 0) / group.length,
                y: group.reduce((sum, point) => sum + point.y, 0) / group.length,
              }),
        );
      }
      for (const [key, entry] of markers)
        if (!keep.has(key)) {
          if (document.activeElement === entry.button) root.focus({ preventScroll: true });
          entry.listeners.abort();
          entry.handle.remove();
          markers.delete(key);
        }
      setSelection();
    }
    // Forgets every marker; remove: false when the map that held them is already gone.
    function clear(remove = true) {
      closeMembers();
      for (const entry of markers.values()) {
        entry.listeners.abort();
        if (remove) entry.handle.remove();
      }
      markers.clear();
    }
    return {
      sync,
      clear,
      located: () => list.filter((record) => visible.has(record.id) && record.location),
      select(id) {
        selected = id;
        setSelection();
      },
      preview(id) {
        for (const { button, members } of markers.values())
          button.dataset.uPreview = String(members.some((record) => record.id === id));
      },
      filter(ids) {
        closeMembers();
        visible = new Set(ids);
        if (!visible.has(selected)) selected = null;
        setSelection();
        sync();
      },
      setRecords(next) {
        clear();
        list = next;
        visible = new Set(next.map((record) => record.id));
        if (!visible.has(selected)) selected = null;
        sync();
      },
      destroy: () => clear(),
    };
  }
  // The colour a layer is drawn in. Layer n takes chart role n (the sixth and later take "other"), read from
  // the legend swatch that wears the same role, so a canvas renderer paints in the system's chart colors and
  // follows the theme; no colour value is written here.
  const seriesName = (series) => (series >= 1 && series <= 5 ? String(Math.floor(series)) : "other");
  function seriesColor(root, series) {
    const probe = document.createElement("span");
    probe.className = "u-legend__swatch u-map-legend__swatch";
    probe.hidden = true;
    probe.dataset.uSeries = seriesName(series);
    root.append(probe);
    const color = getComputedStyle(probe).backgroundColor;
    probe.remove();
    return color;
  }
  // A line pattern per layer, so two layers differ by more than hue: solid, dashed, dotted.
  const DASHES = [null, [4, 3], [1, 3]];
  const dashOf = (series) => DASHES[(Math.max(1, series) - 1) % DASHES.length];
  const GEOJSON = new Set([
    "FeatureCollection",
    "Feature",
    "GeometryCollection",
    "Point",
    "MultiPoint",
    "LineString",
    "MultiLineString",
    "Polygon",
    "MultiPolygon",
  ]);
  // Layers as the renderers take them: { id, label, data, series, visible }. Bad layers throw before anything
  // is drawn.
  function normalizeOverlays(layers = []) {
    if (!Array.isArray(layers)) throw new TypeError("Overlays must be an array of layers");
    const ids = new Set();
    return layers.map((layer, index) => {
      if (typeof layer?.id !== "string" || !layer.id || ids.has(layer.id))
        throw new TypeError("Overlay ids must be unique nonempty strings");
      ids.add(layer.id);
      if (!GEOJSON.has(layer.data?.type)) throw new TypeError(`Overlay ${layer.id} needs GeoJSON data`);
      return {
        id: layer.id,
        label: String(layer.label ?? layer.id),
        data: layer.data,
        series: Number.isFinite(layer.series) ? layer.series : index + 1,
        visible: layer.visible !== false,
      };
    });
  }
  // ---- One provider failure rule, for every renderer -------------------------------------------------------
  // A tile provider has failed when FAILURES tile requests fail within WINDOW ms, or when more than SHARE of at
  // least MINIMUM requests within that window fail, whether the map was ready yet or not. A view that settles
  // before the map is ready with no tile loaded and some failed has failed too. One lost tile is a flaky
  // network, not a failed provider: it is counted and otherwise ignored. A renderer reports each request
  // (loaded() or failed()) and the rule says when to give up; onFail runs once.
  const TILE_RULE = Object.freeze({ failures: 6, share: 0.5, minimum: 4, window: 10000 });
  function tileHealth(onFail, { now = () => Date.now(), rule = TILE_RULE } = {}) {
    let log = [];
    let tripped = false;
    const trip = () => {
      if (tripped) return;
      tripped = true;
      onFail(log.filter(([, ok]) => !ok).length, log.length);
    };
    const record = (ok) => {
      if (tripped) return;
      const at = now();
      log = log.filter(([time]) => at - time <= rule.window);
      log.push([at, ok]);
      const bad = log.filter(([, fine]) => !fine).length;
      if (bad >= rule.failures || (log.length >= rule.minimum && bad / log.length > rule.share)) trip();
    };
    return {
      loaded: () => record(true),
      failed: () => record(false),
      // The first view settled, before the map was ready: nothing loaded and something failed.
      settled() {
        if (log.length && log.every(([, ok]) => !ok)) trip();
      },
    };
  }
  const grammar = Object.freeze({
    tileHealth,
    tileRule: TILE_RULE,
    clusterPoints,
    summarize,
    fillMarker,
    markerLayer,
    roleOf,
    seriesColor,
    dashOf,
    normalizeOverlays,
    translate,
    width: MARKER_WIDTH,
    height: MARKER_HEIGHT,
  });
  function mount(root, options = {}) {
    if (!root) throw new TypeError("A map-list root is required");
    if (mounts.has(root)) return mounts.get(root);
    const fields = fieldConfig(options.fields);
    const t = translate(root, options);
    const field = (card, key) => card.getAttribute(`data-${fields[key]}`);
    const located = (card) => card.hasAttribute(`data-${fields.lat}`);
    // A result is the kit's listing card (u-card); older markup (h2, strong) still reads.
    const titleOf = (card) => card.querySelector(".u-card__title, h2")?.textContent.trim() ?? "";
    const priceOf = (card) => card.querySelector(".u-card__price, strong")?.textContent.trim() ?? "";
    const pickOf = (card) => card.querySelector("[data-u-select]");
    const abort = new AbortController();
    const listen = (target, name, handler) =>
      target?.addEventListener(name, guard("map-list", handler), { signal: abort.signal });
    // Filters: the type chip (data-u-map-filter, by kind) and any chip that names its field (price, beds), plus
    // the search box. A chip's value "all" lifts it; "min-max" is a range; a bare number is a minimum.
    const filters = [...root.querySelectorAll("[data-u-map-filter]")];
    const filter = filters.find((item) => !item.dataset.uMapFilter) ?? filters[0];
    const search = root.querySelector("[data-u-map-search]");
    const clears = [...root.querySelectorAll("[data-u-map-clear]")];
    const savedCount = root.querySelector("[data-u-map-saved]");
    let cards = [...root.querySelectorAll("[data-u-record]")];
    let pins = [...root.querySelectorAll("[data-u-pin]")];
    const saved = new Set();
    const saveButton = root.querySelector("[data-u-selection-save]");
    let selected = null;
    let trigger = null;
    const summary = root.querySelector("[data-u-map-selection]");
    // The details are a real u-sheet (parts/sheet.js, u-sheet--inline): a side panel from 64em, a sheet
    // below it. The sheet script owns the snap positions, the handle, the dismissal and the inert page;
    // desktop swaps this pane with the map and keeps the selection when returning to the map.
    const sheet = root.querySelector(".u-map__sheet");
    // Below 64em the layout is map or list (a phone or a tablet), and the details are a sheet.
    const phone = matchMedia("(max-width: 63.99em)");
    const detailViewport = root.querySelector(".u-map__detail");
    let detailRecord = null;
    const showSheet = (open) => sheet && globalThis.UniformInteractions?.sheet?.(sheet, open);
    const sheetOpen = () => Boolean(sheet?.closest(".u-sheet__dialog")?.open);
    let pointerType = "";
    // Show a result where the user acted: a toast beside the card they used. The status line announces it.
    function feedback(origin, text, announce = text) {
      if (announce) summary.textContent = announce;
      const card = origin?.closest("[data-u-record]");
      if (!card) return;
      // The status line announces it, so the toast's own text stays silent: one announcement, not two. The toast
      // reaches the page now or a beat later (a new live region waits), so watch for it once.
      const silence = () => {
        const message = [...document.querySelectorAll(".u-toast__message")].find(
          (m) => m.textContent === text,
        );
        message?.setAttribute("aria-hidden", "true");
        return Boolean(message);
      };
      globalThis.UniformInteractions?.toast(text);
      if (!silence()) {
        const watch = new MutationObserver(() => silence() && watch.disconnect());
        watch.observe(document.body, { childList: true, subtree: true });
        setTimeout(() => watch.disconnect(), 1000);
      }
    }
    function revealResult(card) {
      const pane = root.querySelector(".u-map__results");
      if (!card || !pane.getClientRects().length) return;
      const bounds = pane.getBoundingClientRect();
      const item = card.getBoundingClientRect();
      const top = bounds.top + pane.clientTop;
      const bottom = top + pane.clientHeight;
      let delta = 0;
      if (item.top < top) delta = item.top - top;
      else if (item.bottom > bottom)
        delta = item.height > pane.clientHeight ? item.top - top : item.bottom - bottom;
      if (delta)
        pane.scrollBy({
          top: delta,
          behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
        });
    }
    function revealDetails(keyboard = false) {
      // An open phone sheet took focus when it opened.
      if (sheetOpen()) return;
      if (keyboard || phone.matches || trigger?.closest(".u-map__surface"))
        details.focus({ preventScroll: true });
    }
    function syncLocationView() {
      const card = cards.find((item) => item.dataset.uRecord === selected);
      const missing = Boolean(card && !located(card));
      const surface = root.querySelector(".u-map__surface");
      const unavailable = surface.dataset.uState && surface.dataset.uState !== "ready";
      const failed = surface.dataset.uState === "error";
      const notice = root.querySelector("[data-u-map-location-status]");
      if (notice) {
        notice.hidden = !missing || Boolean(unavailable);
        const name = notice.querySelector("[data-u-map-location-name]");
        if (name) name.textContent = card ? titleOf(card) : "";
      }
      const canvas = root.querySelector(".u-map__canvas");
      const obscured = Boolean(failed || (missing && notice));
      canvas.dataset.uObscured = String(obscured);
      canvas.inert = obscured;
      canvas.setAttribute("aria-hidden", String(obscured));
    }
    // The details' photos are the record's own: links the card carries (data-u-photos), else its one photo.
    // Each opens the shared viewer; a record without a photo shows none rather than the previous record's.
    function showPhotos(card) {
      const strip = root.querySelector("[data-u-selection-photos]");
      if (!strip) return;
      const make = (name, className) =>
        Object.assign(document.createElement(name), className ? { className } : {});
      const listed = [...card.querySelectorAll("[data-u-photos] a[href]")].map((link) => ({
        full: link.href,
        thumb: link.querySelector("img")?.currentSrc || link.querySelector("img")?.src || link.href,
        alt: link.querySelector("img")?.alt ?? "",
        room: link.dataset.uRoom || "",
      }));
      const own = card.querySelector(".u-card__media img, :scope > figure img");
      if (!listed.length && own)
        listed.push({
          full: own.currentSrc || own.src,
          thumb: own.currentSrc || own.src,
          alt: own.alt,
          room: "",
        });
      const figures = listed.map((photo, at) => {
        const figure = make("figure");
        const link = make("a", "u-gallery__open");
        link.href = photo.full;
        const image = make("img");
        image.src = photo.thumb;
        image.alt = photo.alt;
        image.width = 480;
        image.height = 320;
        if (at) image.loading = "lazy";
        link.setAttribute(
          "aria-label",
          t("mapList.photoOpen", { index: at + 1, total: listed.length, room: photo.alt }),
        );
        link.append(image);
        figure.append(link);
        // The viewer shows this caption full screen: the photo is named a sample there, and the strip stays quiet.
        if (photo.room)
          figure.append(
            Object.assign(make("figcaption", "u-sr"), {
              textContent: t("mapList.photoCaption", { room: photo.room }),
            }),
          );
        return figure;
      });
      strip.replaceChildren(...figures);
      strip.scrollTo?.({ left: 0 });
      const gallery = strip.closest(".u-gallery");
      if (gallery) gallery.hidden = !figures.length;
    }
    function select(id) {
      selected = id;
      cards.forEach((card) => {
        const active = card.dataset.uRecord === id;
        card.dataset.uSelected = String(active);
        // The edge and the control's current/pressed state carry selection without adding copy.
        if (active) card.dataset.uState = "selected";
        else if (card.dataset.uState === "selected") delete card.dataset.uState;
        const pick = pickOf(card);
        if (pick?.localName === "button") pick.setAttribute("aria-pressed", String(active));
        else if (active) pick?.setAttribute("aria-current", "true");
        else pick?.removeAttribute("aria-current");
      });
      pins.forEach((pin) => {
        if (pin.dataset.uPin === id) pin.setAttribute("aria-current", "true");
        else pin.removeAttribute("aria-current");
      });
      const card = cards.find((card) => card.dataset.uRecord === id);
      syncLocationView();
      const locationNotice = root.querySelector("[data-u-selection-location-notice]");
      if (locationNotice) locationNotice.hidden = !card || located(card);
      root.querySelector("[data-u-selection-title]").textContent = card ? titleOf(card) : t("mapList.title");
      details.dataset.uOpen = String(Boolean(card));
      summary.textContent = card
        ? t(located(card) ? "mapList.selected" : "mapList.selectedNoLocation", {
            title: titleOf(card),
          })
        : t("mapList.prompt");
      root.querySelector("[data-u-selection-facts]").hidden = !card;
      const empty = root.querySelector("[data-u-selection-empty]");
      if (empty) empty.hidden = Boolean(card);
      const actions = root.querySelector("[data-u-selection-actions]");
      if (actions) actions.hidden = !card;
      if (detailViewport && detailRecord !== selected) {
        detailViewport.scrollTop = 0;
        detailRecord = selected;
      }
      const dismissControl = root.querySelector("[data-u-map-dismiss]");
      if (dismissControl) dismissControl.hidden = !card;
      if (card) {
        showPhotos(card);
        const facts = [...card.querySelectorAll(".u-card__facts li")]
          .map((item) => item.textContent.trim())
          .join(" \u00b7 ");
        for (const [selector, value] of [
          ["[data-u-selection-kind]", field(card, "kind")],
          ["[data-u-selection-area]", field(card, "area") || t("mapList.areaNone")],
          ["[data-u-selection-description]", field(card, "description") || ""],
          ["[data-u-selection-review]", field(card, "review") || ""],
          ["[data-u-selection-price]", priceOf(card)],
          ["[data-u-selection-layout]", facts || card.querySelector("p")?.textContent.trim() || ""],
          [
            "[data-u-selection-location]",
            card.querySelector(".u-card__meta, .u-hint")?.textContent.trim() ?? "",
          ],
        ]) {
          const output = root.querySelector(selector);
          if (output) output.textContent = value;
        }
        // The status tag keeps the card's own tone and words (ledger tag: glyph, edge and text).
        const status = root.querySelector("[data-u-selection-status]");
        const cardStatus = card.querySelector(".u-card__status");
        if (status) {
          status.hidden = !cardStatus;
          if (cardStatus) {
            status.className = cardStatus.className;
            status.textContent = cardStatus.textContent;
          }
        }
        const open = root.querySelector("[data-u-selection-open]");
        const own = pickOf(card);
        if (open) {
          open.textContent = t("mapList.viewDetails");
          if (own?.getAttribute("href")) open.setAttribute("href", own.getAttribute("href"));
          else open.hidden = true;
        }
        if (saveButton) {
          saveButton.textContent = saved.has(id) ? t("mapList.saved") : t("mapList.save");
          saveButton.setAttribute("aria-pressed", String(saved.has(id)));
        }
      }
      showSheet(Boolean(card));
      root.dispatchEvent(new CustomEvent("uniform:map-select", { detail: { id }, bubbles: true }));
    }
    // The resting texts come from the string catalog, so a page in another language never keeps the English
    // markup until the first selection.
    root.querySelector("[data-u-selection-title]").textContent = t("mapList.title");
    summary.textContent = t("mapList.prompt");
    const restingHint = root.querySelector("[data-u-selection-empty]");
    if (restingHint) restingHint.textContent = t("mapList.empty");
    if (saveButton) saveButton.textContent = t("mapList.save");
    // The area filter (see map-draw.js): a test of [latitude, longitude]. A record without a location is
    // outside any area.
    let areaTest = null;
    let rememberFilters = null;
    // One chip against one card: the type chip compares the kind, a named chip compares its number (a range
    // "min-max", or a minimum).
    function passes(card, control) {
      const value = control.value;
      if (value === "all" || value === "") return true;
      const by = control.dataset.uMapFilter || "kind";
      if (by === "kind") return field(card, "kind") === value;
      const own = Number(field(card, by));
      if (!Number.isFinite(own) || field(card, by) === null || field(card, by) === "") return false;
      const [low, high] = value.includes("-") ? value.split("-") : [value, ""];
      return own >= (low === "" ? -Infinity : Number(low)) && (high === "" || own <= Number(high));
    }
    const words = (text) => text.toLocaleLowerCase(t.locale).split(/\s+/).filter(Boolean);
    function matchesSearch(card) {
      const wanted = words(search?.value ?? "");
      if (!wanted.length) return true;
      const text = words(
        `${titleOf(card)} ${card.querySelector(".u-card__meta, .u-hint")?.textContent ?? ""} ${field(card, "kind") ?? ""}`,
      ).join(" ");
      return wanted.every((word) => text.includes(word));
    }
    const filtered = () =>
      Boolean(areaTest) ||
      Boolean(search?.value.trim()) ||
      filters.some((control) => !["all", ""].includes(control.value));
    function resetFilters() {
      filters.forEach((control) => (control.value = control.querySelector("option")?.value ?? "all"));
      if (search) search.value = "";
      areaTest = null;
      update();
    }
    function update() {
      cards.forEach((card) => {
        card.hidden =
          !filters.every((control) => passes(card, control)) ||
          !matchesSearch(card) ||
          Boolean(areaTest && !(located(card) && areaTest([+field(card, "lat"), +field(card, "lng")])));
      });
      pins.forEach((pin) => {
        pin.toggleAttribute(
          "hidden",
          Boolean(cards.find((card) => card.dataset.uRecord === pin.dataset.uPin)?.hidden),
        );
      });
      const visible = cards.filter((card) => !card.hidden);
      if (!visible.some((card) => card.dataset.uRecord === selected)) select(null);
      root.dispatchEvent(
        new CustomEvent("uniform:map-filter", {
          detail: { ids: visible.map((card) => card.dataset.uRecord) },
          bubbles: true,
        }),
      );
      root.querySelector("[data-u-map-empty]").hidden = visible.length > 0;
      root.querySelector("[data-u-map-count]").textContent = areaTest
        ? t("mapList.areaCount", { count: visible.length })
        : t("mapList.count", { count: visible.length, located: visible.filter(located).length });
      rememberFilters?.();
      // Clear does something only while something is filtered.
      clears.forEach((button) => {
        if (button.closest("[data-u-map-empty]")) return;
        button.disabled = !filtered();
      });
    }
    listen(root, "uniform:context-open", (event) => {
      const card = event.detail.trigger.closest("[data-u-record]");
      if (!card) return;
      event.detail.menu.querySelector('[data-u-context-action="save"]').textContent = saved.has(
        card.dataset.uRecord,
      )
        ? t("mapList.remove")
        : t("mapList.save");
      event.detail.menu.querySelector('[data-u-context-action="share"]').disabled =
        !navigator.share && !navigator.clipboard?.writeText;
    });
    listen(root, "uniform:context-action", (event) => {
      const card = event.detail.trigger.closest("[data-u-record]");
      if (!card) return;
      const id = card.dataset.uRecord;
      if (event.detail.action === "view") {
        trigger = pickOf(card);
        select(id);
        revealDetails(true);
      } else if (event.detail.action === "save") {
        // Saving from a card's menu changes the shortlist and nothing else: the sheet stays closed, and
        // an open sheet for this record updates its own button.
        toggleSaved(id);
        const title = titleOf(card);
        feedback(
          event.detail.trigger,
          saved.has(id) ? t("mapList.noteSaved") : t("mapList.noteRemoved"),
          t(saved.has(id) ? "mapList.statusSaved" : "mapList.statusRemoved", { title, count: saved.size }),
        );
      } else if (event.detail.action === "share") {
        // A card whose link is a page of its own shares that page; otherwise this page with the record in its address.
        const page = pickOf(card)?.getAttribute("href");
        const shared = card.dataset.uShareUrl || (page && !page.startsWith("#") ? page : "");
        const url = new URL(shared || location.href, location.href);
        if (shared) url.pathname = url.pathname.replace("/previews/", "/");
        else {
          url.pathname = url.pathname.replace("/previews/", "/");
          url.hash = `property=${encodeURIComponent(id)}`;
        }
        const data = {
          title: titleOf(card),
          text: t("mapList.shareText", {
            title: titleOf(card),
            price: priceOf(card),
          }),
          url: url.href,
        };
        const native = typeof navigator.share === "function";
        const result = native ? navigator.share(data) : navigator.clipboard.writeText(data.url);
        result.then(
          () => feedback(event.detail.trigger, native ? t("mapList.shared") : t("mapList.linkCopied")),
          (error) => {
            if (error.name !== "AbortError") feedback(event.detail.trigger, t("mapList.shareFailed"));
          },
        );
      }
    });
    function toggleSaved(id) {
      if (saved.has(id)) saved.delete(id);
      else saved.add(id);
      if (savedCount) savedCount.textContent = new Intl.NumberFormat(t.locale).format(saved.size);
      if (selected === id) select(id);
    }
    listen(saveButton, "click", () => {
      if (!selected) return;
      toggleSaved(selected);
      summary.textContent = t(saved.has(selected) ? "mapList.statusSaved" : "mapList.statusRemoved", {
        title: root.querySelector("[data-u-selection-title]").textContent,
        count: saved.size,
      });
    });
    filters.forEach((control) => listen(control, "change", update));
    listen(search, "input", update);
    clears.forEach((button) =>
      listen(button, "click", () => {
        const inEmpty = Boolean(button.closest("[data-u-map-empty]"));
        resetFilters();
        // The control that was pressed may now be disabled or hidden: focus goes to the first result or the field.
        const first = cards.find((card) => !card.hidden);
        (inEmpty && first ? pickOf(first) : (search ?? filter))?.focus({ preventScroll: true });
      }),
    );
    function setView(view) {
      root.querySelector(".u-map__layout").dataset.uView = view;
      const settings = root.querySelector("[data-u-map-gallery-controls]");
      if (settings) settings.hidden = view !== "gallery";
      root
        .querySelectorAll("[data-u-map-view]")
        .forEach((item) => (item.checked = item.dataset.uMapView === view));
    }
    root
      .querySelectorAll("[data-u-map-view]")
      .forEach((radio) => listen(radio, "change", () => radio.checked && setView(radio.dataset.uMapView)));
    listen(root.querySelector("[data-u-map-columns]"), "change", (event) => {
      root.querySelector(".u-map__results").dataset.uColumns = event.target.value;
    });
    listen(root.querySelector("[data-u-map-card-size]"), "change", (event) => {
      root.querySelector(".u-map__results").dataset.uCardSize = event.target.value;
    });
    // List-only: when no map source works, the results take the whole width and a message says why. The view
    // the person had comes back when the map does.
    let listOnlyNote = null;
    let viewBefore = null;
    function showListOnly(on) {
      const layout = root.querySelector(".u-map__layout");
      if (on && viewBefore === null && layout.dataset.uView !== "gallery") {
        viewBefore = layout.dataset.uView;
        setView("list");
      } else if (!on && viewBefore !== null) {
        setView(viewBefore);
        viewBefore = null;
      }
      root
        .querySelectorAll('[data-u-map-view="both"], [data-u-map-view="map"]')
        .forEach((button) => (button.disabled = on));
      if (on && !listOnlyNote) {
        listOnlyNote = document.createElement("div");
        listOnlyNote.className = "u-callout u-callout--warning u-map__list-only";
        listOnlyNote.setAttribute("role", "status");
        const title = document.createElement("strong");
        title.textContent = t("mapList.listOnlyTitle");
        const copy = document.createElement("p");
        copy.textContent = t("mapList.listOnlyCopy");
        const retry = document.createElement("button");
        retry.type = "button";
        retry.className = "u-button u-button--quiet";
        retry.textContent = t("mapList.listOnlyRetry");
        listen(retry, "click", () => {
          root.dispatchEvent(new CustomEvent("uniform:map-retry", { bubbles: true }));
        });
        listOnlyNote.append(title, copy, retry);
        layout.before(listOnlyNote);
      }
      if (listOnlyNote) listOnlyNote.hidden = !on;
    }
    // The map's tools (layers, and the search-this-area tools a part adds) sit in one column over the map. They
    // show while the map is ready.
    let tools = null;
    function toolsColumn() {
      if (!tools) {
        tools = document.createElement("div");
        tools.className = "u-map-tools";
        tools.hidden = true;
        root.querySelector(".u-map__surface").append(tools);
      }
      return tools;
    }
    const iconNode = (paths) => {
      const ns = "http://www.w3.org/2000/svg";
      const svg = document.createElementNS(ns, "svg");
      svg.setAttribute("viewBox", "0 0 24 24");
      svg.setAttribute("aria-hidden", "true");
      for (const d of paths) {
        const path = document.createElementNS(ns, "path");
        path.setAttribute("d", d);
        svg.append(path);
      }
      return svg;
    };
    const ICONS = {
      layers: ["M12 2 2 7l10 5 10-5-10-5Z", "M2 17l10 5 10-5", "M2 12l10 5 10-5"],
      draw: ["M12 3 21 9.500 17.500 20h-11L3 9.500 12 3Z"],
      shown: ["M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z", "M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z"],
      hidden: [
        "M10.7 5.1A10 10 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-2.2 3.2",
        "M6.6 6.6C3.6 8.4 2 12 2 12s3.5 7 10 7a9.700 9.700 0 0 0 5.400-1.600",
        "M2 2l20 20",
      ],
    };
    // The layer legend: a toggle that opens a list of the layers, each with its swatch (the chart role it is
    // drawn in) and a show/hide toggle. Rebuilt from the layers each time; open or closed is kept.
    let legend = null;
    let legendOpen = false;
    function showLegend(layers, supported = true) {
      legend?.abort.abort();
      legend?.nodes.forEach((node) => node.remove());
      legend = null;
      if (!layers.length) {
        if (tools) tools.hidden = !tools.children.length || surfaceState() !== "ready";
        return;
      }
      const abort = new AbortController();
      const on = (target, name, handler) =>
        target.addEventListener(name, guard("map-list", handler), { signal: abort.signal });
      const column = toolsColumn();
      const toggle = document.createElement("button");
      toggle.type = "button";
      toggle.className = "u-icon-button u-icon-button--overlay u-map-tools__layers";
      toggle.setAttribute("aria-label", t("mapList.layers"));
      toggle.setAttribute("aria-expanded", String(legendOpen));
      toggle.append(iconNode(ICONS.layers));
      const panel = document.createElement("section");
      panel.className = "u-map-legend";
      panel.id = `u-map-legend-${++legendCount}`;
      panel.setAttribute("aria-label", t("mapList.layersLabel"));
      panel.hidden = !legendOpen;
      toggle.setAttribute("aria-controls", panel.id);
      const list = document.createElement("ul");
      list.className = "u-legend u-map-legend__list";
      for (const layer of layers) {
        const item = document.createElement("li");
        item.className = "u-map-legend__item";
        const swatch = document.createElement("span");
        swatch.className = "u-legend__swatch u-map-legend__swatch";
        swatch.dataset.uSeries = seriesName(layer.series);
        swatch.setAttribute("aria-hidden", "true");
        const label = document.createElement("span");
        label.className = "u-map-legend__label";
        label.textContent = layer.label;
        const button = document.createElement("button");
        button.type = "button";
        button.className = "u-icon-button u-icon-button--overlay";
        button.setAttribute("aria-label", layer.label);
        const paint = () => {
          button.setAttribute("aria-pressed", String(layer.visible));
          button.replaceChildren(iconNode(layer.visible ? ICONS.shown : ICONS.hidden));
        };
        paint();
        on(button, "click", () => {
          layer.visible = !layer.visible;
          paint();
          root.querySelector("[data-u-map-announcement]").textContent = t(
            layer.visible ? "mapList.layerShown" : "mapList.layerHidden",
            { layer: layer.label },
          );
          root.dispatchEvent(
            new CustomEvent("uniform:map-overlay", {
              detail: { id: layer.id, visible: layer.visible },
              bubbles: true,
            }),
          );
        });
        item.append(swatch, label, button);
        list.append(item);
      }
      panel.append(list);
      if (!supported) {
        const note = document.createElement("p");
        note.className = "u-hint u-map-legend__note";
        note.textContent = t("mapList.overlaysUnsupported");
        panel.append(note);
      }
      on(toggle, "click", () => {
        legendOpen = !legendOpen;
        toggle.setAttribute("aria-expanded", String(legendOpen));
        panel.hidden = !legendOpen;
      });
      on(panel, "keydown", (event) => {
        if (event.key !== "Escape" || !legendOpen) return;
        event.stopPropagation();
        legendOpen = false;
        toggle.setAttribute("aria-expanded", "false");
        panel.hidden = true;
        toggle.focus();
      });
      column.prepend(toggle);
      column.append(panel);
      legend = { abort, nodes: [toggle, panel] };
      column.hidden = surfaceState() !== "ready";
    }
    let legendCount = 0;
    // The area tool: its toggle is here and costs a button; the tools it opens (draw, radius, search this
    // area, clear) are map-draw.js, fetched by load() the first time the toggle is used.
    let draw = null;
    function drawTool(load) {
      if (draw) return;
      const abort = new AbortController();
      const button = document.createElement("button");
      button.type = "button";
      button.className = "u-icon-button u-icon-button--overlay u-map-tools__draw";
      button.setAttribute("aria-label", t("mapList.draw"));
      button.setAttribute("aria-expanded", "false");
      button.append(iconNode(ICONS.draw));
      let handle = null;
      button.addEventListener(
        "click",
        guard("map-list", async () => {
          if (!handle) {
            if (button.hasAttribute("aria-busy")) return;
            button.setAttribute("aria-busy", "true");
            try {
              handle = await load(button);
            } catch (error) {
              root.querySelector("[data-u-map-announcement]").textContent = t("mapList.drawFailed");
              throw error;
            } finally {
              button.removeAttribute("aria-busy");
            }
          }
          button.setAttribute("aria-expanded", String(handle.toggle()));
        }),
        { signal: abort.signal },
      );
      const column = toolsColumn();
      column.append(button);
      column.hidden = surfaceState() !== "ready";
      draw = { button, destroy: () => (abort.abort(), button.remove(), handle?.destroy()) };
    }
    const surfaceState = () => root.querySelector(".u-map__surface")?.dataset.uState;
    // A light drawing of where the results are, in the map's place until the renderer is ready. It is made of
    // the records' own locations, fills the canvas without changing its size, and goes when the map is ready.
    let placeholderState = "idle";
    function placeholder(records) {
      const canvas = root.querySelector(".u-map__canvas");
      if (!canvas || placeholderState === "cleared") return;
      canvas.querySelector(".u-map-placeholder")?.remove();
      const located = records.filter((record) => record.location);
      const ns = "http://www.w3.org/2000/svg";
      const figure = document.createElement("div");
      figure.className = "u-map-placeholder";
      figure.setAttribute("aria-hidden", "true");
      const svg = document.createElementNS(ns, "svg");
      svg.setAttribute("viewBox", "0 0 100 60");
      svg.setAttribute("preserveAspectRatio", "xMidYMid slice");
      const grid = document.createElementNS(ns, "path");
      grid.setAttribute("class", "u-map-placeholder__grid");
      grid.setAttribute("d", "M0 14H100M0 31H100M0 48H100M18 0V60M46 0V60M74 0V60M0 60L100 0");
      svg.append(grid);
      const lats = located.map((record) => record.location[0]);
      const lngs = located.map((record) => record.location[1]);
      const span = (values) => Math.max(Math.max(...values) - Math.min(...values), 1e-6);
      for (const record of located) {
        const dot = document.createElementNS(ns, "circle");
        dot.setAttribute("class", "u-map-placeholder__dot");
        dot.setAttribute("r", "1.8");
        dot.setAttribute(
          "cx",
          String(
            located.length === 1 ? 50 : 12 + ((record.location[1] - Math.min(...lngs)) / span(lngs)) * 76,
          ),
        );
        dot.setAttribute(
          "cy",
          String(
            located.length === 1 ? 30 : 8 + (1 - (record.location[0] - Math.min(...lats)) / span(lats)) * 44,
          ),
        );
        svg.append(dot);
      }
      figure.append(svg);
      canvas.prepend(figure);
      placeholderState = "shown";
    }
    function clearPlaceholder() {
      root.querySelector(".u-map-placeholder")?.remove();
      placeholderState = "cleared";
    }
    const stateControl = root.querySelector("[data-u-map-state]");
    function setMapState(state) {
      const surface = root.querySelector(".u-map__surface");
      surface.setAttribute("aria-busy", String(state === "loading"));
      surface.dataset.uState = state;
      // While loading the map stays in view (CSS reduces the notice to a progress track); only an
      // error covers it. Copy changes only for a visible notice, so hiding it never shows error text.
      root.querySelector("[data-u-map-notice]").hidden = state === "ready" || state === "list-only";
      root.querySelector("[data-u-map-retry]").hidden = state !== "error";
      if (state === "loading" || state === "error") {
        const loading = state === "loading";
        root.querySelector("[data-u-map-notice-title]").textContent = t(
          loading ? "mapList.loadingTitle" : "mapList.errorTitle",
        );
        root.querySelector("[data-u-map-notice-copy]").textContent = t(
          loading ? "mapList.loadingCopy" : "mapList.errorCopy",
        );
      }
      root.querySelector("[data-u-map-announcement]").textContent = t(
        state === "ready"
          ? "mapList.announceReady"
          : state === "loading"
            ? "mapList.announceLoading"
            : state === "list-only"
              ? "mapList.announceListOnly"
              : "mapList.announceError",
      );
      if (stateControl && [...stateControl.options].some((option) => option.value === state))
        stateControl.value = state;
      showListOnly(state === "list-only");
      if (tools) tools.hidden = state !== "ready" || !tools.children.length;
      if (state === "ready" || state === "list-only") clearPlaceholder();
      syncLocationView();
      root.dispatchEvent(new CustomEvent("uniform:map-state", { detail: { state }, bubbles: true }));
    }
    listen(stateControl, "change", () => setMapState(stateControl.value));
    listen(root.querySelector("[data-u-map-retry]"), "click", () => {
      root.dispatchEvent(new CustomEvent("uniform:map-retry", { bubbles: true }));
      (stateControl || filter).focus({ preventScroll: true });
    });
    listen(root.querySelector("[data-u-map-show-list]"), "click", () => {
      root.querySelector(".u-map__layout").dataset.uView = "list";
      root
        .querySelectorAll("[data-u-map-view]")
        .forEach((radio) => (radio.checked = radio.dataset.uMapView === "list"));
      const first = cards.find((card) => !card.hidden);
      (first ? pickOf(first) : (search ?? filter))?.focus({ preventScroll: true });
    });
    function dismiss() {
      // Desktop returns to the same map and keeps the selected card and pin. Phone dismissal keeps the
      // existing sheet contract: closing the sheet clears its selection.
      if (phone.matches) select(null);
      else {
        details.dataset.uOpen = "false";
        showSheet(false);
      }
      if (trigger && trigger.getClientRects().length) trigger.focus({ preventScroll: true });
      else (search ?? filter)?.focus({ preventScroll: true });
    }
    listen(root.querySelector("[data-u-map-dismiss]"), "click", dismiss);
    const back = root.querySelector("[data-u-map-back]");
    if (back) back.setAttribute("aria-label", t("mapList.showMap"));
    listen(back, "click", dismiss);
    const details = root.querySelector(".u-map__selection");
    // A sheet dragged down, closed with its button or with Escape reports it; the selection follows.
    listen(sheet, "uniform:sheet-close", () => {
      if (selected) dismiss();
    });
    listen(root, "keydown", (event) => {
      if (event.target.closest("dialog[open]")) return;
      if (event.key === "Escape" && selected && details.dataset.uOpen === "true") {
        event.preventDefault();
        dismiss();
      }
    });
    listen(root, "keydown", (event) => {
      if (
        !["ArrowUp", "ArrowDown", "Home", "End"].includes(event.key) ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey
      )
        return;
      const control = event.target.closest("[data-u-select]");
      if (!control) return;
      const visible = cards.filter((card) => !card.hidden);
      const index = visible.indexOf(control.closest("[data-u-record]"));
      if (index < 0) return;
      event.preventDefault();
      const next =
        event.key === "Home"
          ? 0
          : event.key === "End"
            ? visible.length - 1
            : Math.max(0, Math.min(visible.length - 1, index + (event.key === "ArrowDown" ? 1 : -1)));
      const card = visible[next];
      trigger = pickOf(card);
      select(card.dataset.uRecord);
      revealResult(card);
      // On a phone the sheet now covers the list and the list is inert, so focus goes to the sheet.
      (sheet?.dataset.uState === "expanded" ? root.querySelector("[data-u-selection-title]") : trigger).focus(
        { preventScroll: true },
      );
    });
    function preview(id) {
      root.dispatchEvent(new CustomEvent("uniform:map-preview", { detail: { id }, bubbles: true }));
      [...cards, ...pins].forEach((item) => {
        item.dataset.uPreview = String((item.dataset.uRecord || item.dataset.uPin) === id);
      });
    }
    // Cards and pins come and go with live data: their listeners live apart from the root's, so a new set
    // is wired without disturbing the rest.
    let cardAbort;
    const cardListen = (target, name, handler) =>
      target?.addEventListener(name, guard("map-list", handler), { signal: cardAbort.signal });
    // The selected photo travels: from the pin or the card the person used to the details' photo, from that photo
    // to the viewer, and from a card to its page. View Transitions draw it where the browser has them and the
    // person has not asked for less motion; elsewhere the change is instant. A name is on one element at a time
    // and is always taken off again, so a failed transition leaves nothing behind.
    const NAME = "u-photo";
    const moves = () =>
      typeof document.startViewTransition === "function" &&
      globalThis.top === globalThis &&
      matchMedia("(min-width: 64em)").matches &&
      !matchMedia("(prefers-reduced-motion: reduce)").matches;
    const unname = () =>
      document.querySelectorAll("img, [data-u-pin], .u-map-marker").forEach((item) => {
        if (item.style.viewTransitionName === NAME) item.style.viewTransitionName = "";
      });
    function travel(origin, update, target) {
      const from = origin?.closest?.("[data-u-record]")?.querySelector(".u-card__media img") ?? origin;
      if (!from || !moves()) return update();
      try {
        from.style.viewTransitionName = NAME;
        const run = document.startViewTransition(() => {
          unname();
          update();
          const to = target();
          if (to?.getClientRects().length) to.style.viewTransitionName = NAME;
        });
        run.finished.then(unname, unname);
      } catch {
        unname();
        update();
      }
    }
    const detailPhoto = () => root.querySelector(".u-map__sheet .u-gallery__open img");
    let opening = false;
    // A details photo opens the viewer with the photo moving into it. The open waits until the old picture is
    // captured, then runs as the same click the viewer part would have seen.
    root.addEventListener(
      "click",
      guard("map-list", (event) => {
        const link = event.target.closest?.(".u-map__sheet a.u-gallery__open");
        if (!link || opening || event.defaultPrevented || event.button || !moves()) return;
        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        const dialog = document.getElementById(link.closest("[data-u-viewer]")?.dataset.uViewer ?? "");
        const image = link.querySelector("img");
        if (!dialog || !image) return;
        event.preventDefault();
        event.stopPropagation();
        opening = true;
        const again = new MouseEvent("click", {
          bubbles: true,
          cancelable: true,
          detail: event.detail,
          view: globalThis,
        });
        travel(
          image,
          () => {
            link.dispatchEvent(again);
            opening = false;
          },
          () => dialog.querySelector(".u-viewer__content > img"),
        );
      }),
      { capture: true, signal: abort.signal },
    );
    // Between pages: the card's photo is the page's first photo. Both pages name it for the browser.
    const pageOf = (card) => {
      const href = pickOf(card)?.href;
      return href && !href.includes("#") ? new URL(href).pathname : "";
    };
    const cardAt = (url) => {
      try {
        const path = new URL(url).pathname;
        return cards.find((card) => pageOf(card) === path);
      } catch {
        return undefined;
      }
    };
    listen(globalThis, "pageswap", (event) => {
      if (!event.viewTransition || !moves()) return;
      const image = cardAt(event.activation?.entry?.url)?.querySelector(".u-card__media img");
      if (image) image.style.viewTransitionName = NAME;
    });
    listen(globalThis, "pagereveal", (event) => {
      if (!event.viewTransition || !moves()) return;
      const image = cardAt(globalThis.navigation?.activation?.from?.url)?.querySelector(".u-card__media img");
      if (!image) return;
      image.style.viewTransitionName = NAME;
      event.viewTransition.finished.then(unname, unname);
    });
    function bindCards() {
      cardAbort?.abort();
      cardAbort = new AbortController();
      cards = [...root.querySelectorAll("[data-u-record]")];
      pins = [...root.querySelectorAll("[data-u-pin]")];
      root.querySelectorAll("[data-u-select], [data-u-pin]").forEach((control) =>
        cardListen(control, "click", (event) => {
          event.preventDefault();
          trigger = control;
          const id = control.dataset.uSelect || control.dataset.uPin;
          const keyboard = event.detail === 0;
          select(id);
          revealResult(cards.find((card) => card.dataset.uRecord === id));
          revealDetails(keyboard);
        }),
      );
      [...cards, ...pins].forEach((item) => {
        const id = item.dataset.uRecord || item.dataset.uPin;
        cardListen(item, "pointerenter", (event) => {
          if (event.pointerType !== "touch") preview(id);
        });
        cardListen(item, "pointerleave", () => preview(null));
        // A tap focuses what it touches; only keyboard and pointer focus previews the counterpart.
        cardListen(item, "focusin", () => preview(pointerType === "touch" ? null : id));
        cardListen(item, "focusout", () => preview(null));
      });
    }
    listen(root, "pointerdown", (event) => {
      pointerType = event.pointerType;
    });
    listen(root, "keydown", () => {
      pointerType = "";
    });
    bindCards();
    const api = {
      preview,
      // Live data replaced the cards: wire the new ones, drop a selection that went, and tell the map.
      setCards() {
        bindCards();
        update();
      },
      placeholder,
      showLegend,
      tools: toolsColumn,
      drawTool,
      // Limits the results to an area: test([latitude, longitude]) tells whether a place is in it; null lifts it.
      setArea(test) {
        areaTest = test;
        update();
      },
      visibleIds: () => cards.filter((card) => !card.hidden).map((card) => card.dataset.uRecord),
      selectedId: () => selected,
      revealDetails,
      select(id, origin) {
        if (origin) trigger = origin;
        const card = cards.find((item) => item.dataset.uRecord === id && !item.hidden);
        if (id !== null && !card) throw new Error("Select a visible record id");
        const apply = () => {
          select(id);
          revealResult(card);
          if (card && origin) revealDetails(false);
        };
        // Selection leaves the card's photo untouched; only opening the viewer moves a photo.
        apply();
      },
      setState: setMapState,
      refresh: update,
      destroy() {
        abort.abort();
        cardAbort?.abort();
        legend?.abort.abort();
        draw?.destroy();
        draw = null;
        selected = null;
        showSheet(false);
        mounts.delete(root);
      },
    };
    mounts.set(root, api);
    // A page that sets data-u-remember keeps the filters for the browser session: coming back from a record's
    // own page restores them. Storage can be blocked or full; the filters then simply start clear.
    const memory = root.dataset.uRemember ? `u-map-list-${root.dataset.uRemember}` : "";
    let remember = null;
    if (memory) {
      let saved = null;
      try {
        saved = JSON.parse(globalThis.sessionStorage.getItem(memory) || "null");
      } catch {
        /* storage is blocked: the filters start clear */
      }
      if (saved) {
        filters.forEach((control, at) => {
          const value = saved.filters?.[control.id || at];
          if ([...control.options].some((option) => option.value === value)) control.value = value;
        });
        if (search && typeof saved.search === "string") search.value = saved.search;
      }
      remember = () => {
        try {
          globalThis.sessionStorage.setItem(
            memory,
            JSON.stringify({
              filters: Object.fromEntries(filters.map((control, at) => [control.id || at, control.value])),
              search: search?.value ?? "",
            }),
          );
        } catch {
          /* storage is blocked or full: nothing to keep */
        }
      };
      rememberFilters = remember;
    }
    update();
    const openShared = () => {
      const shared =
        new URLSearchParams(globalThis.location?.hash.slice(1)).get("property") ||
        root.dataset.uInitialRecord;
      const card = cards.find((card) => card.dataset.uRecord === shared);
      if (!card) return;
      if (card.hidden) resetFilters();
      select(shared);
    };
    listen(globalThis, "hashchange", openShared);
    openShared();
    return api;
  }
  // The records a renderer draws, read from the cards in the page: id, title, label, location and, when the
  // card carries them, a numeric price, its currency and a status (all through the field configuration).
  function readRecords(root, options = {}) {
    const fields = fieldConfig(options.fields);
    return [...root.querySelectorAll("[data-u-record]")].map((card) => {
      const get = (key) => card.getAttribute(`data-${fields[key]}`);
      const number = (key) =>
        (get(key) ?? "").trim() !== "" && Number.isFinite(Number(get(key))) ? Number(get(key)) : null;
      const [lat, lng] = [number("lat"), number("lng")];
      return {
        id: card.dataset.uRecord,
        title: card.querySelector(".u-card__title, h2")?.textContent.trim() ?? "",
        label: card.querySelector(".u-card__price, strong")?.textContent.trim() ?? "",
        price: number("price") ?? undefined,
        currency: get("currency") || undefined,
        status: get("status") || undefined,
        statusLabel: get("statusLabel") || undefined,
        location:
          lat !== null && lng !== null && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? [lat, lng] : null,
      };
    });
  }
  const connections = new WeakMap();
  // The adapter interface. A renderer is an object with mount(root, options); what mount returns has these
  // methods, so MapLibre, Leaflet or any other renderer can sit behind the same list. options carries
  // records, provider, onState(state, error), onPreview(id), onSelect(id, keyboard, origin) and the
  // renderer's own library (maplibre or leaflet).
  const ADAPTER_METHODS = ["select", "preview", "filter", "setRecords", "reload", "resize", "destroy"];
  const adapterProblems = (instance) =>
    ADAPTER_METHODS.filter((name) => typeof instance?.[name] !== "function").map((name) => `${name}()`);
  // The renderers the kit ships, by the name a provider uses for them.
  const KNOWN_ADAPTERS = { maplibre: () => globalThis.UniformMapLibre, leaflet: () => globalThis.UniformMap };
  function connect(root, options = {}) {
    if (connections.has(root)) return connections.get(root);
    const controller = mount(root, options);
    const abort = new AbortController();
    const canvas = root.querySelector(".u-map__canvas");
    // An ordered list of providers: when one fails (its style, its tiles, its library) the next takes over, and
    // when all have failed the list stands alone. Without it, one provider and the earlier error state.
    const chain = options.providers?.length ? options.providers : null;
    let renderer = null;
    let index = 0;
    let epoch = 0;
    // Layers drawn over the map, with the legend that lists them. A renderer that cannot draw them says so in
    // the legend rather than hiding them.
    let overlays = normalizeOverlays(options.overlays);
    const applyOverlays = () => {
      const supported = !renderer || typeof renderer.setOverlays === "function";
      controller.showLegend(overlays, supported);
      renderer?.setOverlays?.(overlays);
    };
    // A map failure is reported once; the list, filters and details keep working.
    const failed = guard("map", (error) => {
      throw error;
    });
    const adapterFor = (provider) => {
      const key = provider?.renderer;
      if (key && typeof key === "object") return key;
      if (key) {
        const found = options.adapters?.[key] ?? KNOWN_ADAPTERS[key]?.();
        if (!found) throw new TypeError(`Unknown map renderer: ${key}`);
        return found;
      }
      return options.renderer || globalThis.UniformMapLibre;
    };
    function mountAdapter(provider) {
      const mine = epoch;
      // What the adapter is given as its provider: the entry without the name of the renderer it picks.
      const { renderer: _name, ...settings } = provider || {};
      const instance = adapterFor(provider).mount(canvas, {
        ...options,
        ...options.libraries,
        ...(chain ? { provider: Object.keys(settings).length ? settings : undefined } : {}),
        records: options.records ?? readRecords(root, options),
        onState: guard("map-list", (state, error) => {
          if (mine !== epoch) return;
          if (error) failed(error);
          if (state === "error" && chain) return advance();
          controller.setState(state);
        }),
        onPreview: controller.preview,
        onSelect(id, keyboard, origin) {
          controller.select(id, origin);
          if (keyboard) controller.revealDetails(true);
        },
      });
      const problems = adapterProblems(instance);
      if (problems.length) {
        instance?.destroy?.();
        throw new TypeError(`The map adapter is missing ${problems.join(", ")}`);
      }
      return instance;
    }
    // The current provider failed: after the adapter has finished with its own error, drop it and start the
    // next, or settle on the list.
    function advance() {
      const mine = epoch;
      queueMicrotask(() => {
        if (mine !== epoch || abort.signal.aborted) return;
        epoch++;
        const old = renderer;
        renderer = null;
        old?.destroy();
        if (index + 1 < chain.length) start(index + 1);
        else controller.setState("list-only");
      });
    }
    function start(at) {
      index = at;
      const mine = ++epoch;
      const provider = chain[at];
      const go = () => {
        if (mine !== epoch || abort.signal.aborted) return;
        try {
          renderer = mountAdapter(provider);
        } catch (error) {
          failed(error);
          renderer = null;
          return advance();
        }
        // The new renderer takes up what the person has done.
        applyOverlays();
        renderer.filter(controller.visibleIds());
        const chosen = controller.selectedId();
        if (chosen) renderer.select(chosen);
      };
      controller.setState("loading");
      let ready;
      try {
        ready = options.prepare?.(provider);
      } catch (error) {
        failed(error);
        return advance();
      }
      if (ready?.then)
        ready.then(go, (error) => {
          if (mine !== epoch) return;
          failed(error);
          advance();
        });
      else go();
    }
    function restart() {
      epoch++;
      const old = renderer;
      renderer = null;
      old?.destroy();
      start(0);
    }
    if (chain) start(0);
    else {
      try {
        renderer = mountAdapter();
      } catch (error) {
        // The list, filters and details keep working without a map; connect() can be called again to retry.
        failed(error);
        controller.setState("error");
        throw error;
      }
    }
    for (const [event, callback] of [
      ["uniform:map-select", (event) => renderer?.select(event.detail.id)],
      ["uniform:map-preview", (event) => renderer?.preview(event.detail.id)],
      ["uniform:map-filter", (event) => renderer?.filter(event.detail.ids)],
      ["uniform:map-retry", () => (chain ? restart() : renderer.reload())],
      [
        "uniform:map-overlay",
        (event) => renderer?.setOverlayVisible?.(event.detail.id, event.detail.visible),
      ],
    ])
      root.addEventListener(event, guard("map-list", callback), { signal: abort.signal });
    controller.refresh();
    if (!chain) applyOverlays();
    // The area tool (opt in): map-draw.js loads when its toggle is first used.
    if (options.draw)
      controller.drawTool(async (trigger) => {
        if (!globalThis.UniformMapDraw) await options.loadDraw?.();
        if (!globalThis.UniformMapDraw) throw new Error("Load map-draw.js to use the area tools");
        return globalThis.UniformMapDraw.attach({
          root,
          controller,
          trigger,
          geo: () => renderer?.geo?.() ?? null,
          fields: options.fields,
          strings: options.strings,
          locale: options.locale,
        });
      });
    const initial = root.querySelector('[data-u-select][aria-pressed="true"]');
    if (initial) renderer?.select(initial.dataset.uSelect);
    const connection = {
      reload: () => (chain ? restart() : renderer.reload()),
      get renderer() {
        return renderer;
      },
      // The cards changed: hand the renderer the records they now describe.
      setRecords(records = readRecords(root, options)) {
        renderer?.setRecords(records);
      },
      // Replaces the layers drawn over the map (GeoJSON, each with a label), and the legend.
      setOverlays(layers) {
        overlays = normalizeOverlays(layers);
        applyOverlays();
      },
      destroy() {
        abort.abort();
        epoch++;
        renderer?.destroy();
        renderer = null;
        controller.destroy();
        connections.delete(root);
      },
    };
    connections.set(root, connection);
    return connection;
  }

  // ---- <u-map-list>: the list and map wiring as a custom element over the static markup ------------------
  // The element is light DOM: the cards, filters and details are the page's own markup and work without
  // script. It wires them when connected and loads the map renderer only once it is near the viewport.
  // Paths into a record: "price.amount", or a function of the record.
  const pick = (item, spec) =>
    typeof spec === "function"
      ? spec(item)
      : String(spec)
          .split(".")
          .reduce((value, key) => value?.[key], item);
  // The record fields setData reads, each mapped by a path or a function (see the element's options.fields).
  const DATA_FIELDS = Object.freeze({
    id: "id",
    title: "title",
    kind: "kind",
    layout: "layout",
    label: "label",
    price: "price",
    currency: "currency",
    place: "place",
    area: "area",
    description: "description",
    review: "review",
    lat: "lat",
    lng: "lng",
    status: "status",
    statusLabel: "statusLabel",
    image: "image",
  });
  function dataFieldConfig(fields = {}) {
    const config = { ...DATA_FIELDS };
    for (const [key, spec] of Object.entries(fields)) {
      if (!(key in DATA_FIELDS)) throw new TypeError(`Unknown map-list data field: ${key}`);
      if (typeof spec !== "function" && !/^[\w$]+(\.[\w$]+)*$/.test(String(spec)))
        throw new TypeError(`Field ${key} must be a path such as "price.amount" or a function`);
      config[key] = spec;
    }
    return config;
  }
  // Items of any shape become uniform records. Everything is checked before anything in the page changes.
  function normalizeItems(items, fields) {
    if (!Array.isArray(items)) throw new TypeError("setData needs an array of items");
    const ids = new Set();
    return items.map((item) => {
      const text = (key) => {
        const value = pick(item, fields[key]);
        return value === undefined || value === null ? "" : String(value);
      };
      const id = text("id");
      if (!id || ids.has(id)) throw new TypeError("Item ids must be unique nonempty values");
      ids.add(id);
      const number = (key) => {
        const value = pick(item, fields[key]);
        return value === undefined || value === null || String(value).trim() === ""
          ? null
          : Number.isFinite(Number(value))
            ? Number(value)
            : null;
      };
      const [lat, lng] = [number("lat"), number("lng")];
      return {
        id,
        title: text("title"),
        kind: text("kind"),
        layout: text("layout"),
        label: text("label"),
        price: number("price"),
        currency: text("currency"),
        place: text("place"),
        area: text("area"),
        description: text("description"),
        review: text("review"),
        status: text("status"),
        statusLabel: text("statusLabel"),
        image: text("image"),
        lat: lat !== null && lng !== null && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? lat : null,
        lng: lat !== null && lng !== null && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? lng : null,
      };
    });
  }
  // A result card from one record, built as DOM nodes, in the markup the static pattern uses.
  function buildCard(item, attributes, t) {
    const make = (name, className, text) => {
      const node = document.createElement(name);
      if (className) node.className = className;
      if (text !== undefined) node.textContent = text;
      return node;
    };
    const card = make("article", "u-card u-card--horizontal");
    card.dataset.uRecord = item.id;
    const written = {
      kind: item.kind,
      area: item.area,
      description: item.description,
      review: item.review,
      lat: item.lat,
      lng: item.lng,
      price: item.price,
      currency: item.currency,
      status: item.status,
      statusLabel: item.statusLabel,
    };
    for (const [key, value] of Object.entries(written))
      if (value !== null && value !== "") card.setAttribute(`data-${attributes[key]}`, String(value));
    if (item.image) {
      const media = make("div", "u-card__media");
      const image = make("img");
      image.src = item.image;
      image.alt = "";
      image.loading = "lazy";
      media.append(image);
      card.append(media);
    }
    let shown = item.label;
    if (!shown && item.price !== null) {
      try {
        shown = new Intl.NumberFormat(t.locale, {
          style: "currency",
          currency: item.currency || "USD",
          maximumFractionDigits: 0,
        }).format(item.price);
      } catch {
        shown = String(item.price);
      }
    }
    // The whole card is the one link: it selects the record here, and names it in the address for anyone
    // without script.
    const link = make("a", "u-card__link", item.title);
    link.href = `#property=${encodeURIComponent(item.id)}`;
    link.dataset.uSelect = item.id;
    const title = make("h2", "u-card__title");
    title.append(link);
    const head = make("div", "u-card__head");
    head.append(make("p", "u-card__price", shown));
    if (item.status)
      head.append(
        make(
          "span",
          `u-tag u-card__status${/^(ok|warn|danger|info)$/.test(item.status) ? ` u-tag--${item.status}` : ""}`,
          item.statusLabel || item.status,
        ),
      );
    const body = make("div", "u-card__body");
    body.append(head);
    if (item.layout) body.append(make("p", "u-card__meta", item.layout));
    body.append(title);
    if (item.place) body.append(make("p", "u-card__meta", item.place));
    card.append(body);
    return card;
  }

  // The directory the kit's files sit in, taken from this script's own address; lazy files load from it.
  const SELF = globalThis.document?.currentScript?.src;
  const imported = new Map();
  // A script or module the page has not loaded yet. import() runs a classic script in its own scope, which
  // these files allow (they write only their Uniform* global), and needs no script element, so a strict CSP
  // and Trusted Types see nothing beyond a same-origin URL.
  function importOnce(url) {
    if (!imported.has(url))
      imported.set(
        url,
        import(url).catch((error) => {
          imported.delete(url);
          throw error;
        }),
      );
    return imported.get(url);
  }
  const RENDERERS = {
    maplibre: async (base) => {
      const [library] = await Promise.all([
        importOnce(new URL("vendor/maplibre/maplibre-gl.mjs", base).href),
        globalThis.UniformMapLibre ? null : importOnce(new URL("maplibre.js", base).href),
      ]);
      if (library) library.setWorkerUrl?.(new URL("vendor/maplibre/maplibre-gl-worker.mjs", base).href);
      return { adapter: globalThis.UniformMapLibre, libraries: library ? { maplibre: library } : {} };
    },
    leaflet: async (base) => {
      await Promise.all([
        globalThis.L ? null : importOnce(new URL("vendor/leaflet.js", base).href),
        globalThis.UniformMap ? null : importOnce(new URL("map.js", base).href),
      ]);
      return { adapter: globalThis.UniformMap, libraries: { leaflet: globalThis.L } };
    },
  };
  if (globalThis.customElements && globalThis.HTMLElement && !customElements.get("u-map-list")) {
    customElements.define(
      "u-map-list",
      class MapListElement extends HTMLElement {
        #generation = 0;
        #root = null;
        #controller = null;
        #connection = null;
        #observer = null;
        #pending = null;
        #stop = null;
        #options = {};
        // Options for the next load: fields (setData paths or functions), attributeFields (the data
        // attributes of the page's own cards), renderer, provider, clustering, strings, locale.
        get options() {
          return this.#options;
        }
        set options(value) {
          this.#options = { ...value };
        }
        get connection() {
          return this.#connection;
        }
        connectedCallback() {
          const generation = ++this.#generation;
          const start = () => {
            if (this.isConnected && generation === this.#generation) guard("map-list", () => this.#start())();
          };
          // Children are parsed after the start tag: wait for them when the script ran before the body.
          if (document.readyState === "loading")
            document.addEventListener("DOMContentLoaded", start, { once: true });
          else start();
        }
        disconnectedCallback() {
          this.#generation++;
          this.#stop?.();
          this.#stop = null;
          this.#observer?.disconnect();
          this.#observer = null;
          // Clear the connection before the controller: destroying the map stops its events first.
          const [connection, controller] = [this.#connection, this.#controller];
          this.#connection = this.#controller = this.#root = null;
          connection?.destroy();
          controller?.destroy();
        }
        #start() {
          if (this.#controller) return;
          const root = this.querySelector("[data-u-map-list]") || this;
          this.#root = root;
          const abort = new AbortController();
          this.#stop = () => abort.abort();
          this.#controller = mount(root, {
            ...this.#options,
            fields: this.#options.attributeFields,
          });
          // A renderer that never loaded offers the same retry as one that failed.
          root.addEventListener("uniform:map-retry", () => !this.#connection && this.load(), {
            signal: abort.signal,
          });
          if (this.#pending) this.setData(this.#pending.items);
          this.#pending = null;
          this.#controller.placeholder(readRecords(root, { fields: this.#options.attributeFields }));
          if (!("IntersectionObserver" in globalThis)) return void this.load();
          this.#observer = new IntersectionObserver(
            (entries) => {
              if (!entries.some((entry) => entry.isIntersecting)) return;
              this.#observer.disconnect();
              this.load();
            },
            { rootMargin: this.getAttribute("data-u-margin") || "200px" },
          );
          this.#observer.observe(this);
        }
        // Loads the renderer now, without waiting for the element to near the viewport.
        load() {
          if (!this.#controller) return Promise.resolve(null);
          if (this.#connection) return Promise.resolve(this.#connection);
          const [root, controller, options] = [this.#root, this.#controller, this.#options];
          const generation = this.#generation;
          const failed = guard("map", (error) => {
            throw error;
          });
          this.#observer?.disconnect();
          try {
            const key = this.getAttribute("data-u-renderer") || "maplibre";
            const base = this.getAttribute("data-u-base") || new URL(".", SELF || document.baseURI).href;
            const libraries = {};
            const adapters = {};
            // One provider by default; options.providers is the ordered fallback chain, each entry naming
            // its renderer ("maplibre", "leaflet" or an adapter object).
            const providers = (
              options.providers?.length
                ? options.providers
                : [{ ...options.provider, renderer: options.renderer || key }]
            ).map((provider) => ({ renderer: key, ...provider }));
            this.#connection = connect(root, {
              ...options,
              providers,
              libraries,
              adapters,
              fields: options.attributeFields,
              draw: options.draw ?? this.hasAttribute("data-u-draw"),
              loadDraw: () => importOnce(new URL("map-draw.js", base).href),
              // A renderer's files load when its turn in the chain comes, not before.
              prepare: async (provider) => {
                const name = provider.renderer;
                if (typeof name === "object") return;
                if (!RENDERERS[name]) throw new TypeError(`Unknown map renderer: ${name}`);
                const loaded = await RENDERERS[name](base);
                if (generation !== this.#generation) return;
                Object.assign(libraries, loaded.libraries);
                adapters[name] = loaded.adapter;
              },
            });
          } catch (error) {
            failed(error);
            controller.setState("error");
          }
          return Promise.resolve(this.#connection);
        }
        // Replaces the results with items of any shape, mapped through options.fields. Bad data throws
        // before the page changes. The map follows the list.
        setData(items) {
          if (!this.#controller) {
            // Before the element has wired its markup (still parsing): applied at once when it does.
            this.#pending = { items };
            return;
          }
          const root = this.#root;
          const pane = root.querySelector(".u-map__results");
          if (!pane) throw new TypeError("u-map-list needs an element with the class u-map__results");
          const attributes = fieldConfig(this.#options.attributeFields);
          const normalized = normalizeItems(items, dataFieldConfig(this.#options.fields));
          const t = translate(root, this.#options);
          // Only the cards are replaced: the empty-state notice beside them stays.
          pane.querySelectorAll("[data-u-record]").forEach((card) => card.remove());
          pane.prepend(...normalized.map((item) => buildCard(item, attributes, t)));
          // The kind filter offers the kinds the data has.
          const filter = root.querySelector('[data-u-map-filter=""]');
          if (filter) {
            const kept = filter.value;
            const first =
              filter.options[0] || Object.assign(document.createElement("option"), { value: "all" });
            first.textContent ||= "All";
            const kinds = [...new Set(normalized.map((item) => item.kind).filter(Boolean))];
            filter.replaceChildren(
              first,
              ...kinds.map((kind) => Object.assign(document.createElement("option"), { textContent: kind })),
            );
            filter.value = kinds.includes(kept) ? kept : first.value;
          }
          this.#connection?.setRecords();
          this.#controller.setCards();
          this.#controller.placeholder(readRecords(root, { fields: this.#options.attributeFields }));
        }
        // Replaces the layers drawn over the map: [{ id, label, data: GeoJSON, visible? }]. The legend lists
        // them with a swatch in a chart color and a toggle each.
        setOverlays(layers) {
          const normalized = normalizeOverlays(layers);
          this.#options = { ...this.#options, overlays: layers };
          if (this.#connection) this.#connection.setOverlays(layers);
          else this.#controller?.showLegend(normalized);
        }
        select(id) {
          this.#controller?.select(id);
        }
      },
    );
  }
  globalThis.UniformMapList = {
    mount,
    connect,
    fields: FIELDS,
    dataFields: DATA_FIELDS,
    adapterMethods: ADAPTER_METHODS,
    readRecords,
    grammar,
    translate,
  };
})();
