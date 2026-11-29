// Photo viewer. A gallery or carousel marked data-u-viewer="<dialog id>" opens its photos in that
// dialog.u-viewer: each photo is a link to its full-size file (so without script the link opens the file),
// and the script turns the click into the viewer at that photo, with the photo's alt text, its caption and
// its room (the u-gallery__group it sits in). UniformInteractions.openViewer(dialog, photos, { index,
// opener }) opens the same viewer from data: photos are { src, alt, caption, group, width, height }.
// Wider screens show one photo: previous and next buttons, the arrow keys (mirrored in right-to-left text),
// Home and End, and a sideways finger drag that the photo follows. Phones show a sheet of every photo,
// grouped by room, on CSS scroll snap: the browser's own scroll physics drag it, coast it and spring it
// back, and the script only places it and closes it once it has settled on the dismissed position. The
// count ("3 of 12") and its live announcement come from the string catalog; closing returns focus to the
// photo that opened the viewer.
strings({
  "viewer.count": "{index} of {total}",
  "viewer.countGroup": "{group}, {index} of {total}",
  "viewer.caption": "{caption} \u00b7 {count}",
  "viewer.error": "This photo could not be loaded.",
});
const viewers = new WeakMap();
const PHONE = "(max-width: 43.75em)";
const matches = (query) => root.matchMedia(query).matches;
register("viewer", "dialog.u-viewer", (dialog, { options, listen, cleanups }) => {
  const panel = dialog.querySelector(".u-viewer__content");
  if (!panel || !root.MutationObserver) return;
  const t = translate(dialog, options);
  const doc = dialog.ownerDocument;
  const make = (tag, className) => {
    const element = doc.createElement(tag);
    if (className) element.className = className;
    return element;
  };
  const image = panel.querySelector(":scope > img");
  const caption = panel.querySelector(".u-viewer__caption");
  const prev = panel.querySelector(".u-viewer__nav--prev");
  const next = panel.querySelector(".u-viewer__nav--next");
  const close = panel.querySelector(".u-viewer__close");
  const authored = [prev?.hidden, next?.hidden];
  let photos = [];
  let index = 0;
  let opener = null;
  let stack = null;
  let count = null;
  let error = null;
  let armed = false;
  let timer;
  const added = [];
  const rtl = () => root.getComputedStyle(dialog).direction === "rtl";
  const counted = (photo, at) =>
    t(photo.group ? "viewer.countGroup" : "viewer.count", {
      group: photo.group,
      index: at + 1,
      total: photos.length,
    });
  const show = (at, from = 0) => {
    if (!photos.length || !image) return;
    index = Math.max(0, Math.min(photos.length - 1, at));
    const photo = photos[index];
    panel.dataset.uState = "loading";
    error.hidden = true;
    image.removeAttribute("srcset");
    image.alt = photo.alt || "";
    image.src = photo.src;
    if (image.complete && image.naturalWidth) delete panel.dataset.uState;
    if (caption) caption.textContent = photo.caption || "";
    count.textContent = photos.length > 1 ? counted(photo, index) : "";
    for (const [button, end] of [
      [prev, 0],
      [next, photos.length - 1],
    ])
      if (button) {
        button.hidden = photos.length < 2;
        // The end's button goes; focus on it moves to the other one rather than out of the dialog.
        if (index === end && doc.activeElement === button) (button === next ? prev : next)?.focus();
        button.disabled = index === end;
      }
    // A photo reached by a swipe or a key slides in from the side it came from.
    if (from && !matches("(prefers-reduced-motion: reduce)")) {
      image.dataset.uState = "dragging";
      image.style.transform = `translateX(${from * (rtl() ? -24 : 24)}%)`;
      image.style.opacity = "0";
      image.getBoundingClientRect();
      delete image.dataset.uState;
      image.style.transform = "";
      image.style.opacity = "";
    }
    for (const near of [index - 1, index + 1]) if (photos[near]) new root.Image().src = photos[near].src;
    dialog.dispatchEvent(
      new CustomEvent("uniform:viewer-change", {
        bubbles: true,
        detail: { index, total: photos.length },
      }),
    );
  };
  const step = (by) => {
    if (photos[index + by]) show(index + by, by);
  };
  // The phone sheet: every photo with its caption and count, each room a labelled group.
  const build = () => {
    stack?.remove();
    stack = make("div", "u-viewer__stack");
    let group = stack;
    let name = "";
    photos.forEach((photo, at) => {
      if ((photo.group || "") !== name) {
        name = photo.group || "";
        group = stack;
        if (name) {
          group = make("section", "u-viewer__group");
          const heading = make("h2", "u-viewer__heading");
          heading.id = `${dialog.id || "u-viewer"}-group-${at}`;
          heading.textContent = name;
          group.setAttribute("aria-labelledby", heading.id);
          group.append(heading);
          stack.append(group);
        }
      }
      const figure = make("figure");
      const img = make("img");
      img.src = photo.src;
      img.alt = photo.alt || "";
      img.draggable = false;
      img.decoding = "async";
      if (Math.abs(at - index) > 1) img.loading = "lazy";
      if (photo.width && photo.height) {
        img.width = photo.width;
        img.height = photo.height;
      }
      const text = make("figcaption");
      const of = t("viewer.count", { index: at + 1, total: photos.length });
      text.textContent = photo.caption ? t("viewer.caption", { caption: photo.caption, count: of }) : of;
      figure.append(img, text);
      group.append(figure);
    });
    panel.append(stack);
  };
  const open = (list, at = 0, from = null) => {
    photos = list.filter((photo) => photo && photo.src);
    if (!photos.length) return false;
    opener = from;
    index = Math.max(0, Math.min(photos.length - 1, at));
    build();
    show(index);
    if (dialog.open) place();
    else dialog.showModal();
    return true;
  };
  // Opened by a pointer (a tap or a click), however it was opened (a gallery, openViewer or the page's own
  // showModal), focus goes to the dialog itself, so no focus ring appears on the close control the finger
  // never touched; Tab then reaches the controls. Opened from the keyboard, the browser focuses the close
  // control as usual and its ring shows. focusVisible: false keeps WebKit from drawing a ring on the dialog
  // for a focus it would otherwise treat as keyboard focus.
  let pointer = false;
  let focusable = false;
  listen(doc, "pointerdown", () => (pointer = true));
  listen(doc, "keydown", () => (pointer = false));
  const opened = () => {
    if (!dialog.open) return;
    if (pointer) {
      if (!dialog.hasAttribute("tabindex")) {
        dialog.tabIndex = -1;
        focusable = true;
      }
      dialog.focus({ preventScroll: true, focusVisible: false });
    }
    place();
    root.requestAnimationFrame(guard("viewer", place));
  };
  // Phones: open the sheet at the photo that was chosen (under its room's heading when it is the room's
  // first), just below the bar with the handle: the photo's top edge, or the heading's text, sits at the
  // bar's bottom edge, so the handle has the same space below it as above it.
  const place = () => {
    if (!dialog.open || !matches(PHONE)) return;
    let target = stack?.querySelectorAll("figure")[index];
    if (target?.previousElementSibling?.matches(".u-viewer__heading")) target = target.previousElementSibling;
    // The sheet is on mandatory snap, which would pull it back to its top: the chosen photo becomes a snap
    // position of its own (data-u-state="start") until the viewer closes.
    if (target && index) target.dataset.uState = "start";
    // Near the end the sheet would stop at its scroll end and leave the chosen photo low on the screen: room
    // below the last photo lets any photo reach the bar (the sticky band with the handle and close).
    if (stack && target && index) {
      stack.style.paddingBlockEnd = "";
      const box = stack.getBoundingClientRect();
      const bar = box.top - panel.getBoundingClientRect().top;
      const room = Math.ceil(dialog.clientHeight - bar - (box.bottom - target.getBoundingClientRect().top));
      if (room > 0) stack.style.paddingBlockEnd = `${room}px`;
    }
    const inset = target?.matches(".u-viewer__heading")
      ? parseFloat(root.getComputedStyle(target).paddingTop)
      : 0;
    dialog.scrollTop = panel.offsetTop + (target && index ? target.offsetTop - stack.offsetTop + inset : 0);
    armed = true;
  };
  const settle = () => {
    if (!armed || !dialog.open || dialog.scrollTop > 1) return;
    armed = false;
    if (matches("(prefers-reduced-motion: reduce)")) return dialog.close();
    const finish = () => {
      clearTimeout(fallback);
      dialog.removeEventListener("animationend", finish);
      dialog.close();
      delete dialog.dataset.uState;
    };
    dialog.addEventListener("animationend", finish);
    const fallback = setTimeout(finish, 400);
    dialog.dataset.uState = "dismissing";
  };
  count = panel.querySelector(".u-viewer__count");
  if (!count) {
    count = make("div", "u-viewer__count");
    panel.append(count);
    added.push(count);
  }
  count.setAttribute("role", "status");
  error = make("div", "u-viewer__error");
  error.hidden = true;
  error.textContent = t("viewer.error");
  panel.append(error);
  added.push(error);
  const observer = new root.MutationObserver(guard("viewer", opened));
  observer.observe(dialog, { attributes: true, attributeFilter: ["open"] });
  listen(dialog, "scroll", () => {
    clearTimeout(timer);
    if (armed) timer = setTimeout(guard("viewer", settle), 120);
  });
  listen(dialog, "close", () => {
    armed = false;
    clearTimeout(timer);
    stack?.querySelector('[data-u-state="start"]')?.removeAttribute("data-u-state");
    if (opener?.isConnected) opener.focus();
    opener = null;
  });
  if (image) {
    image.draggable = false;
    listen(image, "load", () => delete panel.dataset.uState);
    listen(image, "error", () => {
      if (!image.getAttribute("src")) return;
      panel.dataset.uState = "error";
      error.hidden = false;
    });
  }
  if (prev) listen(prev, "click", () => step(-1));
  if (next) listen(next, "click", () => step(1));
  // The close control works without the dialog part too, with the same return value it would give.
  if (close)
    listen(close, "click", () => dialog.open && dialog.close(close.dataset.uDialogClose || "cancelled"));
  // A press on the glass around the photo closes it, as does a tap on the dimmed strip above the sheet.
  listen(dialog, "click", (event) => {
    if (event.target === dialog || (event.target === panel && !matches(PHONE))) dialog.close("cancelled");
  });
  // Keys on wider screens; on a phone the sheet scrolls with them instead.
  listen(dialog, "keydown", (event) => {
    if (photos.length < 2 || matches(PHONE) || event.altKey || event.ctrlKey || event.metaKey) return;
    const forward = rtl() ? "ArrowLeft" : "ArrowRight";
    const back = rtl() ? "ArrowRight" : "ArrowLeft";
    const to = { [forward]: index + 1, [back]: index - 1, Home: 0, End: photos.length - 1 }[event.key];
    if (to === undefined) return;
    event.preventDefault();
    if (photos[to] && to !== index) show(to, Math.sign(to - index));
  });
  // A sideways finger drag on the photo: it follows the finger with a transform, then either settles on
  // the next or previous photo or springs back. Mouse and keyboard keep the buttons and keys.
  let drag = null;
  if (image) {
    listen(image, "pointerdown", (event) => {
      if (event.pointerType === "mouse" || photos.length < 2 || matches(PHONE)) return;
      drag = { x: event.clientX, y: event.clientY, id: event.pointerId, dx: 0 };
      image.setPointerCapture?.(event.pointerId);
      image.dataset.uState = "dragging";
    });
    listen(image, "pointermove", (event) => {
      if (!drag || event.pointerId !== drag.id) return;
      drag.dx = event.clientX - drag.x;
      image.style.transform = `translateX(${drag.dx}px)`;
    });
    const release = (event) => {
      if (!drag || event.pointerId !== drag.id) return;
      const { dx } = drag;
      drag = null;
      delete image.dataset.uState;
      image.style.transform = "";
      const by = (dx < 0 ? 1 : -1) * (rtl() ? -1 : 1);
      if (Math.abs(dx) > Math.min(80, image.clientWidth / 4) && photos[index + by]) step(by);
    };
    listen(image, "pointerup", release);
    listen(image, "pointercancel", release);
  }
  viewers.set(dialog, open);
  cleanups.push(() => {
    observer.disconnect();
    clearTimeout(timer);
    viewers.delete(dialog);
    stack?.remove();
    added.forEach((element) => element.remove());
    count.removeAttribute("role");
    if (focusable) dialog.removeAttribute("tabindex");
    delete panel.dataset.uState;
    if (prev) prev.hidden = authored[0];
    if (next) next.hidden = authored[1];
  });
  dialog.dataset.uReady = "";
});
// The photo a link opens: the full-size file it points at, and the alt text, caption and room around it.
const photoOf = (link) => {
  const img = link.querySelector("img");
  const group = link.closest(".u-gallery__group");
  const label = group && link.ownerDocument.getElementById(group.getAttribute("aria-labelledby"));
  return {
    src: link.href,
    alt: img?.alt || "",
    caption: link.closest("figure")?.querySelector("figcaption")?.textContent.trim() || "",
    group: (label || group?.querySelector(".u-gallery__heading"))?.textContent.trim() || "",
    width: Number(img?.getAttribute("width")) || img?.naturalWidth,
    height: Number(img?.getAttribute("height")) || img?.naturalHeight,
  };
};
register("viewer", "[data-u-viewer]", (source, { listen }) => {
  listen(source, "click", (event) => {
    const link = event.target.closest?.("a[href]");
    if (!link?.querySelector("img") || event.defaultPrevented || event.button) return;
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const dialog = source.ownerDocument.getElementById(source.dataset.uViewer);
    const open = viewers.get(dialog);
    const links = [...source.querySelectorAll("a[href]")].filter((a) => a.querySelector("img"));
    if (!open || !open(links.map(photoOf), links.indexOf(link), link)) return;
    event.preventDefault();
  });
});
api.openViewer = (dialog, photos, { index = 0, opener = null } = {}) =>
  Boolean(viewers.get(dialog)?.(photos || [], index, opener));
