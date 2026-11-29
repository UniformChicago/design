// Uniform behavior "gallery": load it after behaviors/core.js.
(function (root) {
  const part = root.UniformInteractions?.[Symbol.for("uniform.part")];
  if (!part) {
    const error = new Error("behaviors/gallery.js needs behaviors/core.js, loaded before it; nothing was set up");
    (root.UniformErrors ??= []).push({ component: "gallery", error });
    return console.error("Uniform: gallery failed: " + error.message);
  }
  part((guard, translate, register, strings, api) => {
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
      if (gallery.matches(".u-gallery")) gallery.dataset.uReady = "";
    });
  });
})(globalThis);
