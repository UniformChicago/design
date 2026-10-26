// Image hotspots: each .u-hotspots__item of a [data-u-hotspots] figure with data-u-x and data-u-y (percent
// of the image's width and height) gets a numbered marker button on the image. A marker opens the point's
// detail (its label and detail, copied from the list) in a card placed beside it, right after the marker in
// the tab order; Escape or the card's close button closes it and returns focus to the marker, and a press
// outside closes it; it is placed again whenever the plan changes size. The list stays as the legend, and the open point is marked there with aria-current.
// Without the script the list beneath the image is the whole content. Positions are set through the CSSOM,
// which a strict CSP allows; the image never mirrors, so neither do the points.
strings({
  "hotspots.marker": "{label}, point {number}",
  "hotspots.close": "Close",
});
let cards = 0;
register("hotspots", "[data-u-hotspots]", (figure, { options, listen, cleanups }) => {
  const media = figure.querySelector(".u-hotspots__media");
  const doc = figure.ownerDocument;
  const within = (value) => value !== "" && Number(value) >= 0 && Number(value) <= 100;
  const items = [...figure.querySelectorAll(".u-hotspots__item")].filter(
    (item) => within(item.dataset.uX ?? "") && within(item.dataset.uY ?? ""),
  );
  if (!media || !items.length) return;
  // Reading order is visual order: top to bottom in bands of 10% of the height, then left to right. The
  // legend follows it, so the numbers, the tab order and the list agree; dispose puts the list back.
  const written = [...figure.querySelectorAll(".u-hotspots__item")];
  const band = (item) => Math.floor(Number(item.dataset.uY) / 10);
  items.sort((a, b) => band(a) - band(b) || Number(a.dataset.uX) - Number(b.dataset.uX));
  const slots = items.map((item) => item.parentNode);
  const inList = items.length === written.length && slots.every((parent) => parent === slots[0]);
  if (inList) slots[0].append(...items);
  const t = translate(figure, options);
  const card = doc.createElement("div");
  card.className = "u-hotspots__card";
  card.id = `u-hotspots-card-${++cards}`;
  card.hidden = true;
  const close = doc.createElement("button");
  close.type = "button";
  close.className = "u-icon-button u-hotspots__close";
  close.setAttribute("aria-label", t("hotspots.close"));
  const svg = doc.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "2");
  svg.setAttribute("aria-hidden", "true");
  const path = doc.createElementNS("http://www.w3.org/2000/svg", "path");
  path.setAttribute("d", "M18 6L6 18M6 6l12 12");
  svg.append(path);
  close.append(svg);
  let open = null;
  const place = () => {
    if (!open) return;
    const gap = 22;
    const edge = 8;
    const x = open.offsetLeft;
    const y = open.offsetTop;
    const width = card.offsetWidth;
    const height = card.offsetHeight;
    const left = Math.max(edge, Math.min(x - width / 2, media.clientWidth - width - edge));
    let top = y + gap;
    if (top + height > media.clientHeight - edge && y - gap - height >= edge) top = y - gap - height;
    card.style.left = `${left}px`;
    card.style.top = `${top}px`;
  };
  const hide = (focus) => {
    if (!open) return;
    const marker = open;
    open = null;
    marker.setAttribute("aria-expanded", "false");
    items[markers.indexOf(marker)].removeAttribute("aria-current");
    card.hidden = true;
    if (focus) marker.focus();
  };
  const show = (marker, item) => {
    hide(false);
    open = marker;
    const copies = [...item.querySelectorAll(".u-hotspots__label, .u-hotspots__detail")].map((node) => {
      const copy = node.cloneNode(true);
      copy.removeAttribute("id");
      copy.querySelectorAll("[id]").forEach((inner) => inner.removeAttribute("id"));
      return copy;
    });
    card.replaceChildren(...copies, close);
    marker.after(card);
    card.hidden = false;
    marker.setAttribute("aria-expanded", "true");
    item.setAttribute("aria-current", "true");
    place();
  };
  const markers = items.map((item, at) => {
    const label = item.querySelector(".u-hotspots__label")?.textContent.trim() || "";
    const marker = doc.createElement("button");
    marker.type = "button";
    marker.className = "u-hotspots__marker";
    marker.textContent = (at + 1).toLocaleString(t.locale);
    marker.setAttribute("aria-label", t("hotspots.marker", { label, number: at + 1 }));
    marker.setAttribute("aria-expanded", "false");
    marker.setAttribute("aria-controls", card.id);
    // lint-allow physical: a point on the image is a physical position
    marker.style.left = `${Number(item.dataset.uX)}%`;
    marker.style.top = `${Number(item.dataset.uY)}%`;
    media.append(marker);
    listen(marker, "click", () => (open === marker ? hide(false) : show(marker, item)));
    return marker;
  });
  listen(close, "click", () => hide(true));
  // On the document: Safari does not focus a button it clicks, so the key may come from the page itself.
  listen(doc, "keydown", (event) => {
    if (event.key !== "Escape" || !open) return;
    event.preventDefault();
    hide(true);
  });
  listen(doc, "click", (event) => {
    if (open && !event.target.closest?.(".u-hotspots__marker, .u-hotspots__card")) hide(false);
  });
  // The card follows its marker whenever the plan's box changes size (a window resize, a container that
  // narrows, a panel that opens); without ResizeObserver, a window resize.
  const resized = root.ResizeObserver ? new root.ResizeObserver(guard("hotspots", place)) : null;
  if (resized) resized.observe(media);
  else listen(root, "resize", place);
  cleanups.push(() => {
    resized?.disconnect();
    hide(false);
    if (inList) slots[0].append(...written);
    markers.forEach((marker) => marker.remove());
    card.remove();
  });
  figure.dataset.uReady = "";
});
