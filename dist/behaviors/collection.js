// Uniform behavior "collection": load it after behaviors/core.js.
(function (root) {
  const part = root.UniformInteractions?.[Symbol.for("uniform.part")];
  if (!part) {
    const error = new Error("behaviors/collection.js needs behaviors/core.js, loaded before it; nothing was set up");
    (root.UniformErrors ??= []).push({ component: "collection", error });
    return console.error("Uniform: collection failed: " + error.message);
  }
  part((guard, translate, register, strings, api) => {
    strings({
      "collection.count": { one: "{count} record", other: "{count} records" },
      "collection.sortedAscending": {
        one: "{count} record, sorted ascending",
        other: "{count} records, sorted ascending",
      },
      "collection.sortedDescending": {
        one: "{count} record, sorted descending",
        other: "{count} records, sorted descending",
      },
    });
    register("collection", "[data-u-collection]", (collection, { options, listen }) => {
      const search = collection.querySelector("[data-u-search]");
      const filter = collection.querySelector("[data-u-filter]");
      const clear = collection.querySelector("[data-u-clear]");
      const count = collection.querySelector("[data-u-count]");
      const empty = collection.querySelector("[data-u-empty]");
      const results = collection.querySelector("[data-u-results]");
      const rows = [...collection.querySelectorAll("[data-u-row]")];
      const sort = collection.querySelector("[data-u-sort]");
      if (!search || !filter || !clear || !count || !empty || !results) return;
      const t = translate(collection, options);
      const update = () => {
        const query = search.value.trim().toLocaleLowerCase(t.locale);
        let matches = 0;
        for (const row of rows) {
          const title = row.querySelector("th")?.textContent || "";
          row.hidden = !(
            title.toLocaleLowerCase(t.locale).includes(query) &&
            (filter.value === "all" || row.dataset.uState === filter.value)
          );
          if (!row.hidden) matches++;
        }
        count.textContent = t("collection.count", { count: matches });
        empty.hidden = matches !== 0;
        results.hidden = matches === 0;
      };
      listen(search, "input", update);
      listen(filter, "change", update);
      listen(clear, "click", () => {
        search.value = "";
        filter.value = "all";
        update();
        search.focus();
      });
      if (sort)
        listen(sort, "click", () => {
          const header = sort.closest("th");
          const ascending = header.getAttribute("aria-sort") !== "ascending";
          header.setAttribute("aria-sort", ascending ? "ascending" : "descending");
          [...rows]
            .sort(
              (a, b) =>
                (a.querySelector("th")?.textContent || "").localeCompare(
                  b.querySelector("th")?.textContent || "",
                  t.locale,
                ) * (ascending ? 1 : -1),
            )
            .forEach((row) => row.parentElement.append(row));
          count.textContent = t(ascending ? "collection.sortedAscending" : "collection.sortedDescending", {
            count: rows.filter((row) => !row.hidden).length,
          });
        });
      update();
    });
  });
})(globalThis);
