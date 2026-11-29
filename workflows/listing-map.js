import * as maplibre from "../dist/vendor/maplibre/maplibre-gl.mjs";
maplibre.setWorkerUrl(
  new URL("../dist/vendor/maplibre/maplibre-gl-worker.mjs?v=6.13.0", import.meta.url).href,
);
const root = document.querySelector("[data-u-listing-map]");
if (root) {
  const state = document.querySelector("[data-u-location-state]");
  const connection = UniformMapLibre.mount(root, {
    maplibre,
    clustering: false,
    records: [
      {
        id: "demo-location",
        title: "Demonstration location",
        label: "Demo location",
        location: [Number(root.dataset.lat), Number(root.dataset.lng)],
      },
    ],
    onState(status) {
      root.dataset.uState = status;
      state.hidden = status === "ready";
      state.textContent =
        status === "error"
          ? "Map unavailable. This fictional sample has no verified street address."
          : "Loading map…";
    },
  });
  window.addEventListener("pagehide", () => connection.destroy(), { once: true });
}
