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
  function mount(
    root,
    {
      maplibre: M,
      records: given,
      provider = openFreeMap,
      clustering = true,
      grammar,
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
    // Markers (price or range, status, grouping, member choices) are the shared grammar's, drawn through the
    // host below, so this adapter holds only what MapLibre does.
    const kit = grammar ?? globalThis.UniformMapList?.grammar;
    if (!kit) throw new TypeError("Load map-list.js before maplibre.js: it supplies the marker grammar");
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
      currentStyle;
    // GeoJSON layers over the map, drawn in the chart colors of their legend swatches (read at draw time,
    // so a theme change redraws them) and kept in the style that was loaded when they were added.
    let overlays = [];
    let styleReady = false;
    const moves = new Set();
    const overlayLayers = new Map();
    function drawOverlays() {
      if (!map || !styleReady) return;
      for (const [id, ids] of overlayLayers) {
        ids.forEach((layer) => map.getLayer(layer) && map.removeLayer(layer));
        if (map.getSource(`u-overlay-${id}`)) map.removeSource(`u-overlay-${id}`);
      }
      overlayLayers.clear();
      // Under the map's labels, over its fills.
      const before = map.getStyle()?.layers?.find((layer) => layer.type === "symbol")?.id;
      for (const overlay of overlays) {
        const source = `u-overlay-${overlay.id}`;
        const color = kit.seriesColor(root, overlay.series);
        const dash = kit.dashOf(overlay.series);
        const layout = { visibility: overlay.visible ? "visible" : "none" };
        map.addSource(source, { type: "geojson", data: overlay.data });
        const ids = [];
        const add = (kind, spec) => {
          ids.push(`${source}-${kind}`);
          map.addLayer({ id: `${source}-${kind}`, source, layout, ...spec }, before);
        };
        add("fill", {
          type: "fill",
          filter: ["==", ["geometry-type"], "Polygon"],
          paint: { "fill-color": color, "fill-opacity": 0.25 },
        });
        add("line", {
          type: "line",
          filter: ["in", ["geometry-type"], ["literal", ["Polygon", "LineString"]]],
          paint: { "line-color": color, "line-width": 2, ...(dash ? { "line-dasharray": dash } : {}) },
        });
        add("point", {
          type: "circle",
          filter: ["==", ["geometry-type"], "Point"],
          paint: { "circle-color": color, "circle-radius": 6, "circle-opacity": 0.85 },
        });
        overlayLayers.set(overlay.id, ids);
      }
    }
    const themeRoot = root.closest("[data-u-theme]") || document.documentElement;
    // The page's theme when it names one, else the device's: a page that follows the device sets no attribute.
    const deviceLight = globalThis.matchMedia?.("(prefers-color-scheme: light)");
    const light = () =>
      themeRoot.dataset.uTheme ? themeRoot.dataset.uTheme === "light" : Boolean(deviceLight?.matches);
    const style = () => provider.style || (light() ? provider.lightStyle : provider.darkStyle);
    const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
    const extent = (locations) => {
      const bounds = new M.LngLatBounds();
      for (const location of locations) bounds.extend([location[1], location[0]]);
      return bounds;
    };
    // MapLibre positions are [longitude, latitude]; the kit's are [latitude, longitude].
    const layer = kit.markerLayer({
      root,
      records,
      clustering,
      strings,
      locale,
      onPreview,
      onSelect,
      host: {
        ready: () => Boolean(map),
        project: (location) => map.project([location[1], location[0]]),
        unproject: ({ x, y }) => {
          const point = map.unproject([x, y]);
          return Array.isArray(point) ? [point[1], point[0]] : [point.lat, point.lng];
        },
        add(element) {
          const marker = new M.Marker({ element, anchor: "center" });
          return {
            move: (location) => marker.setLngLat([location[1], location[0]]).addTo(map),
            remove: () => marker.remove(),
          };
        },
        atMaxZoom: () => map.getZoom() >= map.getMaxZoom() - 0.1,
        expand(locations, factor, instant) {
          // Fit the whole group to the actual canvas, including the marker's half-width/height and a
          // little edge clearance. A fixed zoom around the center can throw the outer members offscreen.
          const inline = kit.width / 2 + 16;
          const block = kit.height / 2 + 16;
          map.fitBounds(extent(locations), {
            padding: { top: block, bottom: block, left: inline, right: inline },
            maxZoom: map.getMaxZoom(),
            bearing: map.getBearing(),
            pitch: map.getPitch(),
            duration: instant ? 0 : 300,
          });
        },
      },
    });
    function reload() {
      if (disposed) return;
      const epoch = ++generation;
      const camera = map
        ? { center: map.getCenter(), zoom: map.getZoom(), bearing: map.getBearing(), pitch: map.getPitch() }
        : null;
      clearTimeout(timer);
      listeners?.abort();
      map?.remove();
      map = null;
      styleReady = false;
      overlayLayers.clear();
      layer.clear(false);
      listeners = new AbortController();
      onState("loading");
      currentStyle = style();
      let failed = false;
      let ready = false;
      const fail = (error) => {
        if (!disposed && epoch === generation && !failed) {
          failed = true;
          clearTimeout(timer);
          onState("error", error);
        }
      };
      // One failure rule for every renderer (map-list.js): a few lost tiles are counted, a lot of them, before
      // or after the map was ready, fail the provider.
      let lastError;
      const health = kit.tileHealth(() => fail(lastError ?? new Error("Map tiles failed to load")));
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
                  const located = layer.located();
                  if (located.length) {
                    instance.fitBounds(extent(located.map((record) => record.location)), {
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
            map.fitBounds(extent(located.map((record) => record.location)), {
              padding: 50,
              maxZoom: 14,
              duration: 0,
            });
          }
        }
        layer.sync();
        const sync = () => {
          if (!disposed && epoch === generation) layer.sync();
        };
        on("load", () => {
          styleReady = true;
          drawOverlays();
        });
        on("moveend", sync);
        on("move", () => moves.forEach((callback) => callback()));
        on("resize", sync);
        on("sourcedata", (event) => event?.tile?.state === "loaded" && health.loaded());
        on("error", (event) => {
          lastError = event.error;
          // A tile error, or a request that got a bad answer (a status: a source, a sprite, a glyph), is one lost
          // request for the shared rule; a sprite or glyph before the map is ready is fatal. Anything that is not
          // a request failure (the renderer, its worker, the style) is fatal, ready or not.
          const answered = typeof event.error?.status === "number";
          if (event.tile || (answered && (ready || event.sourceId !== undefined))) health.failed();
          else fail(event.error);
        });
        on("idle", () => {
          if (!ready) health.settled();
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
    const deviceChange = guard("map", () => {
      if (style() !== currentStyle) reload();
    });
    deviceLight?.addEventListener?.("change", deviceChange);
    const api = {
      reload,
      select(id) {
        layer.select(id);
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
      preview: layer.preview,
      // GeoJSON layers: [{ id, label, data, series, visible }], drawn under the labels and kept across reloads.
      setOverlays(next) {
        overlays = next;
        drawOverlays();
      },
      setOverlayVisible(id, visible) {
        const known = overlays.find((overlay) => overlay.id === id);
        if (known) known.visible = visible;
        for (const name of overlayLayers.get(id) ?? [])
          map?.setLayoutProperty(name, "visibility", visible ? "visible" : "none");
      },
      // The cards changed: draw the new records. The camera stays where the person left it.
      setRecords(next) {
        check(next);
        records = next;
        layer.setRecords(next);
      },
      filter: layer.filter,
      // What the area tools (map-draw.js) need: the view, and positions in pixels and as [latitude, longitude].
      geo: () => ({
        bounds() {
          const b = map.getBounds();
          return { west: b.getWest(), south: b.getSouth(), east: b.getEast(), north: b.getNorth() };
        },
        project: ([lat, lng]) => map.project([lng, lat]),
        unproject({ x, y }) {
          const p = map.unproject([x, y]);
          return [p.lat, p.lng];
        },
        onMove(callback) {
          moves.add(callback);
          return () => moves.delete(callback);
        },
      }),
      resize() {
        map?.resize();
      },
      destroy() {
        if (disposed) return;
        layer.clear(false);
        disposed = true;
        generation++;
        clearTimeout(timer);
        listeners?.abort();
        resize.disconnect();
        theme.disconnect();
        deviceLight?.removeEventListener?.("change", deviceChange);
        map?.remove();
        mounts.delete(root);
      },
    };
    mounts.set(root, api);
    reload();
    return api;
  }
  globalThis.UniformMapLibre = { id: "maplibre", mount, creditsFromHtml, providers: { openFreeMap } };
})();
