import { test } from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { behaviorSource } from "../support/behaviors.mjs";
function harness() {
  const maps = [],
    markers = [],
    observers = [];
  class Element extends EventTarget {
    attrs = {};
    dataset = {};
    children = [];
    setAttribute(key, value) {
      this.attrs[key] = value;
    }
    append(...children) {
      this.children.push(...children);
    }
    // Kit scripts must never use markup strings: any assignment fails the test.
    set innerHTML(value) {
      throw new Error(`innerHTML assigned: ${value}`);
    }
    replaceChildren(...children) {
      this.children = children;
    }
    remove() {}
    focus() {}
    showModal() {
      this.open = true;
    }
    close() {
      this.open = false;
    }
  }
  const themeRoot = { dataset: { theme: "dark" } };
  class FakeMap {
    events = new Map();
    removed = false;
    constructor(options) {
      this.options = options;
      maps.push(this);
    }
    on(name, fn) {
      this.events.set(name, [...(this.events.get(name) ?? []), fn]);
    }
    fire(name, data) {
      for (const fn of this.events.get(name) ?? []) fn(data);
    }
    controls = [];
    styleSpec = { sources: {} };
    getStyle() {
      return this.styleSpec;
    }
    getSource() {}
    addControl(control, position) {
      this.controls.push({ position, element: control.onAdd?.(this) });
    }
    flyTo(options) {
      this.flyOptions = options;
    }
    fitBounds(bounds, options) {
      this.fitOptions = options;
      this.bounds = bounds;
    }
    easeTo(options) {
      this.easeOptions = options;
    }
    getCenter() {
      return { lng: 3, lat: 4 };
    }
    project([lng, lat]) {
      return { x: lng * 100, y: lat * 100 };
    }
    unproject([x, y]) {
      return [x / 100, y / 100];
    }
    getMaxZoom() {
      return 22;
    }
    getZoom() {
      return 7;
    }
    getBearing() {
      return 0;
    }
    getPitch() {
      return 0;
    }
    resize() {}
    sources = new Map();
    layers = new Map();
    addSource(id, spec) {
      this.sources.set(id, spec);
    }
    getSource(id) {
      return this.sources.get(id);
    }
    removeSource(id) {
      this.sources.delete(id);
    }
    addLayer(spec, before) {
      this.layers.set(spec.id, { ...spec, before });
    }
    getLayer(id) {
      return this.layers.get(id);
    }
    removeLayer(id) {
      this.layers.delete(id);
    }
    setLayoutProperty(id, name, value) {
      this.layers.get(id).layout[name] = value;
    }
    remove() {
      this.removed = true;
    }
  }
  class Marker {
    constructor({ element }) {
      this.button = element;
      markers.push(this);
    }
    setLngLat(location) {
      this.location = location;
      return this;
    }
    addTo(map) {
      this.map = map;
      return this;
    }
    remove() {
      this.map = null;
    }
  }
  const M = {
    Map: FakeMap,
    Marker,
    LngLatBounds: class {
      points = [];
      extend(point) {
        this.points.push(point);
      }
      getCenter() {
        return { lng: -87.05, lat: 41.05 };
      }
    },
  };
  const warnings = [];
  const scope = {
    console: { warn: (message) => warnings.push(message) },
    AbortController,
    setTimeout,
    clearTimeout,
    // Reduced motion on; the device prefers dark, so a page with no data-u-theme gets the dark basemap.
    matchMedia: (query) => ({
      matches: !/prefers-color-scheme: light/.test(query),
      addEventListener() {},
      removeEventListener() {},
    }),
    // The chart colors are read from the legend swatch of each series; here each answers with its own name.
    getComputedStyle: (element) => ({ backgroundColor: `chart-${element.dataset.uSeries}` }),
    document: {
      documentElement: themeRoot,
      createElement: () => new Element(),
      createElementNS: (ns, name) => Object.assign(new Element(), { ns, name }),
    },
    ResizeObserver: class {
      observe() {}
      disconnect() {}
    },
    MutationObserver: class {
      constructor(fn) {
        this.fn = fn;
        observers.push(this);
      }
      observe() {}
      disconnect() {
        this.disconnected = true;
      }
    },
  };
  // The marker grammar comes with map-list.js, which the adapter needs loaded before it.
  vm.runInNewContext(behaviorSource("map-list"), scope);
  vm.runInNewContext(behaviorSource("maplibre"), scope);
  return {
    adapter: scope.UniformMapLibre,
    methods: scope.UniformMapList.adapterMethods,
    grammar: scope.UniformMapList.grammar,
    root: { closest: () => themeRoot, focus() {}, append() {}, parentElement: new Element() },
    M,
    maps,
    markers,
    themeRoot,
    observers,
    warnings,
  };
}
const records = [
  { id: "a", title: "Example", label: "$1", location: [41, -87] },
  { id: "b", title: "Missing", label: "$2", location: null },
];
test("default provider needs no key; theme/retry retain camera, filter and selection", () => {
  const h = harness(),
    states = [];
  const api = h.adapter.mount(h.root, { maplibre: h.M, records, onState: (state) => states.push(state) });
  try {
    assert.equal(h.maps[0].options.style, "https://tiles.openfreemap.org/styles/dark");
    assert.deepEqual(Array.from(h.markers[0].location), [-87, 41]);
    assert.equal(h.markers.length, 1);
    h.maps[0].fire("idle");
    assert.equal(states.at(-1), "ready");
    const readyCount = states.length;
    h.maps[0].fire("idle");
    assert.equal(states.length, readyCount, "later idle frames do not overwrite the controller state");
    api.select("a");
    assert.equal(h.markers[0].button.attrs["aria-pressed"], "true");
    h.themeRoot.dataset.uTheme = "light";
    h.observers[0].fn();
    assert.equal(h.maps[1].options.style, "https://tiles.openfreemap.org/styles/positron");
    assert.equal(h.maps[1].options.zoom, 7);
    assert.equal(h.markers[1].button.attrs["aria-pressed"], "true");
    h.maps[1].fire("error", { error: Error("offline") });
    assert.equal(states.at(-1), "error");
    api.filter(["b"]);
    api.reload();
    assert.equal(h.markers.at(-1).map, null);
    h.maps.at(-1).fire("idle");
    assert.equal(states.at(-1), "ready");
    const count = states.length;
    h.maps[0].fire("error", { error: Error("stale") });
    assert.equal(states.length, count);
  } finally {
    api.destroy();
  }
  assert.ok(h.maps.every((map) => map.removed));
  assert.ok(h.observers[0].disconnected);
});
test("lost tiles are counted, and the shared rule fails the provider before or after the map is ready", () => {
  const tile = { state: "loaded" };
  const lost = (map, n) => {
    for (let i = 0; i < n; i++)
      map.fire("error", { error: Error("tile 500"), sourceId: "openmaptiles", tile: {} });
  };
  const arrive = (map, n) => {
    for (let i = 0; i < n; i++) map.fire("sourcedata", { tile });
  };
  const mount = () => {
    const h = harness();
    const states = [];
    const api = h.adapter.mount(h.root, {
      maplibre: h.M,
      records,
      onState: (state, error) => states.push([state, error?.message]),
    });
    return { h, api, states, map: h.maps[0] };
  };
  // After ready: a few lost tiles among many loaded are ignored ...
  let t = mount();
  arrive(t.map, 12);
  t.map.fire("idle");
  assert.equal(t.states.at(-1)[0], "ready");
  lost(t.map, 2);
  assert.equal(t.states.at(-1)[0], "ready", "single source errors below the threshold are ignored");
  // ... and tile loss past the count (6 failures) fails it, with the error the map reported.
  lost(t.map, 4);
  assert.deepEqual(t.states.at(-1), ["error", "tile 500"]);
  t.api.destroy();
  // Before ready: one lost tile among loaded ones is ignored and the map still becomes ready ...
  t = mount();
  lost(t.map, 1);
  arrive(t.map, 5);
  t.map.fire("idle");
  assert.equal(t.states.at(-1)[0], "ready");
  t.api.destroy();
  // ... a view that settles with nothing loaded fails ...
  t = mount();
  lost(t.map, 1);
  t.map.fire("idle");
  assert.deepEqual(t.states.at(-1), ["error", "tile 500"]);
  t.api.destroy();
  // ... and an error that is not a lost tile (the style itself) is fatal before ready.
  t = mount();
  t.map.fire("error", { error: Error("style 404") });
  assert.deepEqual(t.states.at(-1), ["error", "style 404"]);
  t.api.destroy();
});
test("custom provider style and authentication hook are passed through without fallback requests", () => {
  const h = harness(),
    transformRequest = (url) => ({ url });
  const api = h.adapter.mount(h.root, {
    maplibre: h.M,
    records,
    provider: { style: "https://maps.example/style.json", transformRequest },
  });
  try {
    assert.equal(h.maps[0].options.style, "https://maps.example/style.json");
    assert.equal(h.maps[0].options.transformRequest, transformRequest);
    h.themeRoot.dataset.uTheme = "light";
    h.observers[0].fn();
    assert.equal(h.maps.length, 1);
    api.reload();
    assert.equal(h.maps[1].options.style, "https://maps.example/style.json");
  } finally {
    api.destroy();
  }
});
test("invalid provider and location configurations fail before requesting a map", () => {
  const h = harness();
  assert.throws(() => h.adapter.mount(h.root, { maplibre: h.M, records, provider: {} }), /Provider/);
  assert.throws(
    () => h.adapter.mount(h.root, { maplibre: h.M, records: [{ ...records[0], location: [100, 0] }] }),
    /latitude/,
  );
  assert.equal(h.maps.length, 0);
});

test("clustering joins overlapping marker areas, splits separated points and is order independent", () => {
  const h = harness();
  const points = [
    { id: "a", x: 0, y: 0 },
    { id: "b", x: 100, y: 0 },
    { id: "c", x: 200, y: 0 },
    { id: "d", x: 700, y: 0 },
  ];
  const memberships = (input) =>
    Array.from(h.grammar.clusterPoints(input), (group) =>
      Array.from(group, (point) => point.id)
        .sort()
        .join(","),
    ).sort();
  assert.deepEqual(memberships(points), ["a,b,c", "d"]);
  assert.deepEqual(memberships([...points].reverse()), memberships(points));
  assert.equal(
    h.grammar.clusterPoints([
      { x: 0, y: 0 },
      { x: 0, y: 60 },
    ]).length,
    2,
  );
});
test("same-location group opens member choices and filtering recalculates counts", () => {
  const h = harness(),
    selected = [];
  const items = [records[0], { ...records[0], id: "c", title: "Second" }, records[1]];
  const api = h.adapter.mount(h.root, { maplibre: h.M, records: items, onSelect: (id) => selected.push(id) });
  try {
    const cluster = h.markers[0];
    assert.equal(cluster.button.textContent, "2");
    api.select("c");
    assert.equal(cluster.button.attrs["aria-pressed"], "true");
    cluster.button.dispatchEvent(new Event("click"));
    const dialog = h.root.parentElement.children[0];
    assert.equal(dialog.open, true);
    dialog.children[2].children[1].dispatchEvent(new Event("click"));
    assert.deepEqual(selected, ["c"]);
    api.filter(["a", "b"]);
    assert.equal(cluster.map, null);
    assert.equal(h.markers.at(-1).button.textContent, "$1");
  } finally {
    api.destroy();
  }
});

test("separated cluster fits every member inside the canvas with marker padding; clustering can be disabled", () => {
  const items = [
    records[0],
    { ...records[0], id: "c", location: [41.1, -87.1] },
    { ...records[0], id: "d", location: [41.2, -87.2] },
  ];
  const h = harness();
  const api = h.adapter.mount(h.root, { maplibre: h.M, records: items });
  try {
    assert.equal(h.markers.length, 1);
    h.maps[0].getBearing = () => 23;
    h.maps[0].getPitch = () => 12;
    h.markers[0].button.dispatchEvent(new Event("click"));
    const { padding, maxZoom, duration } = h.maps[0].fitOptions;
    assert.deepEqual(
      Array.from(h.maps[0].bounds.points, (point) => Array.from(point)),
      [
        [-87, 41],
        [-87.1, 41.1],
        [-87.2, 41.2],
      ],
    );
    assert.deepEqual({ ...padding }, { top: 42, bottom: 42, left: 74, right: 74 });
    assert.ok(padding.left > h.grammar.width / 2 && padding.top > h.grammar.height / 2);
    assert.equal(maxZoom, h.maps[0].getMaxZoom());
    assert.equal(duration, 0);
    assert.equal(h.maps[0].fitOptions.bearing, 23);
    assert.equal(h.maps[0].fitOptions.pitch, 12);
    assert.equal(h.maps[0].easeOptions, undefined, "cluster framing must not use a fixed center/zoom");
    assert.equal(h.root.parentElement.children.length, 0);
  } finally {
    api.destroy();
  }
  const other = harness();
  const unclustered = other.adapter.mount(other.root, {
    maplibre: other.M,
    records: items,
    clustering: false,
  });
  try {
    assert.equal(other.markers.length, 3);
  } finally {
    unclustered.destroy();
  }
});

test("a separated group at maximum zoom offers accessible member choices", () => {
  const h = harness();
  const items = [records[0], { ...records[0], id: "c", title: "Second", location: [41.1, -87.1] }];
  const api = h.adapter.mount(h.root, { maplibre: h.M, records: items });
  try {
    h.maps[0].getZoom = () => 22;
    h.markers[0].button.dispatchEvent(new Event("click"));
    const dialog = h.root.parentElement.children[0];
    assert.equal(dialog.open, true);
    assert.ok(dialog.attrs["aria-label"]);
    assert.equal(dialog.children[2].children.length, 2);
    assert.equal(h.maps[0].easeOptions, undefined);
  } finally {
    api.destroy();
  }
});

test("selecting a record without coordinates clears marker selection without moving the camera", () => {
  const h = harness();
  const api = h.adapter.mount(h.root, { maplibre: h.M, records });
  try {
    api.select("a");
    const previousFlight = h.maps[0].flyOptions;
    assert.equal(h.markers[0].button.attrs["aria-pressed"], "true");
    api.select("b");
    assert.equal(h.maps[0].flyOptions, previousFlight);
    assert.equal(h.markers[0].button.attrs["aria-pressed"], "false");
    assert.equal(h.markers.length, 1);
  } finally {
    api.destroy();
  }
});
test("controls are DOM nodes: svg icon in the fit button, attribution as real links", () => {
  const h = harness();
  const api = h.adapter.mount(h.root, { maplibre: h.M, records });
  try {
    const [attribution, zoom] = h.maps[0].controls;
    assert.equal(attribution.position, "bottom-right");
    const links = attribution.element.children[0].children.filter((node) => node.href);
    assert.deepEqual(
      links.map((link) => link.textContent),
      ["OpenFreeMap", "\u00a9 OpenMapTiles", "\u00a9 OpenStreetMap contributors"],
    );
    assert.ok(links.every((link) => link.rel === "noopener noreferrer" && link.href.startsWith("https://")));
    const fit = zoom.element.children[0];
    assert.equal(fit.children[0].ns, "http://www.w3.org/2000/svg");
    assert.equal(fit.children[0].children[0].attrs.d.startsWith("M4 14"), true);
    // Zoom in and out are icons too, so every control in the stack is one icon-only button.
    assert.equal(zoom.element.children[1].children[0].children[0].attrs.d, "M12 5v14M5 12h14");
    assert.equal(zoom.element.children[1].className, "u-icon-button");
  } finally {
    api.destroy();
  }
});
test("a provider's explicit attribution wins, renders as text, and only http(s) hrefs become links", () => {
  const h = harness();
  const api = h.adapter.mount(h.root, {
    maplibre: h.M,
    records,
    provider: {
      style: "https://maps.example/s.json",
      attribution: [
        { text: "<img src=x onerror=1>", href: "javascript:alert(1)" },
        { text: "Real", href: "https://example.com/c" },
      ],
    },
  });
  try {
    h.maps[0].styleSpec = {
      sources: { a: { attribution: "<a href='https://ignored.example'>Ignored</a>" } },
    };
    h.maps[0].fire("styledata");
    const inner = h.maps[0].controls[0].element.children[0];
    assert.equal(inner.children[0], "<img src=x onerror=1>");
    assert.equal(inner.children[2].href, "https://example.com/c");
    assert.equal(inner.children.length, 3);
  } finally {
    api.destroy();
  }
});
test("without explicit attribution the control follows the style's sources and updates on style change", () => {
  const h = harness();
  const api = h.adapter.mount(h.root, {
    maplibre: h.M,
    records,
    provider: { style: "https://maps.example/s.json" },
  });
  try {
    const element = h.maps[0].controls[0].element;
    const inner = element.children[0];
    assert.equal(element.hidden, true, "nothing to show until the style declares credits");
    h.maps[0].fire("load");
    assert.equal(h.warnings.length, 1, "a style without credits is reported, never dropped silently");
    assert.match(h.warnings[0], /provider\.attribution/);
    h.maps[0].styleSpec = {
      sources: {
        a: { attribution: '<a href="https://www.openstreetmap.org/copyright">&copy; OpenStreetMap</a>' },
        b: {
          attribution: '<a href="https://www.openstreetmap.org/copyright">&copy; OpenStreetMap</a> | Tiles',
        },
        c: {},
      },
    };
    h.maps[0].fire("styledata");
    assert.equal(element.hidden, false);
    assert.deepEqual(
      inner.children.map((node) => node.textContent ?? node),
      ["\u00a9 OpenStreetMap", " | ", "| Tiles"],
    );
    assert.equal(inner.children[0].href, "https://www.openstreetmap.org/copyright");
    h.maps[0].styleSpec = { sources: { a: { attribution: "Other" } } };
    h.maps[0].fire("sourcedata");
    assert.deepEqual(inner.children, ["Other"]);
  } finally {
    api.destroy();
  }
});
test("credits parse from style HTML without a parser: text, safe links, everything else dropped", () => {
  const { creditsFromHtml } = harness().adapter;
  const plain = (value) => JSON.parse(JSON.stringify(value));
  assert.deepEqual(
    plain(
      creditsFromHtml(
        '<a href="https://openfreemap.org" target="_blank">OpenFreeMap</a> <a href="https://www.openmaptiles.org/" target="_blank">&copy; OpenMapTiles</a> Data from <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      ),
    ),
    [
      { text: "OpenFreeMap", href: "https://openfreemap.org" },
      { text: "\u00a9 OpenMapTiles", href: "https://www.openmaptiles.org/" },
      { text: "Data from" },
      { text: "OpenStreetMap", href: "https://www.openstreetmap.org/copyright" },
    ],
  );
  assert.deepEqual(plain(creditsFromHtml("&copy; <b>Bold</b> &amp; &#169; &#x41; &bogus; &#0;")), [
    { text: "\u00a9 Bold & \u00a9 A &bogus; &#0;" },
  ]);
  const hostile = [
    ["<script>alert(1)</script>Safe", [{ text: "Safe" }]],
    ["<style>a{}</style>Safe", [{ text: "Safe" }]],
    ['<a href="javascript:alert(1)">Click</a>', [{ text: "Click" }]],
    ['<a href=" JaVaScRiPt:alert(1)">Click</a>', [{ text: "Click" }]],
    ['<a href="data:text/html,x">Click</a>', [{ text: "Click" }]],
    ["<a href=https://unquoted.example>Click</a>", [{ text: "Click" }]],
    [
      '<a onclick="alert(1)" href="https://ok.example" onmouseover=x>Go</a>',
      [{ text: "Go", href: "https://ok.example" }],
    ],
    ["<img src=x onerror=alert(1)>Text", [{ text: "Text" }]],
    ['Before <b onclick="x"', [{ text: "Before" }]],
    ['<a href="https://ok.example">Unclosed', [{ text: "Unclosed" }]],
    ["&lt;script&gt;alert(1)&lt;/script&gt;", [{ text: "<script>alert(1)</script>" }]],
    ["", []],
  ];
  for (const [input, expected] of hostile) assert.deepEqual(plain(creditsFromHtml(input)), expected, input);
});

test("MapLibre sits behind the adapter interface", () => {
  const h = harness();
  const api = h.adapter.mount(h.root, { maplibre: h.M, records });
  try {
    assert.equal(h.adapter.id, "maplibre");
    assert.deepEqual(
      Array.from(h.methods).filter((name) => typeof api[name] !== "function"),
      [],
    );
  } finally {
    api.destroy();
  }
});

const layers = [
  {
    id: "parks",
    label: "Parks",
    series: 1,
    visible: true,
    data: { type: "FeatureCollection", features: [] },
  },
  {
    id: "transit",
    label: "Transit",
    series: 2,
    visible: false,
    data: { type: "FeatureCollection", features: [] },
  },
  { id: "late", label: "Late", series: 7, visible: true, data: { type: "Feature" } },
];
test("overlays are drawn in the chart roles, kept across reloads and toggled without redrawing", () => {
  const h = harness();
  const api = h.adapter.mount(h.root, { maplibre: h.M, records });
  try {
    api.setOverlays(layers);
    assert.equal(h.maps[0].layers.size, 0, "nothing is added before the style has loaded");
    h.maps[0].fire("load");
    const map = h.maps[0];
    const fill = (id) => map.layers.get(`u-overlay-${id}-fill`);
    assert.equal(fill("parks").paint["fill-color"], "chart-1");
    assert.equal(fill("transit").paint["fill-color"], "chart-2");
    assert.equal(
      fill("late").paint["fill-color"],
      "chart-other",
      "the sixth and later layers take the other role",
    );
    assert.equal(map.layers.get("u-overlay-parks-line").paint["line-dasharray"], undefined);
    assert.deepEqual(Array.from(map.layers.get("u-overlay-transit-line").paint["line-dasharray"]), [4, 3]);
    assert.equal(map.layers.get("u-overlay-parks-point").type, "circle");
    assert.equal(fill("parks").layout.visibility, "visible");
    assert.equal(fill("transit").layout.visibility, "none");
    api.setOverlayVisible("transit", true);
    assert.equal(map.layers.get("u-overlay-transit-point").layout.visibility, "visible");
    const count = map.layers.size;
    api.setOverlays(layers);
    assert.equal(map.layers.size, count, "redrawing replaces the layers instead of stacking them");
    api.reload();
    assert.equal(h.maps[1].layers.size, 0);
    h.maps[1].fire("load");
    assert.equal(
      h.maps[1].layers.get("u-overlay-transit-fill").layout.visibility,
      "visible",
      "the person's choice survives",
    );
  } finally {
    api.destroy();
  }
});
