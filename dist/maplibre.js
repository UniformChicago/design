// Default street-map adapter. Provider styles are configuration, not UI dependencies.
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
  // Every user-visible string this file writes (see interactions/strings.js). Override a key for one mount
  // with mount(root, { strings }) or for a language with UniformStrings.add(locale, { key: text }).
  const EN = {
    "map.select": "Select {title}, {label}",
    "map.cluster": { one: "{count} property. Expand group", other: "{count} properties. Expand group" },
    "map.membersLabel": { one: "{count} property in this group", other: "{count} properties in this group" },
    "map.membersHeading": { one: "{count} property here", other: "{count} properties here" },
    "map.membersHint": "Choose a property to see its details.",
    "map.member": "{title} · {label}",
    "map.membersClose": "Close properties",
    "map.fit": "Fit all results",
    "map.zoomIn": "Zoom in",
    "map.zoomOut": "Zoom out",
  };
  globalThis.UniformStrings?.define(EN);
  // The catalog when strings.js is loaded; otherwise the built-in English with the same placeholders and plurals.
  const translate = (element, options = {}) => {
    if (globalThis.UniformStrings)
      return globalThis.UniformStrings.translator(element, { ...options, defaults: EN });
    let lang = options.locale || element?.closest?.("[lang]")?.lang || "en";
    try {
      lang = Intl.getCanonicalLocales(lang)[0];
    } catch {
      lang = "en";
    }
    const t = (key, values = {}) => {
      let text = options.strings?.[key] ?? EN[key];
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
  const openFreeMap = Object.freeze({
    lightStyle: "https://tiles.openfreemap.org/styles/positron",
    darkStyle: "https://tiles.openfreemap.org/styles/dark",
    attribution: [
      { text: "OpenFreeMap", href: "https://openfreemap.org" },
      { text: "\u00a9 OpenMapTiles", href: "https://openmaptiles.org" },
      { text: "\u00a9 OpenStreetMap contributors", href: "https://www.openstreetmap.org/copyright" },
    ],
  });
  const SVG = "http://www.w3.org/2000/svg";
  // DOM nodes only; no markup strings.
  const icon = (d) => () => {
    const svg = document.createElementNS(SVG, "svg");
    const path = document.createElementNS(SVG, "path");
    path.setAttribute("d", d);
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    svg.append(path);
    return svg;
  };
  const fitIcon = icon("M4 14v6h6M20 14v6h-6M4 10V4h6M20 10V4h-6");
  const NAMED = { amp: "&", lt: "<", gt: ">", quot: '"', copy: "\u00a9" };
  const decode = (text) =>
    text.replace(/&(?:#(\d+)|#x([\da-f]+)|(\w+));/gi, (match, dec, hex, name) => {
      const code = dec ? Number(dec) : hex ? parseInt(hex, 16) : null;
      if (code === null) return NAMED[name.toLowerCase()] ?? match;
      return code > 0 && code < 0x110000 ? String.fromCodePoint(code) : match;
    });
  // Style credits are HTML strings, read here without a parser: text, http(s) links, nothing else.
  function creditsFromHtml(html) {
    const credits = [];
    let link = null;
    let skipping = false;
    let plain = "";
    const tidy = (text) => text.replace(/\s+/g, " ").trim();
    const flush = () => {
      if (tidy(plain)) credits.push({ text: tidy(plain) });
      plain = "";
    };
    const pieces = String(html).match(/<[^<>]*>|<[^>]*$|[^<]+/g) || [];
    for (const piece of pieces) {
      if (piece[0] !== "<") {
        if (skipping) continue;
        if (link) link.text += decode(piece);
        else plain += decode(piece);
      } else if (!piece.endsWith(">")) break;
      else if (/^<(script|style)[\s>]/i.test(piece)) skipping = true;
      else if (/^<\/(script|style)\s*>/i.test(piece)) skipping = false;
      else if (/^<a[\s>]/i.test(piece) && !link) {
        flush();
        const href = /\shref\s*=\s*(?:"([^"]*)"|'([^']*)')/i.exec(piece);
        const url = href && decode(href[1] ?? href[2]).trim();
        link = { text: "", href: /^https?:\/\//i.test(url) ? url : undefined };
      } else if (/^<\/a\s*>/i.test(piece) && link) {
        const text = tidy(link.text);
        if (text) credits.push(link.href ? { text, href: link.href } : { text });
        link = null;
      }
    }
    if (link) plain = link.text;
    flush();
    return credits;
  }
  // The credits a loaded style's sources declare, without duplicates.
  function styleCredits(map) {
    const seen = new Set();
    const credits = [];
    for (const [id, source] of Object.entries(map.getStyle()?.sources ?? {})) {
      const html = map.getSource(id)?.attribution ?? source.attribution;
      if (typeof html !== "string") continue;
      for (const credit of creditsFromHtml(html)) {
        const key = `${credit.text}\n${credit.href ?? ""}`;
        if (!seen.has(key)) credits.push(credit);
        seen.add(key);
      }
    }
    return credits;
  }
  // The kit's own attribution control. Explicit credits win; otherwise it follows the style's sources.
  function attributionControl(explicit) {
    const element = document.createElement("div");
    const inner = document.createElement("div");
    element.className = "maplibregl-ctrl maplibregl-ctrl-attrib u-geo-map__attribution";
    inner.className = "maplibregl-ctrl-attrib-inner";
    element.append(inner);
    let shown = "";
    const show = (credits) => {
      const key = JSON.stringify(credits);
      if (key === shown) return;
      shown = key;
      const nodes = [];
      credits.forEach(({ text, href }, index) => {
        if (index) nodes.push(" | ");
        if (!/^https?:\/\//i.test(href)) return nodes.push(text);
        const rel = "noopener noreferrer";
        nodes.push(
          Object.assign(document.createElement("a"), { href, target: "_blank", rel, textContent: text }),
        );
      });
      inner.replaceChildren(...nodes);
      element.hidden = !credits.length;
    };
    return {
      onAdd(map) {
        if (explicit) show(explicit);
        else {
          const update = guard("map", () => show(styleCredits(map)));
          map.on("styledata", update);
          map.on("sourcedata", update);
          update();
          // Never drop a provider's credit silently: say how to supply it.
          map.on(
            "load",
            guard("map", () => {
              if (!styleCredits(map).length)
                globalThis.console?.warn(
                  "Uniform map: the style declares no attribution. Pass provider.attribution with the credits its terms require.",
                );
            }),
          );
        }
        return element;
      },
      onRemove: () => element.remove(),
    };
  }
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
  function mount(
    root,
    {
      maplibre: M,
      records: given,
      provider = openFreeMap,
      clustering = true,
      strings,
      locale,
      onState = () => {},
      onPreview = () => {},
      onSelect = () => {},
    },
  ) {
    if (mounts.has(root)) return mounts.get(root);
    if (!M?.Map || !Array.isArray(given)) throw new TypeError("Supply MapLibre and records");
    let records = given;
    const t = translate(root, { strings, locale });
    // A record with a numeric price shows a compact marker that never overstates ($999,999 reads $999K)
    // and keeps the full value in its accessible label; otherwise its label is used as given.
    const shown = (record) => {
      const price = Number.isFinite(record.price)
        ? globalThis.UniformFormat?.markerPrice(record.price, { currency: record.currency, locale: t.locale })
        : null;
      return { text: price?.text ?? record.label, label: price?.label ?? record.label };
    };
    if (!provider.style && (!provider.lightStyle || !provider.darkStyle))
      throw new TypeError("Provider needs style or both lightStyle and darkStyle");
    // Throws before anything is drawn when a record id is missing or repeated or a location is not a pair.
    const check = (list) => {
      const ids = new Set();
      for (const record of list) {
        if (typeof record.id !== "string" || !record.id || ids.has(record.id))
          throw new TypeError("Record ids must be unique nonempty strings");
        ids.add(record.id);
        if (
          record.location &&
          (!Array.isArray(record.location) ||
            record.location.length !== 2 ||
            !record.location.every(Number.isFinite) ||
            Math.abs(record.location[0]) > 90 ||
            Math.abs(record.location[1]) > 180)
        )
          throw new TypeError("Locations must be [latitude, longitude] or null");
      }
    };
    check(records);
    let map,
      timer,
      listeners,
      disposed = false,
      generation = 0,
      selected = null,
      currentStyle;
    let visible = new Set(records.map((record) => record.id));
    const markers = new Map();
    const themeRoot = root.closest("[data-u-theme]") || document.documentElement;
    const style = () =>
      provider.style || (themeRoot.dataset.uTheme === "light" ? provider.lightStyle : provider.darkStyle);
    const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
    const extent = (list) => {
      const bounds = new M.LngLatBounds();
      for (const record of list) bounds.extend([record.location[1], record.location[0]]);
      return bounds;
    };
    let memberDialog;
    function closeMembers(restoreFocus = true) {
      if (memberDialog) {
        memberDialog.restoreFocus = restoreFocus;
        memberDialog.close();
        memberDialog.remove();
        memberDialog = null;
      }
    }
    function showMembers(members, origin) {
      closeMembers();
      const memberListeners = new AbortController();
      const dialog = document.createElement("dialog");
      memberDialog = dialog;
      dialog.className = "u-dialog u-map-members";
      dialog.setAttribute("aria-label", t("map.membersLabel", { count: members.length }));
      const heading = document.createElement("h2");
      heading.className = "u-section-heading";
      heading.textContent = t("map.membersHeading", { count: members.length });
      const hint = document.createElement("p");
      hint.className = "u-hint";
      hint.textContent = t("map.membersHint");
      const list = document.createElement("div");
      list.className = "u-map-members__list";
      for (const record of members) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "u-button u-button--quiet";
        button.textContent = t("map.member", { title: record.title, label: shown(record).label });
        button.setAttribute("aria-pressed", String(record.id === selected));
        button.addEventListener(
          "click",
          guard("map", (event) => {
            closeMembers(false);
            onSelect(record.id, event.detail === 0, origin);
          }),
          { signal: memberListeners.signal },
        );
        list.append(button);
      }
      const close = document.createElement("button");
      close.type = "button";
      close.className = "u-button u-button--quiet";
      close.textContent = t("map.membersClose");
      close.addEventListener("click", guard("map", closeMembers), { signal: memberListeners.signal });
      dialog.addEventListener(
        "close",
        guard("map", () => {
          memberListeners.abort();
          dialog.remove();
          if (memberDialog === dialog) memberDialog = null;
          if (dialog.restoreFocus === false) return;
          if (origin.isConnected) origin.focus({ preventScroll: true });
          else root.focus({ preventScroll: true });
        }),
        { once: true },
      );
      dialog.append(heading, hint, list, close);
      root.parentElement.append(dialog);
      dialog.showModal();
    }
    function setSelection() {
      for (const { button, members } of markers.values())
        button.setAttribute("aria-pressed", String(members.some((record) => record.id === selected)));
    }
    function syncMarkers() {
      if (!map) return;
      const points = records
        .filter((record) => visible.has(record.id) && record.location)
        .map((record) => ({ record, ...map.project([record.location[1], record.location[0]]) }));
      const groups = clustering ? clusterPoints(points) : points.map((point) => [point]);
      const keep = new Set();
      for (const group of groups) {
        const members = group.map((point) => point.record);
        const key = JSON.stringify(members.map((record) => record.id).sort());
        keep.add(key);
        if (!markers.has(key)) {
          const markerListeners = new AbortController();
          const button = document.createElement("button");
          button.type = "button";
          const clustered = members.length > 1;
          button.className = clustered ? "u-map-marker u-map-marker--cluster" : "u-map-marker";
          button.textContent = clustered
            ? new Intl.NumberFormat(t.locale).format(members.length)
            : shown(members[0]).text;
          button.setAttribute(
            "aria-label",
            clustered
              ? t("map.cluster", { count: members.length })
              : t("map.select", { title: members[0].title, label: shown(members[0]).label }),
          );
          button.addEventListener(
            "click",
            guard("map", (event) => {
              event.stopPropagation();
              if (!clustered) {
                onSelect(members[0].id, event.detail === 0, button);
                return;
              }
              const sameLocation = members.every(
                (record) =>
                  record.location[0] === members[0].location[0] &&
                  record.location[1] === members[0].location[1],
              );
              if (sameLocation || map.getZoom() >= map.getMaxZoom() - 0.1) {
                showMembers(members, button);
                return;
              }
              // Zoom just far enough that no two members overlap; distances double per zoom level.
              const projected = members.map((record) =>
                map.project([record.location[1], record.location[0]]),
              );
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
              map.easeTo({
                center: extent(members).getCenter(),
                zoom: Math.min(map.getMaxZoom(), map.getZoom() + Math.log2(factor) + 0.1),
                duration: reduced() ? 0 : 300,
              });
              if (event.detail === 0) root.focus({ preventScroll: true });
            }),
            { signal: markerListeners.signal },
          );
          for (const name of ["pointerenter", "focus"])
            button.addEventListener(
              name,
              guard("map", () => onPreview(clustered ? null : members[0].id)),
              { signal: markerListeners.signal },
            );
          for (const name of ["pointerleave", "blur"])
            button.addEventListener(
              name,
              guard("map", () => onPreview(null)),
              { signal: markerListeners.signal },
            );
          const marker = new M.Marker({ element: button, anchor: "center" });
          markers.set(key, { marker, button, members, markerListeners });
        }
        const position =
          group.length === 1
            ? [members[0].location[1], members[0].location[0]]
            : map.unproject([
                group.reduce((sum, point) => sum + point.x, 0) / group.length,
                group.reduce((sum, point) => sum + point.y, 0) / group.length,
              ]);
        markers.get(key).marker.setLngLat(position).addTo(map);
      }
      for (const [key, entry] of markers)
        if (!keep.has(key)) {
          if (document.activeElement === entry.button) root.focus({ preventScroll: true });
          entry.markerListeners.abort();
          entry.marker.remove();
          markers.delete(key);
        }
      setSelection();
    }
    function reload() {
      if (disposed) return;
      const epoch = ++generation;
      const camera = map
        ? { center: map.getCenter(), zoom: map.getZoom(), bearing: map.getBearing(), pitch: map.getPitch() }
        : null;
      closeMembers();
      clearTimeout(timer);
      listeners?.abort();
      map?.remove();
      map = null;
      for (const entry of markers.values()) entry.markerListeners.abort();
      markers.clear();
      listeners = new AbortController();
      onState("loading");
      currentStyle = style();
      let failed = false;
      let ready = false;
      const fail = (error) => {
        if (!disposed && epoch === generation) {
          failed = true;
          clearTimeout(timer);
          onState("error", error);
        }
      };
      try {
        map = new M.Map({
          container: root,
          style: currentStyle,
          center: [0, 0],
          zoom: 2,
          ...camera,
          attributionControl: false,
          scrollZoom: false,
          fadeDuration: reduced() ? 0 : 200,
          transformRequest: provider.transformRequest,
        });
        // Every map event runs guarded: one failing callback is reported and the others keep running.
        const on = (name, callback) => map.on(name, guard("map", callback));
        // Styles may reference sprite patterns they lack; an empty image silences the warning.
        on("styleimagemissing", (event) => {
          map.addImage(event.id, { width: 1, height: 1, data: new Uint8Array(4) });
        });
        map.addControl(attributionControl(provider.attribution), "bottom-right");
        const controls = {
          onAdd(instance) {
            const group = document.createElement("div");
            group.className = "u-geo-map__zoom maplibregl-ctrl";
            for (const [label, text, action] of [
              [
                t("map.fit"),
                fitIcon,
                () => {
                  const located = records.filter((record) => visible.has(record.id) && record.location);
                  if (located.length) {
                    instance.fitBounds(extent(located), {
                      padding: 50,
                      maxZoom: 14,
                      duration: reduced() ? 0 : 300,
                    });
                  }
                },
              ],
              [
                t("map.zoomIn"),
                icon("M12 5v14M5 12h14"),
                () => instance.zoomIn({ duration: reduced() ? 0 : 200 }),
              ],
              [t("map.zoomOut"), icon("M5 12h14"), () => instance.zoomOut({ duration: reduced() ? 0 : 200 })],
            ]) {
              const button = document.createElement("button");
              button.type = "button";
              button.className = "u-icon-button";
              button.append(text());
              button.setAttribute("aria-label", label);
              button.addEventListener("click", guard("map", action), { signal: listeners.signal });
              group.append(button);
            }
            this.element = group;
            return group;
          },
          onRemove() {
            this.element?.remove();
          },
        };
        map.addControl(controls, "top-right");
        if (!camera) {
          const located = records.filter((record) => record.location);
          if (located.length) {
            map.fitBounds(extent(located), { padding: 50, maxZoom: 14, duration: 0 });
          }
        }
        syncMarkers();
        const sync = () => {
          if (!disposed && epoch === generation) syncMarkers();
        };
        on("moveend", sync);
        on("resize", sync);
        on("error", (event) => fail(event.error));
        on("idle", () => {
          if (!disposed && epoch === generation && !failed && !ready) {
            ready = true;
            clearTimeout(timer);
            onState("ready");
          }
        });
        timer = setTimeout(() => fail(new Error("Map provider timed out")), 20000);
      } catch (error) {
        fail(error);
      }
    }
    const resize = new ResizeObserver(
      guard("map", () => {
        if (root.clientWidth && root.clientHeight) map?.resize();
      }),
    );
    resize.observe(root);
    const theme = new MutationObserver(
      guard("map", () => {
        if (style() !== currentStyle) reload();
      }),
    );
    theme.observe(themeRoot, { attributes: true, attributeFilter: ["data-u-theme"] });
    const api = {
      reload,
      select(id) {
        selected = id;
        setSelection();
        if (id && map) {
          const record = records.find((r) => r.id === id);
          if (record && record.location) {
            map.flyTo({
              center: [record.location[1], record.location[0]],
              zoom: Math.max(map.getZoom(), 14),
              ...(reduced() ? { duration: 0 } : {}),
            });
          }
        }
      },
      preview(id) {
        for (const { button, members } of markers.values())
          button.dataset.uPreview = String(members.some((record) => record.id === id));
      },
      // The cards changed: draw the new records. The camera stays where the person left it.
      setRecords(next) {
        check(next);
        closeMembers();
        records = next;
        visible = new Set(next.map((record) => record.id));
        if (!visible.has(selected)) selected = null;
        for (const entry of markers.values()) {
          entry.markerListeners.abort();
          entry.marker.remove();
        }
        markers.clear();
        if (map) syncMarkers();
      },
      filter(visibleIds) {
        closeMembers();
        visible = new Set(visibleIds);
        if (!visible.has(selected)) selected = null;
        if (map) syncMarkers();
      },
      resize() {
        map?.resize();
      },
      destroy() {
        if (disposed) return;
        closeMembers();
        disposed = true;
        generation++;
        clearTimeout(timer);
        listeners?.abort();
        resize.disconnect();
        theme.disconnect();
        for (const entry of markers.values()) entry.markerListeners.abort();
        map?.remove();
        mounts.delete(root);
      },
    };
    mounts.set(root, api);
    reload();
    return api;
  }
  globalThis.UniformMapLibre = { mount, clusterPoints, creditsFromHtml, providers: { openFreeMap } };
})();
