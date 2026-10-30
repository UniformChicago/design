// Toast: UniformInteractions.toast(message, options) shows a short notice in the page's one polite live
// region (.u-toaster, role="status"), added once if the page has none. It never moves focus. Options:
//   undo      a function: adds an Undo button (a real button) that calls it and closes the toast
//   action    { label, run }: any other one button
//   placement where the stack sits in the window: bottom-center (the default), bottom-start, bottom-end,
//             top-start, top-center or top-end, or data-u-toast-placement on the region. A top placement
//             stays below a sticky header (.u-shell-header, or the px length --u-overlay-offset-block-start)
//   near      only with placement "near", an opt-in: from 40em the toasts appear next to that element,
//             below it or above it, inside the viewport and below a sticky header; on a phone they sit
//             bottom-center (an element with no box counts as absent: its nearest visible ancestor stands in)
//   onclose   a function called when the toast leaves, however it left
//   timeout   milliseconds before it leaves (default 6000); a toast with a button stays until it is
//             dismissed (default 0), so a keyboard user can always reach its Undo
// The time stops while the pointer is over the region or focus is in it, and starts again in full after.
// At most three toasts show; a fourth sends the oldest away. While a modal dialog is open the region moves
// into it (the rest of the page is inert), and back to the page when it closes. Returns { close }.
strings({ "toast.undo": "Undo", "toast.close": "Dismiss" });
const toasts = [];
let placedNear = null;
// The whole stack next to the element that acted: below it if it fits, else above it, else as low as it fits.
const shown = (element) => !!element.getClientRects().length;
// The element to line up with: the one that acted, else its nearest ancestor that has a box.
function anchorOf(near) {
  for (let node = near; node; node = node.parentElement) if (node.isConnected && shown(node)) return node;
  return null;
}
// The top of the room the stack may use: 16px in, and below a sticky or fixed header that is on screen.
function floor(region) {
  const doc = region.ownerDocument;
  let top = 0;
  for (const bar of doc.querySelectorAll(".u-shell-header")) {
    const position = root.getComputedStyle(bar).position;
    if (position === "sticky" || position === "fixed")
      top = Math.max(top, bar.getBoundingClientRect().bottom);
  }
  const offset = parseFloat(root.getComputedStyle(region).getPropertyValue("--u-overlay-offset-block-start"));
  return Math.max(16, top + 8, offset + 8 || 0);
}
const FOCUSABLE = "a[href],button,input,select,textarea,summary,[tabindex]";
function place(region) {
  const doc = region.ownerDocument;
  const near = anchorOf(placedNear);
  if (!near || !root.matchMedia?.("(min-width: 40em)").matches) {
    delete region.dataset.uState;
    region.style.removeProperty("top");
    region.style.removeProperty("left");
    if (region.dataset.uToastPlacement?.startsWith("top-")) region.style.top = `${floor(region)}px`;
    return;
  }
  region.dataset.uState = "placed";
  const box = near.getBoundingClientRect();
  const height = root.visualViewport?.height ?? root.innerHeight;
  const width = Math.min(448, doc.documentElement.clientWidth - 32);
  const stack = region.getBoundingClientRect().height;
  const below = box.bottom + 8;
  const above = box.top - 8 - stack;
  const least = floor(region);
  const top = below + stack <= height - 16 ? below : above >= least ? above : height - 16 - stack;
  region.style.top = `${Math.max(least, top)}px`;
  // Lined up with the element's inline start, kept 16px inside the viewport.
  const start = root.getComputedStyle(near).direction === "rtl" ? box.right - width : box.left;
  region.style.left = `${Math.max(16, Math.min(start, doc.documentElement.clientWidth - 16 - width))}px`;
}
// The region lives in the open modal dialog, if there is one, so its buttons are not inert.
function host(region) {
  const doc = region.ownerDocument;
  const modal = [...doc.querySelectorAll("dialog[open]")].filter((d) => d.matches(":modal")).pop();
  const home = modal || doc.body;
  if (region.parentElement === home) return;
  home.append(region);
  if (modal)
    modal.addEventListener(
      "close",
      guard("toast", () => {
        doc.body.append(region);
        place(region);
      }),
      { once: true },
    );
}
function toaster(doc) {
  let region = doc.querySelector(".u-toaster");
  if (!region) {
    region = doc.createElement("div");
    region.className = "u-toaster";
    doc.body.append(region);
  }
  if (region.dataset.uReady == null) {
    region.setAttribute("role", "status");
    region.setAttribute("aria-live", "polite");
    const hold = (on) => () => toasts.forEach((item) => (on ? item.hold() : item.run()));
    for (const [event, on] of [
      ["pointerenter", true],
      ["pointerleave", false],
      ["focusin", true],
      ["focusout", false],
    ])
      region.addEventListener(event, guard("toast", hold(on)));
    // A stack placed next to an element follows it when the page scrolls or the window changes size.
    const follow = guard("toast", () => region.dataset.uState === "placed" && place(region));
    root.addEventListener("scroll", follow, { passive: true });
    root.addEventListener("resize", follow, { passive: true });
    region.dataset.uReady = "";
  }
  return region;
}
function toast(message, options = {}) {
  const near = options.near;
  const doc = near?.ownerDocument || root.document;
  // A live region added in this same moment may miss its first message, so a new one waits a beat.
  const fresh = !doc.querySelector(".u-toaster");
  const region = toaster(doc);
  const placements = [
    "bottom-start",
    "bottom-center",
    "bottom-end",
    "top-start",
    "top-center",
    "top-end",
    "near",
  ];
  const placement = options.placement ?? region.dataset.uToastPlacement ?? "bottom-center";
  if (!placements.includes(placement)) throw new TypeError("Invalid toast placement");
  region.dataset.uToastPlacement = placement;
  placedNear = placement === "near" ? near || null : null;
  const t = translate(near || region, options);
  const item = doc.createElement("div");
  item.className = "u-toast";
  const text = doc.createElement("p");
  text.className = "u-toast__message";
  text.textContent = String(message);
  item.append(text);
  const button = (label, className, run) => {
    const element = doc.createElement("button");
    element.type = "button";
    element.className = className === "u-toast__close" ? "u-icon-button u-toast__close" : className;
    element.addEventListener(
      "click",
      guard("toast", () => {
        close();
        run?.();
      }),
    );
    if (className === "u-toast__close") {
      element.setAttribute("aria-label", label);
      // A real icon, built from DOM nodes: the shared 20px, 2px-stroke cross of the icon button.
      const SVG = "http://www.w3.org/2000/svg";
      const icon = doc.createElementNS(SVG, "svg");
      const path = doc.createElementNS(SVG, "path");
      icon.setAttribute("viewBox", "0 0 24 24");
      icon.setAttribute("aria-hidden", "true");
      path.setAttribute("d", "M18 6L6 18M6 6l12 12");
      icon.append(path);
      element.append(icon);
    } else element.textContent = label;
    item.append(element);
  };
  const run = options.undo || options.action?.run;
  if (options.undo) button(t("toast.undo"), "u-button u-button--quiet", options.undo);
  else if (options.action)
    button(String(options.action.label), "u-button u-button--quiet", options.action.run);
  button(t("toast.close"), "u-toast__close");
  const wait = options.timeout ?? (run ? 0 : 6000);
  let timer = 0;
  const entry = {
    hold: () => root.clearTimeout(timer),
    run: () => {
      root.clearTimeout(timer);
      if (wait > 0) timer = root.setTimeout(guard("toast", close), wait);
    },
  };
  function close() {
    root.clearTimeout(timer);
    const at = toasts.indexOf(entry);
    if (at < 0) return;
    toasts.splice(at, 1);
    // Focus inside a leaving toast goes back to where the person acted, never to the page start.
    const focused = item.contains(doc.activeElement);
    item.remove();
    place(region);
    if (focused) {
      let back = near;
      while (back && !(shown(back) && back.matches(FOCUSABLE))) back = back.parentElement;
      (back || doc.body).focus?.({ preventScroll: true });
    }
    options.onclose?.();
  }
  entry.close = close;
  toasts.push(entry);
  while (toasts.length > 3) toasts[0].close();

  const show = () => {
    if (!toasts.includes(entry)) return;
    host(region);
    region.append(item);
    place(region);
    if (region.matches(":hover") || region.contains(doc.activeElement)) entry.hold();
    else entry.run();
  };
  if (fresh) root.setTimeout(guard("toast", show), 100);
  else show();
  return { close };
}
api.toast = toast;
register("toast", ".u-toaster", (region) => toaster(region.ownerDocument));
