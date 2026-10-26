import { test } from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { behaviorSource } from "../support/behaviors.mjs";
function harness() {
  const state = { layers: new Set(), removed: 0, disconnected: 0, buttons: [], controls: [] };
  class Element extends EventTarget {
    attrs = {};
    dataset = {};
    children = [];
    setAttribute(key, value) {
      this.attrs[key] = value;
    }
    append(...nodes) {
      this.children.push(...nodes);
    }
    remove() {}
    // Kit scripts must never use markup strings: any assignment fails the test.
    set innerHTML(value) {
      throw new Error(`innerHTML assigned: ${value}`);
    }
  }
  const map = {
    setView() {
      return this;
    },
    removeLayer(layer) {
      state.layers.delete(layer);
    },
    invalidateSize() {},
    on() {},
    latLngToContainerPoint: ([lat, lng]) => ({ x: lng * 100, y: lat * 100 }),
    containerPointToLatLng: ([x, y]) => ({ lat: y / 100, lng: x / 100 }),
    getZoom: () => 5,
    getMaxZoom: () => 18,
    fitBounds() {},
    remove() {
      state.removed++;
    },
  };
  const L = {
    Control: {
      extend: (proto) =>
        class {
          constructor(options) {
            this.options = options;
          }
          addTo() {
            state.controls.push({ options: this.options, element: proto.onAdd.call(this) });
            return this;
          }
        },
    },
    map: (root, options) => {
      state.mapOptions = options;
      return map;
    },
    layerGroup: () => ({
      addTo() {
        return this;
      },
      addLayer(marker) {
        state.layers.add(marker);
      },
      removeLayer(marker) {
        state.layers.delete(marker);
      },
    }),
    divIcon: (options) => {
      state.buttons.push(options.html);
      return options;
    },
    marker: () => ({
      addTo(group) {
        group.addLayer(this);
        return this;
      },
      setZIndexOffset() {},
      setLatLng() {},
    }),
    circleMarker: () => ({}),
    geoJSON: (data, options) => ({
      data,
      options,
      addTo() {
        state.layers.add(this);
        return this;
      },
      setStyle(style) {
        this.restyled = style;
      },
      bringToBack() {},
      getBounds() {
        return { isValid: () => true };
      },
    }),
    latLngBounds: () => ({ isValid: () => true, getCenter: () => [0, 0] }),
  };
  const scope = {
    AbortController,
    setTimeout,
    clearTimeout,
    getComputedStyle: (element) => ({ backgroundColor: `chart-${element.dataset.uSeries}` }),
    document: { createElement: () => new Element(), documentElement: {} },
    matchMedia: () => ({ matches: true }),
    MutationObserver: class {
      observe() {}
      disconnect() {}
    },
    ResizeObserver: class {
      observe() {}
      disconnect() {
        state.disconnected++;
      }
    },
  };
  // The marker grammar comes with map-list.js, which the adapter needs loaded before it.
  vm.runInNewContext(behaviorSource("map-list"), scope);
  vm.runInNewContext(behaviorSource("map"), scope);
  return {
    mount: scope.UniformMap.mount,
    adapter: scope.UniformMap,
    methods: scope.UniformMapList.adapterMethods,
    L,
    state,
    root: {},
  };
}
const records = [
  { id: "one", title: "One", label: "$1", location: [41.9, -87.6] },
  { id: "missing", title: "Missing", label: "$2", location: null },
];
const data = { type: "FeatureCollection", features: [] };
test("map rejects invalid coordinates and duplicate ids before mounting", () => {
  const h = harness();
  assert.throws(
    () => h.mount(h.root, { leaflet: h.L, records: [...records, records[0]], source: async () => data }),
    /unique/,
  );
  assert.throws(
    () =>
      h.mount(h.root, {
        leaflet: h.L,
        records: [{ ...records[0], location: [91, 0] }],
        source: async () => data,
      }),
    /latitude/,
  );
});
test("map recovers a failed source, filters markers and disposes once", async () => {
  const h = harness(),
    states = [];
  let fail = true;
  const options = {
    leaflet: h.L,
    records,
    source: async () => {
      if (fail) throw Error("offline");
      return data;
    },
    onState: (state) => states.push(state),
  };
  const api = h.mount(h.root, options);
  await new Promise((resolve) => setImmediate(resolve));
  assert.deepEqual(states, ["loading", "error"]);
  assert.equal(h.mount(h.root, options), api);
  assert.equal(h.state.buttons.length, 1);
  api.select("one");
  assert.equal(h.state.buttons[0].attrs["aria-pressed"], "true");
  api.filter(["missing"]);
  assert.equal(h.state.buttons[0].attrs["aria-pressed"], "false");
  fail = false;
  await api.reload();
  assert.equal(states.at(-1), "ready");
  api.destroy();
  api.destroy();
  assert.equal(h.state.removed, 1);
  assert.equal(h.state.disconnected, 1);
});
test("stale map responses cannot replace a newer request or update a destroyed map", async () => {
  const h = harness(),
    pending = [],
    states = [];
  const api = h.mount(h.root, {
    leaflet: h.L,
    records,
    source: ({ signal }) => new Promise((resolve) => pending.push({ signal, resolve })),
    onState: (state) => states.push(state),
  });
  const latest = api.reload();
  assert.equal(pending[0].signal.aborted, true);
  pending[1].resolve(data);
  await latest;
  const count = states.length;
  pending[0].resolve(data);
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(states.length, count);
  const last = api.reload();
  api.destroy();
  assert.equal(pending[2].signal.aborted, true);
  const afterDestroy = states.length;
  pending[2].resolve(data);
  await last;
  assert.equal(states.length, afterDestroy);
});
test("attribution is built as text and real links by the kit's own control", () => {
  const h = harness();
  const api = h.mount(h.root, {
    leaflet: h.L,
    records,
    source: async () => data,
    attribution: [
      { text: "Data <b>x</b>", href: "https://example.com/a" },
      { text: "Plain" },
      { text: "Bad", href: "javascript:alert(1)" },
    ],
  });
  assert.equal(h.state.mapOptions.attributionControl, false);
  const [control] = h.state.controls;
  assert.equal(control.options.position, "bottomright");
  const [link, sep, plain, , bad] = control.element.children;
  assert.equal(link.textContent, "Data <b>x</b>");
  assert.equal(link.href, "https://example.com/a");
  assert.equal(link.rel, "noopener noreferrer");
  assert.equal(sep, " | ");
  assert.equal(plain, "Plain");
  assert.equal(bad, "Bad", "non-http(s) hrefs render as plain text");
  api.destroy();
});
test("a string attribution renders as a single text node", () => {
  const h = harness();
  const api = h.mount(h.root, {
    leaflet: h.L,
    records,
    source: async () => data,
    attribution: "<img src=x>",
  });
  assert.deepEqual(h.state.controls[0].element.children, ["<img src=x>"]);
  api.destroy();
});

test("Leaflet sits behind the adapter interface and loads a raster tile provider", async () => {
  const h = harness();
  const events = {};
  h.L.tileLayer = (url, options) => {
    h.state.tiles = { url, options };
    return {
      on: (name, fn) => (events[name] = fn),
      addTo() {
        return this;
      },
      remove() {},
    };
  };
  const states = [];
  const api = h.mount(h.root, {
    leaflet: h.L,
    records,
    provider: { tiles: "https://tiles.example/{z}/{x}/{y}.png", attribution: "Example tiles", maxZoom: 16 },
    onState: (state, error) => states.push([state, error?.message]),
  });
  assert.equal(h.adapter.id, "leaflet");
  assert.deepEqual(
    Array.from(h.methods).filter((name) => typeof api[name] !== "function"),
    [],
  );
  assert.equal(h.state.tiles.url, "https://tiles.example/{z}/{x}/{y}.png");
  assert.equal(h.state.tiles.options.maxZoom, 16);
  assert.equal(h.state.controls[0].element.children[0], "Example tiles", "the provider's own attribution");
  // A view that settles with no tile loaded and some failed fails the provider; one loaded tile makes it ready.
  events.tileerror();
  events.tileerror();
  events.tileerror();
  await new Promise((resolve) => setImmediate(resolve));
  assert.deepEqual(states.at(-1), ["loading", undefined], "three lost tiles alone are not yet a failure");
  events.load();
  await new Promise((resolve) => setImmediate(resolve));
  assert.deepEqual(states.at(-1), ["error", "Map tiles failed to load"]);
  api.destroy();
  const other = harness();
  other.L.tileLayer = h.L.tileLayer;
  const again = other.mount(other.root, {
    leaflet: other.L,
    records,
    provider: { tiles: "https://tiles.example/{z}/{x}/{y}.png" },
    onState: (state) => states.push([state]),
  });
  events.tileload();
  await new Promise((resolve) => setImmediate(resolve));
  assert.deepEqual(states.at(-1), ["ready"]);
  again.destroy();
});

test("Leaflet fails its provider on tile loss after it was ready, by the shared rule", async () => {
  const lose = async (losses, loads = 0) => {
    const h = harness();
    const events = {};
    h.L.tileLayer = () => ({
      on: (name, fn) => (events[name] = fn),
      addTo() {
        return this;
      },
      remove() {},
    });
    const states = [];
    const api = h.mount(h.root, {
      leaflet: h.L,
      records,
      provider: { tiles: "https://tiles.example/{z}/{x}/{y}.png" },
      onState: (state, error) => states.push([state, error?.message]),
    });
    events.tileload();
    await new Promise((resolve) => setImmediate(resolve));
    assert.deepEqual(states.at(-1), ["ready", undefined]);
    for (let i = 0; i < loads; i++) events.tileload();
    for (let i = 0; i < losses; i++) events.tileerror();
    await new Promise((resolve) => setImmediate(resolve));
    api.destroy();
    return states.at(-1);
  };
  // One or a few lost tiles are a flaky network: the map stays ready.
  assert.deepEqual(await lose(1), ["ready", undefined]);
  assert.deepEqual(await lose(2, 10), ["ready", undefined]);
  // Many lost tiles in the window fail it: by count (6) ...
  assert.deepEqual(await lose(6, 20), ["error", "Map tiles failed to load"]);
  // ... or by share (more than half of at least four requests).
  assert.deepEqual(await lose(4), ["error", "Map tiles failed to load"]);
});

test("Leaflet draws overlays in the chart roles and toggles them", () => {
  const h = harness();
  const api = h.mount(h.root, { leaflet: h.L, records, source: async () => data });
  const layers = [
    { id: "parks", label: "Parks", series: 1, visible: true, data },
    { id: "transit", label: "Transit", series: 2, visible: false, data },
  ];
  h.root.append = () => {};
  api.setOverlays(layers);
  const drawn = [...h.state.layers].filter((layer) => layer.options?.style);
  assert.equal(drawn.length, 1, "only the visible layer is on the map");
  const style = drawn[0].options.style();
  assert.equal(style.color, "chart-1");
  assert.equal(style.fillColor, "chart-1");
  api.setOverlayVisible("transit", true);
  assert.equal([...h.state.layers].filter((layer) => layer.options?.style).length, 2);
  api.setOverlayVisible("parks", false);
  assert.equal([...h.state.layers].filter((layer) => layer.options?.style).length, 1);
  api.destroy();
});

test("map scripts hold no color values: layers are painted in the system's chart roles", () => {
  for (const name of ["map", "maplibre", "map-list"]) {
    const source = behaviorSource(name)
      .replace(/\/\/.*$/gm, "")
      .replace(/\/\*[\s\S]*?\*\//g, "");
    assert.doesNotMatch(source, /#[0-9a-fA-F]{3,8}\b/, `${name} writes a hex color`);
    assert.doesNotMatch(source, /\b(?:rgb|hsl|oklch)a?\(/, `${name} writes a color function`);
  }
});
