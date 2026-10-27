import * as maplibre from "../dist/vendor/maplibre/maplibre-gl.mjs";
import "../dist/format.js";
maplibre.setWorkerUrl(
  new URL("../dist/vendor/maplibre/maplibre-gl-worker.mjs?v=6.13.0", import.meta.url).href,
);
(() => {
  const root = document.querySelector("[data-u-map-list]");
  // The prices on the cards are text in the page locale. Read each as a number so the markers can show a
  // compact price that never overstates, keeping the full value in the accessible label.
  const locale = UniformFormat.locale(root);
  const symbol = new Intl.NumberFormat(locale, { style: "currency", currency: "USD" })
    .formatToParts(0)
    .find((part) => part.type === "currency")?.value;
  const priceOf = (text) => {
    const parsed = UniformFormat.parseNumber(text, locale, "whole", symbol);
    return parsed.ok ? parsed.value : undefined;
  };
  const records = [...root.querySelectorAll("[data-u-record]")].map((card) => ({
    id: card.dataset.uRecord,
    title: card.querySelector("h2").textContent,
    label: card.querySelector("strong").textContent,
    price: priceOf(card.querySelector("strong").textContent),
    currency: "USD",
    location: card.hasAttribute("data-lat") ? [Number(card.dataset.lat), Number(card.dataset.lng)] : null,
  }));
  const connection = UniformMapList.connect(root, {
    maplibre,
    records,
    // Omit provider for OpenFreeMap. Consumers can supply their own style URLs
    // and transformRequest for a compatible paid or self-hosted service.
  });
  window.addEventListener("pagehide", () => connection.destroy(), { once: true });
})();
