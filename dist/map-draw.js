// Draw-to-filter for <u-map-list>: draw an area, set a radius or search the current view, and the list and the
// markers follow. Loaded by map-list.js the first time the area toggle is used; a page that never uses it never
// fetches this file. It needs map-list.js (it is attached through UniformMapList) and a renderer that has
// geo() (the MapLibre and Leaflet adapters do); on any other it says so and filters nothing.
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
  const EN = {
    "mapDraw.panel": "Area tools",
    "mapDraw.polygon": "Draw an area",
    "mapDraw.radius": "Set a radius",
    "mapDraw.view": "Search this area",
    "mapDraw.clear": "Clear area",
    "mapDraw.hintPolygon": "Press and drag on the map to draw an area, then let go.",
    "mapDraw.hintRadius": "Press where the center goes and drag out to the edge, then let go.",
    "mapDraw.tooSmall": "That area was too small. Try again.",
    "mapDraw.unsupported": "This map can’t report its view, so areas can’t be drawn here.",
  };
  globalThis.UniformStrings?.define(EN);
  const SVG = "http://www.w3.org/2000/svg";
  const EARTH = 6371008.8;
  const radians = (degrees) => (degrees * Math.PI) / 180;
  // Meters between two [latitude, longitude] places (haversine).
  function distance(a, b) {
    const [p, q] = [radians(a[0]), radians(b[0])];
    const h =
      Math.sin((q - p) / 2) ** 2 + Math.cos(p) * Math.cos(q) * Math.sin(radians(b[1] - a[1]) / 2) ** 2;
    return 2 * EARTH * Math.asin(Math.min(1, Math.sqrt(h)));
  }
  // A closed GeoJSON ring ([longitude, latitude]) around a center at a radius in meters.
  function circle(center, meters, steps = 64) {
    const [lat, lng] = [radians(center[0]), radians(center[1])];
    const turn = meters / EARTH;
    const ring = [];
    for (let step = 0; step < steps; step++) {
      const bearing = (2 * Math.PI * step) / steps;
      const y = Math.asin(
        Math.sin(lat) * Math.cos(turn) + Math.cos(lat) * Math.sin(turn) * Math.cos(bearing),
      );
      const x =
        lng +
        Math.atan2(
          Math.sin(bearing) * Math.sin(turn) * Math.cos(lat),
          Math.cos(turn) - Math.sin(lat) * Math.sin(y),
        );
      ring.push([(((x * 180) / Math.PI + 540) % 360) - 180, (y * 180) / Math.PI]);
    }
    return [...ring, ring[0]];
  }
  // Whether a [latitude, longitude] place lies inside a ring of [longitude, latitude] (ray casting).
  function inside(ring, [lat, lng]) {
    let within = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i];
      const [xj, yj] = ring[j];
      if (yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) within = !within;
    }
    return within;
  }
  const icon = (paths) => {
    const svg = document.createElementNS(SVG, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    for (const d of paths) {
      const path = document.createElementNS(SVG, "path");
      path.setAttribute("d", d);
      svg.append(path);
    }
    return svg;
  };
  const ICONS = {
    polygon: ["M12 3 21 9.500 17.500 20h-11L3 9.500 12 3Z"],
    radius: ["M12 12m-9 0a9 9 0 1 0 18 0a9 9 0 1 0-18 0", "M12 12l6.400-6.400", "M12 12h.01"],
    clear: ["M18 6 6 18", "M6 6l12 12"],
  };
  function attach({ root, controller, trigger, geo, strings, locale }) {
    const t = globalThis.UniformMapList.translate(root, { strings, locale, defaults: EN });
    const abort = new AbortController();
    const listen = (target, name, handler) =>
      target.addEventListener(name, guard("map-draw", handler), { signal: abort.signal });
    const canvas = root.querySelector(".u-map__canvas");
    const column = controller.tools();
    const make = (name, className, parent) => {
      const node = document.createElement(name);
      node.className = className;
      parent?.append(node);
      return node;
    };
    // The panel beside the toggle.
    const panel = make("section", "u-map-draw");
    panel.hidden = true;
    panel.setAttribute("aria-label", t("mapDraw.panel"));
    const row = make("div", "u-map-draw__row", panel);
    const tool = (label, paths, className = "") => {
      const button = make("button", `u-icon-button u-icon-button--overlay ${className}`.trim(), row);
      button.type = "button";
      button.setAttribute("aria-label", label);
      button.append(icon(paths));
      return button;
    };
    const polygonButton = tool(t("mapDraw.polygon"), ICONS.polygon);
    const radiusButton = tool(t("mapDraw.radius"), ICONS.radius);
    const clearButton = tool(t("mapDraw.clear"), ICONS.clear);
    clearButton.hidden = true;
    const viewButton = make("button", "u-button u-map-draw__view", panel);
    viewButton.type = "button";
    viewButton.textContent = t("mapDraw.view");
    const status = make("p", "u-hint u-map-draw__status", panel);
    status.setAttribute("role", "status");
    column.append(panel);
    // The drawing surface over the map: it takes the pointer only while a tool is on.
    const surface = document.createElementNS(SVG, "svg");
    surface.setAttribute("class", "u-map-draw__surface");
    surface.setAttribute("aria-hidden", "true");
    const shape = document.createElementNS(SVG, "path");
    shape.setAttribute("class", "u-map-draw__shape");
    const sketch = document.createElementNS(SVG, "path");
    sketch.setAttribute("class", "u-map-draw__sketch");
    surface.append(shape, sketch);
    canvas.after(surface);

    let mode = null;
    let points = [];
    let area = null;
    let off = null;
    // Positions are the map's (relative to its canvas); the surface may sit offset from it.
    const shift = () => {
      const [a, b] = [canvas.getBoundingClientRect(), surface.getBoundingClientRect()];
      return { x: a.left - b.left, y: a.top - b.top };
    };
    const outline = (list) =>
      list.length ? `M${list.map((p) => `${p.x} ${p.y}`).join("L")}${mode === "radius" ? "" : "Z"}` : "";
    const message = (text) => {
      status.textContent = text;
    };
    // The area, projected into the map's pixels again after the map moves.
    function redraw() {
      const g = geo();
      const by = shift();
      shape.setAttribute(
        "d",
        area && g
          ? outline(
              area.ring.map(([lng, lat]) => {
                const p = g.project([lat, lng]);
                return { x: p.x + by.x, y: p.y + by.y };
              }),
            )
          : "",
      );
    }
    // While a tool is on, Escape cancels it wherever focus is: WebKit does not focus a button on click, so
    // focus can sit on the body, outside the panel's own handler.
    let modeKeys = null;
    function setMode(next) {
      mode = next;
      modeKeys?.abort();
      modeKeys = null;
      if (next) {
        modeKeys = new AbortController();
        root.ownerDocument.addEventListener(
          "keydown",
          guard("map-draw", (event) => event.key === "Escape" && !event.defaultPrevented && setMode(null)),
          { signal: AbortSignal.any([abort.signal, modeKeys.signal]) },
        );
      }
      points = [];
      sketch.setAttribute("d", "");
      surface.dataset.uState = next ? "drawing" : "idle";
      for (const [button, name] of [
        [polygonButton, "polygon"],
        [radiusButton, "radius"],
      ])
        button.setAttribute("aria-pressed", String(mode === name));
      message(
        next === "polygon" ? t("mapDraw.hintPolygon") : next === "radius" ? t("mapDraw.hintRadius") : "",
      );
    }
    const ready = () => {
      const supported = Boolean(geo());
      for (const button of [polygonButton, radiusButton, viewButton]) button.disabled = !supported;
      if (!supported) message(t("mapDraw.unsupported"));
      return supported;
    };
    // Applies an area: the list and the markers follow, and the page is told (the count is announced by the
    // list's own status).
    function apply(next) {
      setMode(null);
      area = next;
      off?.();
      off = geo()?.onMove(redraw);
      redraw();
      controller.setArea(next.test);
      clearButton.hidden = false;
      send(false);
    }
    function send(cleared) {
      const ids = controller.visibleIds();
      root.dispatchEvent(
        new CustomEvent("uniform:map-area", {
          detail: {
            cleared,
            shape: area?.shape ?? null,
            geometry: area ? { type: "Polygon", coordinates: [area.ring] } : null,
            ...(area?.shape === "radius" ? { center: area.center, radius: area.radius } : {}),
            ids,
            count: ids.length,
          },
          bubbles: true,
        }),
      );
    }
    function clear() {
      setMode(null);
      area = null;
      off?.();
      off = null;
      redraw();
      controller.setArea(null);
      clearButton.hidden = true;
      send(true);
    }
    // ---- pointer drawing -----------------------------------------------------------------------------------
    const at = (event) => {
      const box = canvas.getBoundingClientRect();
      return { x: Math.round(event.clientX - box.left), y: Math.round(event.clientY - box.top) };
    };
    listen(surface, "pointerdown", (event) => {
      if (!mode || event.button > 0) return;
      event.preventDefault();
      surface.setPointerCapture?.(event.pointerId);
      points = [at(event)];
    });
    listen(surface, "pointermove", (event) => {
      if (!mode || !points.length) return;
      const point = at(event);
      if (mode === "polygon") {
        const last = points[points.length - 1];
        if (Math.hypot(point.x - last.x, point.y - last.y) >= 4) points.push(point);
        const by = shift();
        sketch.setAttribute("d", outline(points.map((p) => ({ x: p.x + by.x, y: p.y + by.y }))));
      } else {
        points = [points[0], point];
        const radius = Math.hypot(point.x - points[0].x, point.y - points[0].y);
        const by = shift();
        sketch.setAttribute(
          "d",
          `M${points[0].x + by.x - radius} ${points[0].y + by.y}a${radius} ${radius} 0 1 0 ${2 * radius} 0a${radius} ${radius} 0 1 0 ${-2 * radius} 0`,
        );
      }
    });
    listen(surface, "pointerup", () => {
      const g = geo();
      if (!mode || !points.length || !g) return;
      const picked = points;
      if (mode === "polygon") {
        if (picked.length < 3) return (setMode("polygon"), message(t("mapDraw.tooSmall")));
        const ring = picked.map((p) => {
          const [lat, lng] = g.unproject(p);
          return [lng, lat];
        });
        apply({ shape: "polygon", ring: [...ring, ring[0]], test: (place) => inside(ring, place) });
      } else {
        const center = g.unproject(picked[0]);
        const radius = picked[1] ? distance(center, g.unproject(picked[1])) : 0;
        if (radius < 1) return (setMode("radius"), message(t("mapDraw.tooSmall")));
        apply({
          shape: "radius",
          ring: circle(center, radius),
          center,
          radius,
          test: (place) => distance(center, place) <= radius,
        });
      }
    });
    listen(surface, "pointercancel", () => setMode(mode));
    // ---- controls ------------------------------------------------------------------------------------------
    for (const [button, name] of [
      [polygonButton, "polygon"],
      [radiusButton, "radius"],
    ])
      listen(button, "click", () => ready() && setMode(mode === name ? null : name));
    // The keyboard alternative to drawing: the area is whatever the map shows now.
    listen(viewButton, "click", () => {
      const g = ready() && geo();
      if (!g) return;
      const { west, south, east, north } = g.bounds();
      const ring = [
        [west, south],
        [east, south],
        [east, north],
        [west, north],
        [west, south],
      ];
      apply({ shape: "view", ring, test: (place) => inside(ring, place) });
    });
    listen(clearButton, "click", () => {
      clear();
      viewButton.focus();
    });
    const closePanel = (focus) => {
      setMode(null);
      panel.hidden = true;
      trigger?.setAttribute("aria-expanded", "false");
      if (focus) trigger?.focus();
    };
    listen(panel, "keydown", (event) => {
      if (event.key !== "Escape") return;
      event.stopPropagation();
      if (mode) return setMode(null);
      closePanel(true);
    });
    // Focus stays on the toggle after it opens the panel: Escape there closes it too.
    if (trigger)
      listen(trigger, "keydown", (event) => {
        if (event.key !== "Escape" || panel.hidden) return;
        event.stopPropagation();
        closePanel(false);
      });
    setMode(null);
    return {
      // Opens or closes the panel; returns whether it is open.
      toggle() {
        panel.hidden = !panel.hidden;
        if (panel.hidden) setMode(null);
        else ready();
        return !panel.hidden;
      },
      destroy() {
        abort.abort();
        modeKeys?.abort();
        off?.();
        surface.remove();
        panel.remove();
      },
    };
  }
  globalThis.UniformMapDraw = { attach, inside, circle, distance };
})();
