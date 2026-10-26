// Optional Leaflet adapter. No provider or network request is enabled implicitly.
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
  // The one user-visible string this adapter writes (see interactions/strings.js).
  const EN = { "map.select": "Select {title}, {label}" };
  globalThis.UniformStrings?.define(EN);
  const translate = (element, options = {}) => {
    if (globalThis.UniformStrings)
      return globalThis.UniformStrings.translator(element, { ...options, defaults: EN });
    let lang = options.locale || element?.closest?.("[lang]")?.lang || "en";
    try {
      lang = Intl.getCanonicalLocales(lang)[0];
    } catch {
      lang = "en";
    }
    const t = (key, values = {}) =>
      (options.strings?.[key] ?? EN[key]).replace(/\{(\w+)\}/g, (_, name) => values[name] ?? "");
    t.locale = lang;
    return t;
  };
  const mounts = new WeakMap();
  function mount(
    root,
    {
      leaflet: L,
      records: given,
      source,
      attribution = "",
      strings,
      locale,
      onState = () => {},
      onPreview = () => {},
      onSelect = () => {},
    },
  ) {
    if (mounts.has(root)) return mounts.get(root);
    if (!L || !Array.isArray(given) || typeof source !== "function")
      throw new TypeError("Supply Leaflet, records and an abortable GeoJSON source function");
    const t = translate(root, { strings, locale });
    // A numeric price shows a compact marker that never overstates; its full value stays in the label.
    const shown = (record) => {
      const price = Number.isFinite(record.price)
        ? globalThis.UniformFormat?.markerPrice(record.price, { currency: record.currency, locale: t.locale })
        : null;
      return { text: price?.text ?? record.label, label: price?.label ?? record.label };
    };
    // Throws before anything is drawn when a record id is missing or repeated or a location is not a pair.
    const check = (list) => {
      const ids = new Set();
      for (const record of list) {
        if (typeof record.id !== "string" || ids.has(record.id))
          throw new TypeError("Record ids must be unique strings");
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
    check(given);
    let records = given;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const map = L.map(root, {
      attributionControl: false,
      scrollWheelZoom: false,
      zoomAnimation: !reduced.matches,
      fadeAnimation: !reduced.matches,
      markerZoomAnimation: !reduced.matches,
      inertia: !reduced.matches,
    }).setView([0, 0], 2);
    const abort = new AbortController();
    let request,
      generation = 0,
      disposed = false,
      geography,
      selected = null,
      fitted = false;
    const markers = new Map();
    const points = L.layerGroup().addTo(map);
    if (attribution) {
      // Attribution is text, or a list of {text, href} entries, supplied by the caller and built as
      // DOM nodes by the kit's own control; Leaflet's markup-string attribution API is never used.
      const entries = typeof attribution === "string" ? [{ text: attribution }] : attribution;
      const Attribution = L.Control.extend({
        onAdd() {
          const element = document.createElement("div");
          element.className = "leaflet-control-attribution leaflet-control";
          entries.forEach((entry, index) => {
            if (index) element.append(" | ");
            if (typeof entry.href === "string" && /^https?:\/\//i.test(entry.href)) {
              const link = document.createElement("a");
              link.href = entry.href;
              link.target = "_blank";
              link.rel = "noopener noreferrer";
              link.textContent = entry.text;
              element.append(link);
            } else element.append(String(entry.text));
          });
          return element;
        },
      });
      new Attribution({ position: "bottomright" }).addTo(map);
    }
    function addMarkers() {
      for (const record of records) {
        if (!record.location) continue;
        const button = document.createElement("button");
        button.type = "button";
        button.className = "u-map-marker";
        button.textContent = shown(record).text;
        button.setAttribute(
          "aria-label",
          t("map.select", { title: record.title, label: shown(record).label }),
        );
        button.setAttribute("aria-pressed", "false");
        button.addEventListener(
          "click",
          guard("map", (event) => {
            event.stopPropagation();
            onSelect(record.id, event.detail === 0, button);
          }),
          { signal: abort.signal },
        );
        for (const name of ["pointerenter", "focus"])
          button.addEventListener(
            name,
            guard("map", () => onPreview(record.id)),
            { signal: abort.signal },
          );
        for (const name of ["pointerleave", "blur"])
          button.addEventListener(
            name,
            guard("map", () => onPreview(null)),
            { signal: abort.signal },
          );
        const marker = L.marker(record.location, {
          icon: L.divIcon({
            html: button,
            className: "u-geo-map__marker",
            iconSize: [108, 44],
            iconAnchor: [54, 22],
          }),
          keyboard: false,
        }).addTo(points);
        // The marker's size is the stylesheet's (it may be em-based); once it is in the page, size the icon
        // to what rendered. The fixed size above is only the fallback.
        const box = button.getBoundingClientRect?.();
        if (box?.width && box.height) {
          const icon = marker.getIcon();
          icon.options.iconSize = [box.width, box.height];
          icon.options.iconAnchor = [box.width / 2, box.height / 2];
          marker.setIcon(icon);
        }
        markers.set(record.id, { marker, button });
      }
    }
    addMarkers();
    const resize = new ResizeObserver(() => {
      if (root.clientWidth && root.clientHeight) map.invalidateSize({ pan: false });
    });
    resize.observe(root);
    async function reload() {
      if (disposed) return;
      const epoch = ++generation;
      request?.abort();
      request = new AbortController();
      const current = request;
      const timer = setTimeout(() => current.abort(new Error("Map source timed out")), 15000);
      onState("loading");
      try {
        const data = await source({ signal: current.signal });
        if (disposed || epoch !== generation) return;
        current.signal.throwIfAborted();
        if (!data || !["FeatureCollection", "Feature"].includes(data.type))
          throw new TypeError("Source must return GeoJSON");
        const next = L.geoJSON(data, {
          interactive: false,
          style: () => ({ className: "u-geo-map__boundary", weight: 1, fillOpacity: 0.45 }),
        });
        if (geography) map.removeLayer(geography);
        geography = next.addTo(map);
        geography.bringToBack();
        onState("ready");
        map.invalidateSize({ pan: false });
        if (!fitted) {
          const locations = records.filter((record) => record.location).map((record) => record.location);
          const bounds = locations.length ? L.latLngBounds(locations) : geography.getBounds();
          if (bounds.isValid()) map.fitBounds(bounds, { padding: [45, 45], maxZoom: 13, animate: false });
          fitted = true;
        }
      } catch (error) {
        if (!disposed && epoch === generation) onState("error", error);
      } finally {
        clearTimeout(timer);
      }
    }
    const api = {
      reload,
      preview(id) {
        for (const [key, { button }] of markers) button.dataset.uPreview = String(key === id);
      },
      select(id) {
        selected = id;
        for (const [key, { marker, button }] of markers) {
          button.setAttribute("aria-pressed", String(key === id));
          marker.setZIndexOffset(key === id ? 1000 : 0);
        }
      },
      // The cards changed: draw the new records. The view stays where the person left it.
      setRecords(next) {
        check(next);
        records = next;
        points.clearLayers();
        markers.clear();
        if (!next.some((record) => record.id === selected)) selected = null;
        addMarkers();
        if (selected) api.select(selected);
      },
      filter(visibleIds) {
        const visible = new Set(visibleIds);
        for (const [id, { marker }] of markers) {
          if (visible.has(id)) points.addLayer(marker);
          else points.removeLayer(marker);
        }
        if (!visible.has(selected)) api.select(null);
      },
      resize() {
        map.invalidateSize({ pan: false });
      },
      destroy() {
        if (disposed) return;
        disposed = true;
        generation++;
        request?.abort();
        abort.abort();
        resize.disconnect();
        map.remove();
        mounts.delete(root);
      },
    };
    mounts.set(root, api);
    reload();
    return api;
  }
  globalThis.UniformMap = { mount };
})();
