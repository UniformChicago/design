// Loading timing: UniformInteractions.loading(region, work, options) runs work (a promise, or a function
// that returns one) and keeps the region honest while it waits:
//   - aria-busy="true" on the region at once, removed when the work settles;
//   - the indicator (options.indicator, else the region's [data-u-loading] element, written hidden) shows only
//     once the work has taken longer than options.delay (400 ms), so a fast answer shows no flash;
//   - a skeleton (an indicator that is or holds .u-skeleton) goes the moment the work settles; any other
//     indicator, a spinner or progress bar, stays at least options.minimum (500 ms) once shown, so it never
//     flickers;
//   - one status message (options.message, else the loading.busy string) is written to the region's
//     [role="status"] element (or options.status) when the indicator shows, at most once every 3 seconds per
//     element, so a screen reader hears it once, not on every request.
//   - when a skeleton was shown, the region (or options.arrive, an element) is marked data-u-arrive as the
//     indicator goes, so content the caller swaps in right after the promise resolves arrives with the
//     skeleton stylesheet's fade and rise. UniformInteractions.arrive(element) plays it by hand (it also
//     replays it); the mark is removed when the animation ends, or after a timeout.
// Resolves with the work's value (or rejects with its error) once the indicator is gone, so the caller puts
// the content in its place in the same moment.
strings({ "loading.busy": "Loading\u2026" });
const lastSaid = new WeakMap();
const arriving = new WeakMap();
// Removes data-u-arrive from element once no arrival animation is left running (or after a second, which
// also covers reduced motion, where nothing runs).
function settleArrival(element) {
  if (arriving.has(element)) return;
  let timer = 0;
  const clear = () => {
    root.clearTimeout(timer);
    element.removeEventListener("animationend", onEnd);
    element.removeEventListener("animationcancel", onEnd);
    arriving.delete(element);
    element.removeAttribute("data-u-arrive");
  };
  const onEnd = () => {
    const left = element
      .getAnimations?.({ subtree: true })
      .some((a) => a.animationName === "u-arrive" && a.playState !== "finished");
    if (!left) clear();
  };
  element.addEventListener("animationend", onEnd);
  element.addEventListener("animationcancel", onEnd);
  timer = root.setTimeout(clear, 1000);
  arriving.set(element, clear);
}
// Marks element data-u-arrive so its children arrive; calling it again replays the arrival. Under reduced
// motion nothing moves, so nothing is marked.
function arrive(element) {
  arriving.get(element)?.();
  element.removeAttribute("data-u-arrive");
  if (root.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
  void element.offsetWidth; // the old animation must be gone before the new one starts
  element.setAttribute("data-u-arrive", "");
  settleArrival(element);
}
api.arrive = arrive;
function loading(region, work, options = {}) {
  const indicator = options.indicator ?? region.querySelector("[data-u-loading]");
  const skeleton =
    !!indicator && (indicator.matches(".u-skeleton") || !!indicator.querySelector(".u-skeleton"));
  const status = options.status ?? region.querySelector('[role="status"]');
  const clock = () => root.performance.now();
  let shown = 0;
  region.setAttribute("aria-busy", "true");
  const timer = root.setTimeout(
    guard("loading", () => {
      shown = clock();
      if (indicator) indicator.hidden = false;
      if (status && !(shown - (lastSaid.get(status) ?? -Infinity) < 3000)) {
        status.textContent = options.message ?? translate(region, options)("loading.busy");
        lastSaid.set(status, shown);
      }
    }),
    options.delay ?? 400,
  );
  const finish = async () => {
    root.clearTimeout(timer);
    const left = shown && !skeleton ? (options.minimum ?? 500) - (clock() - shown) : 0;
    if (left > 0) await new Promise((done) => root.setTimeout(done, left));
    if (indicator) indicator.hidden = true;
    if (skeleton && shown) arrive(options.arrive ?? region);
    region.removeAttribute("aria-busy");
  };
  return Promise.resolve()
    .then(() => (typeof work === "function" ? work() : work))
    .then(
      async (value) => {
        await finish();
        return value;
      },
      async (error) => {
        await finish();
        throw error;
      },
    );
}
api.loading = loading;
// A loading indicator is decorative (the status message speaks for it): mount hides one from assistive
// technology when the markup forgot to.
register("loading", "[data-u-loading]:not([aria-hidden])", (indicator, { cleanups }) => {
  indicator.setAttribute("aria-hidden", "true");
  cleanups.push(() => indicator.removeAttribute("aria-hidden"));
});
// A button with data-u-arrive-replay="<id>" plays the arrival again on the element with that id.
register("arrive-replay", "[data-u-arrive-replay]", (button, { listen }) => {
  listen(button, "click", () => {
    const target = button.ownerDocument.getElementById(button.getAttribute("data-u-arrive-replay"));
    if (target) arrive(target);
  });
});
// An element written with data-u-arrive (content rendered on the server) loses the mark once it has played.
register("arrive", "[data-u-arrive]", (element) => settleArrival(element));
