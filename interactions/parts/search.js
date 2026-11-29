// Search field: shows the clear button while the field has text. Clearing empties the field, tells listeners
// with an input event (a collection or combobox then updates) and returns focus to the field. The markup
// works without it: a plain search form whose clear button stays out of the page.
register(
  "search",
  ".u-search",
  (search, { listen, cleanups }) => {
    const input = search.querySelector(".u-search__input");
    const clear = search.querySelector(".u-search__clear");
    if (!input || !clear) return;
    const editable = () => !input.disabled && !input.readOnly;
    const sync = () => {
      clear.hidden = !input.value || !editable();
    };
    listen(input, "input", sync);
    listen(input, "change", sync);
    listen(clear, "click", () => {
      if (!editable()) return;
      input.value = "";
      input.dispatchEvent(new Event("input", { bubbles: true }));
      sync();
      input.focus();
    });
    // Escape empties the field where the browser does not (a combobox handles its own Escape).
    listen(input, "keydown", (event) => {
      if (event.key !== "Escape" || !editable() || !input.value || input.getAttribute("role") === "combobox")
        return;
      event.preventDefault();
      clear.click();
    });
    // A form reset empties the field without an input event.
    let resetTimer;
    if (input.form)
      listen(input.form, "reset", (event) => {
        root.clearTimeout(resetTimer);
        resetTimer = root.setTimeout(() => {
          if (!event.defaultPrevented) sync();
        }, 0);
      });
    const observer = root.MutationObserver ? new root.MutationObserver(sync) : null;
    observer?.observe(input, { attributes: true, attributeFilter: ["disabled", "readonly"] });
    clear.disabled = false;
    sync();
    search.dataset.uReady = "";
    cleanups.push(() => {
      root.clearTimeout(resetTimer);
      observer?.disconnect();
      delete search.dataset.uReady;
      clear.disabled = true;
      clear.hidden = true;
    });
  },
  (search) => {
    delete search.dataset.uReady;
  },
);
