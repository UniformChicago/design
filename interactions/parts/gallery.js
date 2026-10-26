// Gallery: a photo that fails to load keeps its box and says so in words (gallery.error) in its place; the
// image stays for assistive technology, so its link keeps the alt text as its name. Carousels marked
// data-u-carousel get the same failed state. Opening photos full screen is the viewer part's
// (data-u-viewer). Without the script a failed photo shows the browser's broken-image look in the same box.
strings({ "gallery.error": "Photo unavailable" });
register("gallery", ".u-gallery, [data-u-carousel]", (gallery, { options, cleanups }) => {
  const t = translate(gallery, options);
  const notes = [];
  const fail = (img) => {
    const box = img.closest("figure");
    if (!box || !gallery.contains(box) || box.dataset.uState === "error") return;
    box.dataset.uState = "error";
    const note = gallery.ownerDocument.createElement("span");
    note.className = "u-gallery__error";
    note.textContent = t("gallery.error");
    box.append(note);
    notes.push([box, note]);
  };
  // Load errors do not bubble, so the gallery listens for them on the way down.
  const onError = guard("gallery", (event) => event.target.localName === "img" && fail(event.target));
  gallery.addEventListener("error", onError, true);
  for (const img of gallery.querySelectorAll("img"))
    if (img.complete && !img.naturalWidth && img.getAttribute("src")) fail(img);
  cleanups.push(() => {
    gallery.removeEventListener("error", onError, true);
    for (const [box, note] of notes) {
      note.remove();
      delete box.dataset.uState;
    }
  });
  // A carousel's own part marks it ready; this part marks only galleries.
  if (gallery.matches(".u-gallery")) gallery.dataset.uReady = "";
});
