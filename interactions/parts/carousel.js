// Carousel: a [data-u-carousel] with a .u-carousel__track of slides. Without the script the track swipes
// and scrolls on snap points by itself. The script shows the previous and next buttons and the count
// ("2 of 5", from the string catalog), names each slide (a figure) by its place and adds Home and End and the
// arrow keys on the track, which go to the next slide in the reading direction. The count is read from where
// the track is, whatever moved it (a finger, a button or a key), so it never names a slide that is not shown.
// Moves are smooth unless reduced motion is asked for.
strings({ "carousel.slide": "{index} of {total}" });
register("carousel", "[data-u-carousel]", (carousel, { options, listen, cleanups }) => {
  const track = carousel.querySelector(".u-carousel__track");
  const slides = track ? [...track.children] : [];
  if (!slides.length) return;
  const t = translate(carousel, options);
  const prev = carousel.querySelector(".u-carousel__nav--prev");
  const next = carousel.querySelector(".u-carousel__nav--next");
  const count = carousel.querySelector(".u-carousel__count");
  const shown = [prev, next, count].filter(Boolean);
  const total = slides.length;
  let index = 0;
  // A move under way: further presses step on from where it is going, not from where the track is now.
  let pending = null;
  let frame;
  let settle;
  const label = (at) => t("carousel.slide", { index: at + 1, total });
  const update = (at) => {
    index = at;
    if (count) count.textContent = label(at);
    if (prev) prev.setAttribute("aria-disabled", String(at === 0));
    if (next) next.setAttribute("aria-disabled", String(at === total - 1));
  };
  // The track is the slides' offset parent, so a slide's offsetLeft is the scroll position that shows it,
  // in left-to-right and right-to-left text alike.
  const go = (at) => {
    if (at < 0 || at >= total) return;
    const reduce = root.matchMedia("(prefers-reduced-motion: reduce)").matches;
    pending = at;
    clearTimeout(settle);
    settle = setTimeout(() => (pending = null), 1000);
    track.scrollTo({ left: slides[at].offsetLeft, behavior: reduce ? "auto" : "smooth" });
  };
  const from = () => pending ?? index;
  listen(track, "scroll", () => {
    root.cancelAnimationFrame(frame);
    frame = root.requestAnimationFrame(
      guard("carousel", () => {
        const at = Math.round(Math.abs(track.scrollLeft) / (track.clientWidth || 1));
        update(Math.max(0, Math.min(total - 1, at)));
        if (index === pending) pending = null;
      }),
    );
  });
  slides.forEach((slide, at) => slide.setAttribute("aria-label", label(at)));
  if (prev) listen(prev, "click", () => go(from() - 1));
  if (next) listen(next, "click", () => go(from() + 1));
  listen(track, "keydown", (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.target !== track) return;
    const rtl = root.getComputedStyle(track).direction === "rtl";
    const to = {
      [rtl ? "ArrowLeft" : "ArrowRight"]: from() + 1,
      [rtl ? "ArrowRight" : "ArrowLeft"]: from() - 1,
      Home: 0,
      End: total - 1,
    }[event.key];
    if (to === undefined) return;
    event.preventDefault();
    go(Math.max(0, Math.min(total - 1, to)));
  });
  if (count) count.setAttribute("aria-live", "polite");
  update(0);
  for (const element of shown) element.hidden = total < 2;
  cleanups.push(() => {
    root.cancelAnimationFrame(frame);
    clearTimeout(settle);
    for (const element of shown) element.hidden = true;
    for (const slide of slides) slide.removeAttribute("aria-label");
  });
  carousel.dataset.uReady = "";
});
