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
  // This adapter writes no words of its own: marker text and names come from the grammar in map-list.js.
  const mounts = new WeakMap();
  function mount(
    root,
    {
      leaflet: L,
      records: given,
      source,
      provider,
      attribution = "",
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
    if (!L || !Array.isArray(given) || (typeof source !== "function" && !provider?.tiles))
      throw new TypeError(
        "Supply Leaflet, records and an abortable GeoJSON source function or a tile provider",
      );
    const kit = grammar ?? globalThis.UniformMapList?.grammar;
    if (!kit) throw new TypeError("Load map-list.js before map.js: it supplies the marker grammar");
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
      maxZoom: 18,
      zoomAnimation: !reduced.matches,
      fadeAnimation: !reduced.matches,
      markerZoomAnimation: !reduced.matches,
      inertia: !reduced.matches,
    }).setView([0, 0], 2);
    // The zoom bar sits at the end edge, as MapLibre's does: the map's tools (layers, areas) use the start edge.
    map.zoomControl?.setPosition("topright");
    const abort = new AbortController();
    let request,
      generation = 0,
      disposed = false,
      geography,
      fitted = false;
    const points = L.layerGroup().addTo(map);
    // A raster tile provider ({ tiles: "https://…/{z}/{x}/{y}.png", subdomains, maxZoom, attribution }) is
    // optional; without one the map draws only the GeoJSON source.
    const credits = provider?.attribution ?? attribution;
    if (credits) {
      // Attribution is text, or a list of {text, href} entries, supplied by the caller and built as
      // DOM nodes by the kit's own control; Leaflet's markup-string attribution API is never used.
      const entries = typeof credits === "string" ? [{ text: credits }] : credits;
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
    // Leaflet positions are [latitude, longitude], as the kit's are.
    const layer = kit.markerLayer({
      root,
      records,
      clustering,
      strings,
      locale,
      onPreview,
      onSelect,
      host: {
        project: (location) => map.latLngToContainerPoint(location),
        unproject: ({ x, y }) => {
          const point = map.containerPointToLatLng([x, y]);
          return [point.lat, point.lng];
        },
        add(element) {
          let marker;
          return {
            move(location) {
              if (marker) return marker.setLatLng(location);
              marker = L.marker(location, {
                icon: L.divIcon({
                  html: element,
                  className: "u-geo-map__marker",
                  iconSize: [108, 44],
                  iconAnchor: [54, 22],
                }),
                keyboard: false,
              }).addTo(points);
              // The marker's size is the stylesheet's (it may be em-based); once it is in the page, size the
              // icon to what rendered. The fixed size above is only the fallback.
              const box = element.getBoundingClientRect?.();
              if (box?.width && box.height) {
                const icon = marker.getIcon();
                icon.options.iconSize = [box.width, box.height];
                icon.options.iconAnchor = [box.width / 2, box.height / 2];
                marker.setIcon(icon);
              }
            },
            raise: (on) => marker?.setZIndexOffset(on ? 1000 : 0),
            remove: () => marker && points.removeLayer(marker),
          };
        },
        atMaxZoom: () => map.getZoom() >= map.getMaxZoom(),
        expand(locations, factor, instant) {
          map.setView(
            L.latLngBounds(locations).getCenter(),
            Math.min(map.getMaxZoom(), map.getZoom() + Math.log2(factor) + 0.1),
            { animate: !instant },
          );
        },
      },
    });
    // GeoJSON layers over the map, in the chart colors of their legend swatches, restyled with the theme.
    let overlays = [];
    const drawn = new Map();
    const styleOf = (overlay) => {
      const color = kit.seriesColor(root, overlay.series);
      return {
        color,
        fillColor: color,
        weight: 2,
        fillOpacity: 0.25,
        dashArray: kit.dashOf(overlay.series)?.join(" "),
      };
    };
    function drawOverlays() {
      for (const layer of drawn.values()) map.removeLayer(layer);
      drawn.clear();
      for (const overlay of overlays) {
        const style = styleOf(overlay);
        const layer = L.geoJSON(overlay.data, {
          interactive: false,
          style: () => style,
          pointToLayer: (_, latlng) =>
            L.circleMarker(latlng, { ...style, radius: 6, fillOpacity: 0.85, dashArray: undefined }),
        });
        drawn.set(overlay.id, layer);
        if (overlay.visible) layer.addTo(map);
      }
    }
    const theme = new MutationObserver(() => {
      for (const overlay of overlays) drawn.get(overlay.id)?.setStyle(styleOf(overlay));
    });
    theme.observe(root.closest?.("[data-u-theme]") || document.documentElement, {
      attributes: true,
      attributeFilter: ["data-u-theme"],
    });
    const regroup = () => {
      if (!disposed) layer.sync();
    };
    map.on("moveend zoomend resize", regroup);
    layer.sync();
    const resize = new ResizeObserver(() => {
      if (root.clientWidth && root.clientHeight) map.invalidateSize({ pan: false });
    });
    resize.observe(root);
    let tiles;
    let lost = 0; // the request whose tiles failed after the first one loaded
    // Resolves with the first tile that loads; rejects when the visible tiles all fail or the request is aborted.
    // After that first tile the layer keeps reporting: the shared failure rule (map-list.js) fails the provider
    // on lost tiles later too, through onState("error").
    function loadTiles(signal, mine) {
      tiles?.remove();
      return new Promise((resolve, reject) => {
        let loaded = false;
        const health = kit.tileHealth(() => {
          const error = new Error("Map tiles failed to load");
          if (!loaded) reject(error);
          else if (!disposed && mine === generation) {
            lost = mine;
            onState("error", error);
          }
        });
        tiles = L.tileLayer(provider.tiles, {
          subdomains: provider.subdomains ?? "abc",
          maxZoom: provider.maxZoom ?? 18,
        });
        tiles.on("tileload", () => {
          health.loaded();
          loaded = true;
          resolve();
        });
        tiles.on("tileerror", () => health.failed());
        tiles.on("load", () => {
          if (!loaded) health.settled();
        });
        signal.addEventListener("abort", () => reject(signal.reason), { once: true });
        tiles.addTo(map);
      });
    }
    async function reload() {
      if (disposed) return;
      const epoch = ++generation;
      request?.abort();
      request = new AbortController();
      const current = request;
      const timer = setTimeout(() => current.abort(new Error("Map source timed out")), 15000);
      onState("loading");
      try {
        const [data] = await Promise.all([
          source ? source({ signal: current.signal }) : null,
          provider?.tiles ? loadTiles(current.signal, epoch) : null,
        ]);
        if (disposed || epoch !== generation || lost === epoch) return;
        current.signal.throwIfAborted();
        if (source) {
          if (!data || !["FeatureCollection", "Feature"].includes(data.type))
            throw new TypeError("Source must return GeoJSON");
          const next = L.geoJSON(data, {
            interactive: false,
            style: () => ({ className: "u-geo-map__boundary", weight: 1, fillOpacity: 0.45 }),
          });
          if (geography) map.removeLayer(geography);
          geography = next.addTo(map);
          geography.bringToBack();
        }
        onState("ready");
        map.invalidateSize({ pan: false });
        if (!fitted) {
          const locations = records.filter((record) => record.location).map((record) => record.location);
          const bounds = locations.length ? L.latLngBounds(locations) : geography?.getBounds();
          if (bounds?.isValid()) map.fitBounds(bounds, { padding: [45, 45], maxZoom: 13, animate: false });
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
      preview: layer.preview,
      select: layer.select,
      // GeoJSON layers: [{ id, label, data, series, visible }].
      setOverlays(next) {
        overlays = next;
        drawOverlays();
      },
      setOverlayVisible(id, visible) {
        const known = overlays.find((overlay) => overlay.id === id);
        if (known) known.visible = visible;
        const layer = drawn.get(id);
        if (!layer) return;
        if (visible) layer.addTo(map);
        else map.removeLayer(layer);
      },
      // The cards changed: draw the new records. The view stays where the person left it.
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
        project: ([lat, lng]) => map.latLngToContainerPoint([lat, lng]),
        unproject({ x, y }) {
          const p = map.containerPointToLatLng([x, y]);
          return [p.lat, p.lng];
        },
        onMove(callback) {
          map.on("move zoom resize", callback);
          return () => map.off("move zoom resize", callback);
        },
      }),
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
        theme.disconnect();
        layer.clear(false);
        map.remove();
        mounts.delete(root);
      },
    };
    mounts.set(root, api);
    reload();
    return api;
  }
  globalThis.UniformMap = { id: "leaflet", mount };
})();
