import * as maplibre from "../dist/vendor/maplibre/maplibre-gl.mjs";
import "../dist/format.js";
maplibre.setWorkerUrl(
  new URL("../dist/vendor/maplibre/maplibre-gl-worker.mjs?v=6.13.0", import.meta.url).href,
);
(() => {
  const root = document.querySelector("[data-u-map-list]");
  // The records come from the cards: their title, price text, numeric price (data-price) and location.
  const records = UniformMapList.readRecords(root).map((record) => ({ ...record, currency: "USD" }));
  const connection = UniformMapList.connect(root, {
    maplibre,
    records,
    // Omit provider for OpenFreeMap. Consumers can supply their own style URLs
    // and transformRequest for a compatible paid or self-hosted service.
  });
  window.addEventListener("pagehide", () => connection.destroy(), { once: true });
})();
