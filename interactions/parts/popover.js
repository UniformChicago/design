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
function place(floating, anchor, tooltip) {
  if (anchored) {
    const name = anchor.style.getPropertyValue("anchor-name") || `--u-anchor-${++anchors}`;
    anchor.style.setProperty("anchor-name", name);
    floating.style.setProperty("position-anchor", name);
    return;
  }
  floating.dataset.uState = "placed";
  // Measured at the start edge, where it has the whole width: its size must not depend on where it was.
  floating.style.left = "0px";
  const a = anchor.getBoundingClientRect();
  const f = floating.getBoundingClientRect();
  const width = anchor.ownerDocument.documentElement.clientWidth;
  const height = root.innerHeight;
  const below = a.bottom + 4;
  const above = a.top - 4 - f.height;
  const fitsBelow = below + f.height <= height - 8;
  const fitsAbove = above >= 8;
  const top = tooltip ? (fitsAbove || !fitsBelow ? above : below) : fitsBelow || !fitsAbove ? below : above;
  const rtl = root.getComputedStyle(anchor).direction === "rtl";
  const left = tooltip ? a.left + (a.width - f.width) / 2 : rtl ? a.right - f.width : a.left;
  const clamp = (value, size, limit) => Math.max(8, Math.min(value, limit - 8 - size));
  floating.style.top = `${clamp(top, f.height, height)}px`;
  floating.style.left = `${clamp(left, f.width, width)}px`;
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
    const follow = () => opener && pop.matches(":popover-open") && place(pop, opener, false);
    // A first placement before it shows (its size is not known yet), so it never flashes at the browser's
    // default position; the toggle event refines it once it has a size.
    listen(pop, "beforetoggle", (event) => event.newState === "open" && opener && place(pop, opener, false));
    listen(pop, "toggle", (event) => (event.newState === "open" ? follow() : unplace(pop)));
    if (!anchored) {
      listen(root, "resize", follow);
      listen(root, "scroll", follow);
    }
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
