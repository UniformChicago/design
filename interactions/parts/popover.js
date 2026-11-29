// Popovers and tooltips. The native popover attribute opens, closes and light-dismisses a .u-popover without
// a script; this part adds three things and nothing else:
//   placement   next to the element that opened it. With CSS anchor positioning the stylesheet places it and
//               the script only names the anchor; elsewhere the script measures and sets fixed coordinates
//               (through the CSS object model, so a strict CSP allows it) and follows scroll and resize.
//   a shim      iOS before 18.3 does not light-dismiss an auto popover on a tap outside it. Detected by
//               behavior, not by browser name: after a press that started and ended outside, a popover the
//               browser left open is closed here. Where light dismiss works it is already closed.
//   tooltips    a .u-tooltip named by a control's aria-describedby shows on hover (after a short pause) and on
//               keyboard focus, stays while the pointer is over it, and hides on Escape, blur or leave. Touch
//               never shows it: a tooltip is never the only place for something a person needs.
const anchored = !!root.CSS?.supports?.("position-area: block-end");
let anchors = 0;
const unplace = (floating) => {
  delete floating.dataset.uState;
  for (const name of ["top", "left", "position-anchor"]) floating.style.removeProperty(name);
};
// Below the anchor (above for a tooltip), flipped when it would leave the viewport, kept 8px inside it.
// UniformInteractions.place(floating, anchor, tooltip, options) is shared with the combobox, the image hotspots
// and the context menu. The anchor is an element, or a point { x, y, gap } (a pointer position, gap clear of a
// finger held down): the box then opens below and beside the point and flips to the other side where there is
// no room. options: measured (skip CSS anchor positioning for an element that has no anchored rule of its own,
// such as a context menu), within (a positioned element the floating box is absolute in: coordinates are its own, and
// CSS anchor positioning is not used), contain (keep it inside `within` instead of the viewport), gap and
// edge (px), center (line up on the anchor's middle), across: false (leave the inline axis to the stylesheet)
// and fit (cap the block size to the room on the side chosen, above when that has more room).
function place(floating, anchor, tooltip, options = {}) {
  const { within, contain, edge = 8, center = tooltip, across = true, fit, measured } = options;
  const point = typeof anchor.getBoundingClientRect !== "function";
  const gap = point ? 0 : (options.gap ?? 4);
  if (anchored && !within && !point && !measured) {
    const name = anchor.style.getPropertyValue("anchor-name") || `--u-anchor-${++anchors}`;
    anchor.style.setProperty("anchor-name", name);
    floating.style.setProperty("position-anchor", name);
    return;
  }
  if (!within) {
    floating.dataset.uState = "placed";
    // Measured at the start edge, where it has the whole width: its size must not depend on where it was.
    floating.style.left = "0px";
    if (point || measured) {
      floating.style.top = "0px";
      floating.style.removeProperty("position-anchor");
    }
  }
  if (fit) floating.style.maxBlockSize = "";
  const a = point
    ? {
        left: anchor.x,
        right: anchor.x,
        top: anchor.y - (anchor.gap || 0),
        bottom: anchor.y + (anchor.gap || 0),
      }
    : anchor.getBoundingClientRect();
  const f = floating.getBoundingClientRect();
  const origin = within?.getBoundingClientRect();
  const view = fit && root.visualViewport;
  const page = floating.ownerDocument.documentElement;
  const [dx, dy] = origin ? [origin.left + within.clientLeft, origin.top + within.clientTop] : [0, 0];
  const headerFloor = within
    ? 0
    : Math.max(
        0,
        ...[...floating.ownerDocument.querySelectorAll(".u-shell-header")].map((bar) => {
          const position = root.getComputedStyle(bar).position;
          return position === "sticky" || position === "fixed" ? bar.getBoundingClientRect().bottom : 0;
        }),
      );
  const [x0, y0, x1, y1] =
    contain && origin
      ? [dx, dy, dx + within.clientWidth, dy + within.clientHeight]
      : [
          0,
          Math.max(headerFloor, view ? view.offsetTop : 0),
          page.clientWidth,
          view ? view.offsetTop + view.height : root.innerHeight,
        ];
  const clamp = (value, size, low, high) => Math.max(low + edge, Math.min(value, high - edge - size));
  let height = f.height;
  let top;
  if (fit) {
    const room = [y1 - a.bottom - gap - edge, a.top - y0 - gap - edge];
    const up = f.height > room[0] && room[1] > room[0];
    const cap = up ? room[1] : Math.max(room[0], 120);
    floating.style.maxBlockSize = `${cap}px`;
    height = Math.min(f.height, cap);
    top = up ? a.top - gap - height : a.bottom + gap;
  } else {
    const below = a.bottom + gap;
    const above = a.top - gap - height;
    const fitsBelow = below + height <= y1 - edge;
    const fitsAbove = above >= y0 + edge;
    top = tooltip ? (fitsAbove || !fitsBelow ? above : below) : fitsBelow || !fitsAbove ? below : above;
  }
  const rtl = !point && root.getComputedStyle(anchor).direction === "rtl";
  // A point opens beside it, flipped to its other side when the box would run past the edge.
  const beside = a.left + f.width + edge <= x1 || a.left - f.width < edge ? a.left : a.left - f.width;
  const left = point ? beside : center ? a.left + (a.width - f.width) / 2 : rtl ? a.right - f.width : a.left;
  floating.style.top = `${clamp(top, height, y0, y1) - dy}px`;
  if (across) floating.style.left = `${clamp(left, f.width, x0, x1) - dx}px`;
}
api.place = place;
register(
  "popover",
  ".u-popover[popover][id]",
  (pop, { scope, listen, cleanups }) => {
    if (typeof pop.showPopover !== "function") return;
    const doc = pop.ownerDocument;
    const openers = [...scope.querySelectorAll(`[popovertarget="${CSS.escape(pop.id)}"]`)];
    let opener = openers[0];
    for (const button of openers) listen(button, "click", () => (opener = button));
    const follow = () => {
      if (!opener || !pop.matches(":popover-open")) return;
      const box = opener.getBoundingClientRect();
      const covered = [...doc.querySelectorAll(".u-shell-header")].some((header) => {
        const position = root.getComputedStyle(header).position;
        const edge = header.getBoundingClientRect().bottom;
        return (position === "sticky" || position === "fixed") && edge > 0 && box.top < edge;
      });
      if (covered || box.bottom <= 0 || box.top >= root.innerHeight) return pop.hidePopover();
      place(pop, opener, false, { gap: 8, measured: true });
    };
    // A first placement before it shows (its size is not known yet), so it never flashes at the browser's
    // default position; the toggle event refines it once it has a size.
    listen(
      pop,
      "beforetoggle",
      (event) => event.newState === "open" && opener && place(pop, opener, false, { gap: 8, measured: true }),
    );
    listen(pop, "toggle", (event) => (event.newState === "open" ? follow() : unplace(pop)));
    // Placed again once it has a size, before it paints (toggle can come a frame late).
    if (root.ResizeObserver) {
      const sized = new root.ResizeObserver(guard("popover", follow));
      sized.observe(pop);
      cleanups.push(() => sized.disconnect());
    }
    listen(root, "resize", follow);
    listen(doc, "scroll", follow, { capture: true, passive: true });
    const outside = (target) => !pop.contains(target) && !openers.some((button) => button.contains(target));
    let pressed = false;
    listen(doc, "pointerdown", (event) => (pressed = outside(event.target)));
    listen(doc, "pointerup", (event) => {
      if (pressed && outside(event.target) && pop.getAttribute("popover") !== "manual")
        root.setTimeout(
          guard("popover", () => pop.matches(":popover-open") && pop.hidePopover()),
          0,
        );
      pressed = false;
    });
    cleanups.push(() => {
      if (pop.matches(":popover-open")) pop.hidePopover();
      unplace(pop);
      delete pop.dataset.uReady;
    });
    pop.dataset.uReady = "";
  },
  unplace,
);
register("tooltip", ".u-tooltip[id]", (tip, { scope, listen, cleanups }) => {
  if (typeof tip.showPopover !== "function") return;
  const triggers = [...scope.querySelectorAll("[aria-describedby]")].filter((element) =>
    element.getAttribute("aria-describedby").split(/\s+/).includes(tip.id),
  );
  if (!triggers.length) return;
  const written = tip.getAttribute("popover");
  if (written === null) tip.setAttribute("popover", "manual");
  let timer;
  const open = () => tip.matches(":popover-open");
  const later = (fn, wait) => {
    root.clearTimeout(timer);
    timer = root.setTimeout(guard("tooltip", fn), wait);
  };
  const show = (trigger, wait) =>
    later(() => {
      if (!open()) tip.showPopover();
      place(tip, trigger, true);
    }, wait);
  const hide = (wait) =>
    later(() => {
      if (open()) tip.hidePopover();
      unplace(tip);
    }, wait);
  for (const trigger of triggers) {
    listen(trigger, "pointerenter", (event) => event.pointerType !== "touch" && show(trigger, 300));
    listen(trigger, "pointerleave", () => hide(100));
    listen(trigger, "focus", () => trigger.matches(":focus-visible") && show(trigger, 0));
    listen(trigger, "blur", () => hide(0));
  }
  // Hoverable: moving onto the tooltip keeps it (WCAG 1.4.13).
  listen(tip, "pointerenter", () => root.clearTimeout(timer));
  listen(tip, "pointerleave", () => hide(100));
  // Escape dismisses the tooltip first; a dialog around it stays open.
  listen(tip.ownerDocument, "keydown", (event) => {
    if (event.key !== "Escape" || !open()) return;
    event.preventDefault();
    event.stopPropagation();
    hide(0);
  });
  cleanups.push(() => {
    root.clearTimeout(timer);
    if (open()) tip.hidePopover();
    unplace(tip);
    if (written === null) tip.removeAttribute("popover");
    delete tip.dataset.uReady;
  });
  tip.dataset.uReady = "";
});
