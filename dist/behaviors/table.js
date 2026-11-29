// Uniform behavior "table": load it after behaviors/core.js.
(function (root) {
  const part = root.UniformInteractions?.[Symbol.for("uniform.part")];
  if (!part) {
    const error = new Error("behaviors/table.js needs behaviors/core.js, loaded before it; nothing was set up");
    (root.UniformErrors ??= []).push({ component: "table", error });
    return console.error("Uniform: table failed: " + error.message);
  }
  part((guard, translate, register, strings, api) => {
    register("table", "table[data-u-sortable]", (table, { options, listen, cleanups }) => {
      const body = table.tBodies[0];
      const heads = [...table.querySelectorAll("th[data-u-sort]")];
      if (!body || !heads.length) return;
      const collator = new Intl.Collator(translate(table, options).locale, {
        numeric: true,
        sensitivity: "base",
      });
      const order = (head, ascending) => {
        for (const other of heads) other.removeAttribute("aria-sort");
        head.setAttribute("aria-sort", ascending ? "ascending" : "descending");
        const rows = [...body.rows];
        const items = rows
          .filter((row) => !row.matches(".u-table__status"))
          .map((row) => {
            const cell = row.cells[head.cellIndex];
            const empty = cell.matches('[data-u-state]:not([data-u-state="zero"])');
            return [row, empty ? null : (cell.dataset.uValue ?? cell.textContent.trim())];
          });
        const numeric = items.every(([, key]) => key === null || (key !== "" && Number.isFinite(Number(key))));
        items.sort(([, a], [, b]) =>
          a === null || b === null
            ? (a === null) - (b === null)
            : (ascending ? 1 : -1) * (numeric ? a - b : collator.compare(a, b)),
        );
        body.append(...items.map(([row]) => row), ...rows.filter((row) => row.matches(".u-table__status")));
      };
      for (const head of heads) {
        const button = table.ownerDocument.createElement("button");
        button.type = "button";
        button.className = "u-sort";
        button.append(...head.childNodes);
        head.append(button);
        cleanups.push(() => {
          head.append(...button.childNodes);
          button.remove();
        });
        listen(button, "click", () => order(head, head.getAttribute("aria-sort") !== "ascending"));
      }
      const sorted = heads.find((head) => /^(ascending|descending)$/.test(head.getAttribute("aria-sort")));
      if (sorted) order(sorted, sorted.getAttribute("aria-sort") === "ascending");
      table.dataset.uReady = "";
      cleanups.push(() => delete table.dataset.uReady);
    });
  });
})(globalThis);
