// On phones a photo viewer is a sheet on CSS scroll snap: the browser's own scroll physics drag it,
// coast it and spring it back. The script only places it when it opens and closes it once it has
// settled on the dismissed snap position.
register("viewer", "dialog.u-viewer", (dialog, { listen, cleanups }) => {
  const panel = dialog.querySelector(".u-viewer__content");
  if (!panel || !root.MutationObserver) return;
  let armed = false;
  let timer;
  const place = () => {
    if (!dialog.open || !root.matchMedia("(max-width: 43.75em)").matches) return;
    dialog.scrollTop = panel.offsetTop;
    armed = true;
  };
  const settle = () => {
    if (!armed || !dialog.open || dialog.scrollTop > 1) return;
    armed = false;
    if (root.matchMedia("(prefers-reduced-motion: reduce)").matches) return dialog.close();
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
  const observer = new root.MutationObserver(guard("viewer", place));
  observer.observe(dialog, { attributes: true, attributeFilter: ["open"] });
  listen(dialog, "scroll", () => {
    clearTimeout(timer);
    if (armed) timer = setTimeout(guard("viewer", settle), 120);
  });
  listen(dialog, "close", () => {
    armed = false;
    clearTimeout(timer);
  });
  cleanups.push(() => {
    observer.disconnect();
    clearTimeout(timer);
  });
});
