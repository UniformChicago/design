// The home's live products: one frame showing the chosen product at the chosen screen size, scaled to fit the
// column, in the chosen brand and in this page's light or dark setting. Without this script the frame shows
// the home search at the column's width, and the controls stay hidden.
const controls = document.querySelector("[data-h-controls]");
const box = document.querySelector("[data-h-frame]");
const frame = box?.querySelector("iframe");
const SIZES = { phone: [390, 780], tablet: [768, 900], desktop: [1280, 820] };

if (controls && frame) {
  controls.hidden = false;
  const chosen = (name) => controls.querySelector(`input[name="${name}"]:checked`);
  const dark = matchMedia("(prefers-color-scheme: dark)");
  const theme = () => document.documentElement.dataset.uTheme || (dark.matches ? "dark" : "light");

  // A narrow column starts on the phone size, so the product is readable where the reader is.
  if (box.parentElement.clientWidth < SIZES.tablet[0]) {
    const phone = controls.querySelector('input[name="h-device"][value="phone"]');
    if (phone) phone.checked = true;
  }
  // The screen size, at most the column's width. A wide screen is as tall as the page it shows (within
  // bounds), so the frame never ends in empty space; a phone or tablet keeps its screen's height.
  const fit = () => {
    const device = chosen("h-device")?.value;
    const [width, screen] = SIZES[device] ?? SIZES.desktop;
    let height = screen;
    if (device === "desktop") {
      // The bottom of what the page draws (a frame's scrollHeight is never less than the frame itself).
      const body = frame.contentDocument?.body;
      const content =
        body && Math.ceil(Math.max(...[...body.children].map((el) => el.getBoundingClientRect().bottom)));
      if (content) height = Math.max(480, Math.min(screen, content));
    }
    const scale = Math.min(1, box.parentElement.clientWidth / width);
    box.style.setProperty("--h-w", `${width}px`);
    box.style.setProperty("--h-h", `${height}px`);
    box.style.setProperty("--h-scale", String(scale));
  };

  // The brand and the theme, inside the frame. The brand styles are generated from the theme builder's samples.
  const dress = () => {
    const doc = frame.contentDocument;
    if (!doc?.head || doc.location.href === "about:blank") return;
    if (!doc.getElementById("h-brands")) {
      const link = doc.createElement("link");
      link.id = "h-brands";
      link.rel = "stylesheet";
      link.href = new URL("home-brands.css", location.href).href;
      doc.head.append(link);
    }
    const root = doc.documentElement;
    root.dataset.uBrand = chosen("h-brand")?.value ?? "uniform";
    root.dataset.uThemePinned = "";
    root.dataset.uTheme = theme();
  };

  frame.addEventListener("load", () => {
    dress();
    fit();
  });
  controls.addEventListener("change", (event) => {
    if (event.target.name === "h-product") {
      frame.title = event.target.dataset.hTitle;
      frame.src = event.target.value;
    } else {
      fit();
      dress();
    }
  });
  new ResizeObserver(fit).observe(box.parentElement);
  new MutationObserver(dress).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-u-theme"],
  });
  dark.addEventListener("change", dress);
  fit();
  dress();
}
