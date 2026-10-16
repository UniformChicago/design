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
    const sync = () => {
      clear.hidden = !input.value;
    };
    listen(input, "input", sync);
    listen(input, "change", sync);
    listen(clear, "click", () => {
      input.value = "";
      input.dispatchEvent(new Event("input", { bubbles: true }));
      sync();
      input.focus();
    });
    // Escape empties the field where the browser does not (a combobox handles its own Escape).
    listen(input, "keydown", (event) => {
      if (event.key !== "Escape" || !input.value || input.getAttribute("role") === "combobox") return;
      event.preventDefault();
      clear.click();
    });
    // A form reset empties the field without an input event.
    if (input.form) listen(input.form, "reset", () => setTimeout(sync));
    clear.disabled = false;
    sync();
    search.dataset.uReady = "";
    cleanups.push(() => {
      delete search.dataset.uReady;
      clear.disabled = true;
    });
  },
  (search) => {
    delete search.dataset.uReady;
  },
);
