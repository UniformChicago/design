// Date range: keeps the two native date inputs consistent. The end date cannot be before the start date and
// the start cannot be after the end, through each input's own min and max, so the native picker greys out
// the impossible days and form validation reports them. Values are calendar dates and are never shifted.
register(
  "date",
  "[data-u-date-range]",
  (range, { listen, cleanups }) => {
    const [start, end] = range.querySelectorAll('input[type="date"]');
    if (!start || !end) return;
    const authored = { min: end.getAttribute("min"), max: start.getAttribute("max") };
    const set = (input, name, value) =>
      value ? input.setAttribute(name, value) : input.removeAttribute(name);
    // Each limit only tightens what the author set: the later of the two minimums, the earlier of the two
    // maximums (yyyy-mm-dd strings sort as text).
    const later = (a, b) => (!a ? b : !b ? a : a > b ? a : b);
    const earlier = (a, b) => (!a ? b : !b ? a : a < b ? a : b);
    const sync = () => {
      set(end, "min", later(start.value, authored.min));
      set(start, "max", earlier(end.value, authored.max));
    };
    listen(start, "change", sync);
    listen(end, "change", sync);
    listen(start, "input", sync);
    listen(end, "input", sync);
    // A form reset restores the values after the reset event, so the limits follow on the next task.
    const form = range.closest("form");
    if (form) listen(form, "reset", () => setTimeout(sync));
    sync();
    cleanups.push(() => {
      set(end, "min", authored.min);
      set(start, "max", authored.max);
      delete range.dataset.uReady;
    });
    range.dataset.uReady = "";
  },
  (range) => {
    delete range.dataset.uReady;
  },
);
