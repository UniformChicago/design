// Tour embed: nothing from the tour's site loads until the person asks. The .u-tour__load link (marked
// data-u-tour="<embed URL>") opens the tour's own page without the script; with it, a plain click swaps in
// the tour's iframe in the same box, titled by data-u-tour-title (or tour.title), and moves focus into it.
// Only http and https embed URLs load. A modified click (new tab, new window) is left to the browser. While
// the frame loads the poster stays with a status line (tour.loading); offline, nothing loads and the line
// says so (tour.offline); a frame still loading after 20 seconds gets tour.slow, which points at the link.
// A successful load dispatches uniform:tour-load with { src }. Allow the tour's origin in frame-src.
strings({
  "tour.loading": "Loading the tour\u2026",
  "tour.offline": "You are offline. Connect to load the tour, or use the link below later.",
  "tour.slow": "The tour is taking a while. You can also open it with the link below.",
  "tour.title": "Tour",
});
register("tour", ".u-tour", (tour, { options, listen, cleanups }) => {
  const link = tour.querySelector("a[data-u-tour]");
  const frame = tour.querySelector(".u-tour__frame");
  if (!link || !frame) return;
  let url;
  try {
    url = new URL(link.dataset.uTour, link.baseURI);
  } catch {
    return;
  }
  if (!/^https?:$/.test(url.protocol)) return;
  const t = translate(tour, options);
  const doc = tour.ownerDocument;
  const status = doc.createElement("p");
  status.className = "u-tour__status";
  status.setAttribute("role", "status");
  frame.after(status);
  let iframe = null;
  let slow;
  const say = (state, key) => {
    if (state) tour.dataset.uState = state;
    else delete tour.dataset.uState;
    status.textContent = key ? t(key) : "";
  };
  listen(link, "click", (event) => {
    if (event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (iframe) return;
    if (root.navigator.onLine === false) return say("offline", "tour.offline");
    say("loading", "tour.loading");
    iframe = doc.createElement("iframe");
    iframe.title = link.dataset.uTourTitle || t("tour.title");
    iframe.allow = "fullscreen; xr-spatial-tracking; accelerometer; gyroscope";
    iframe.allowFullscreen = true;
    iframe.referrerPolicy = "strict-origin-when-cross-origin";
    iframe.addEventListener(
      "load",
      guard("tour", () => {
        clearTimeout(slow);
        say("", "");
        link.hidden = true;
        tour.dispatchEvent(
          new CustomEvent("uniform:tour-load", { bubbles: true, detail: { src: url.href } }),
        );
      }),
      { once: true },
    );
    iframe.src = url.href;
    frame.append(iframe);
    iframe.focus();
    slow = setTimeout(
      guard("tour", () => tour.dataset.uState === "loading" && say("loading", "tour.slow")),
      20000,
    );
  });
  listen(root, "online", () => tour.dataset.uState === "offline" && say("", ""));
  cleanups.push(() => {
    clearTimeout(slow);
    iframe?.remove();
    status.remove();
    link.hidden = false;
    delete tour.dataset.uState;
  });
  tour.dataset.uReady = "";
});
