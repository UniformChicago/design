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

// Full-screen Gallery logic
const modal = document.getElementById("gallery-modal");
if (modal) {
  const modalImg = document.getElementById("gallery-image");
  const modalCaption = document.getElementById("gallery-caption");
  const closeBtn = modal.querySelector(".u-viewer__close");
  const prevBtn = modal.querySelector(".u-viewer__nav--prev");
  const nextBtn = modal.querySelector(".u-viewer__nav--next");
  const mobile = matchMedia("(max-width: 43.75em)");
  const photoList = document.createElement("div");
  photoList.className = "u-viewer__stack";
  modal.querySelector(".u-viewer__content").append(photoList);
  modalImg.draggable = false;
  document.querySelectorAll(".u-carousel img, .u-gallery__photos img").forEach((img) => {
    img.draggable = false;
  });
  let currentImages = [];
  let currentIndex = 0;

  // User-visible words, as catalog keys with English defaults (see dist/strings.js).
  const EN = {
    "example.photo": "Photo",
    "example.photoNumber": "Photo {number}",
    "example.sample": "{caption} · AI-generated sample",
  };
  globalThis.UniformStrings?.define(EN);
  const t = globalThis.UniformStrings
    ? globalThis.UniformStrings.translator(modal, { defaults: EN })
    : (key, values = {}) => EN[key].replace(/\{(\w+)\}/g, (_, name) => values[name] ?? "");

  const showImage = (index) => {
    if (!currentImages.length) return;
    currentIndex = index;
    const img = currentImages[currentIndex];
    modalImg.src = img.src;
    modalImg.alt = img.alt;

    const figcaption = img.closest("figure")?.querySelector("figcaption");
    modalCaption.textContent = t("example.sample", {
      caption: figcaption?.textContent || t("example.photo"),
    });

    prevBtn.disabled = currentIndex === 0;
    nextBtn.disabled = currentIndex === currentImages.length - 1;
  };

  document.addEventListener("click", (e) => {
    if (e.target.matches(".u-carousel img, .u-gallery__photos img")) {
      const figure = e.target.closest("figure");
      const gallery = figure.closest(".u-gallery") || figure.closest(".u-map-card");

      if (gallery) {
        currentImages = Array.from(gallery.querySelectorAll(".u-carousel img, .u-gallery__photos img"));
      } else {
        currentImages = [e.target];
      }

      currentIndex = currentImages.indexOf(e.target);
      showImage(currentIndex);
      photoList.replaceChildren(
        ...currentImages.map((source, index) => {
          const figure = document.createElement("figure");
          const image = document.createElement("img");
          image.src = source.src;
          image.alt = source.alt;
          image.draggable = false;
          const caption = document.createElement("figcaption");
          caption.textContent = t("example.sample", {
            caption:
              source.closest("figure")?.querySelector("figcaption")?.textContent ||
              t("example.photoNumber", { number: index + 1 }),
          });
          figure.append(image, caption);
          return figure;
        }),
      );
      modal.showModal();
      modal.scrollTop = 0;
    }
  });

  closeBtn.addEventListener("click", () => modal.close());
  modal.addEventListener("click", (e) => {
    if (e.target === modal || e.target === modal.querySelector(".u-viewer__content")) {
      modal.close();
    }
  });

  prevBtn.addEventListener("click", () => {
    if (currentIndex > 0) showImage(currentIndex - 1);
  });

  nextBtn.addEventListener("click", () => {
    if (currentIndex < currentImages.length - 1) showImage(currentIndex + 1);
  });

  // The arrow keys follow the reading direction: in right-to-left text the left arrow goes forward.
  const rtl = () => getComputedStyle(modal).direction === "rtl";
  const step = (direction) => {
    const target = currentIndex + direction;
    if (target >= 0 && target < currentImages.length) showImage(target);
  };
  document.addEventListener("keydown", (e) => {
    if (!modal.open || mobile.matches) return;
    const forward = rtl() ? "ArrowLeft" : "ArrowRight";
    const back = rtl() ? "ArrowRight" : "ArrowLeft";
    if (e.key === back) step(-1);
    if (e.key === forward) step(1);
  });

  function dismissWithMotion() {
    if (modal.dataset.uState === "dismissing") return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      modal.close();
      return;
    }
    const finish = (event) => {
      if (event && event.target !== modal.querySelector(".u-viewer__content")) return;
      clearTimeout(timer);
      modal.removeEventListener("animationend", finish);
      modal.close();
      delete modal.dataset.uState;
    };
    modal.addEventListener("animationend", finish);
    const timer = setTimeout(finish, 400);
    modal.dataset.uState = "dismissing";
  }
  let touchStartX = 0;
  let swipeStart;
  modal.addEventListener(
    "touchstart",
    (e) => {
      touchStartX = e.changedTouches[0].screenX;
      swipeStart =
        mobile.matches && modal.scrollTop <= 1 && e.touches.length === 1
          ? { x: e.touches[0].clientX, y: e.touches[0].clientY }
          : null;
    },
    { passive: true },
  );

  modal.addEventListener("touchcancel", () => {
    swipeStart = null;
  });
  modal.addEventListener(
    "touchend",
    (e) => {
      if (mobile.matches) {
        const end = e.changedTouches[0];
        if (swipeStart && end.clientY - swipeStart.y > 80 && Math.abs(end.clientX - swipeStart.x) < 50)
          dismissWithMotion();
        swipeStart = null;
        return;
      }
      const touchEndX = e.changedTouches[0].screenX;
      const diff = touchStartX - touchEndX;
      // A swipe toward the start of the line goes forward: left in left-to-right text, right in the other.
      const forwardSwipe = rtl() ? -diff : diff;
      if (forwardSwipe > 50) step(1);
      else if (forwardSwipe < -50) step(-1);
    },
    { passive: true },
  );
}
