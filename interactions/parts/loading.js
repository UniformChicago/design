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
// Resolves with the work's value (or rejects with its error) once the indicator is gone, so the caller puts
// the content in its place in the same moment.
strings({ "loading.busy": "Loading\u2026" });
const lastSaid = new WeakMap();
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
