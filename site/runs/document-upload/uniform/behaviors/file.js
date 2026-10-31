// Uniform behavior "file": load it after behaviors/core.js.
(function (root) {
  const part = root.UniformInteractions?.[Symbol.for("uniform.part")];
  if (!part) {
    const error = new Error("behaviors/file.js needs behaviors/core.js, loaded before it; nothing was set up");
    (root.UniformErrors ??= []).push({ component: "file", error });
    return console.error("Uniform: file failed: " + error.message);
  }
  part((guard, translate, register, strings, api) => {
    strings({
      "file.none": "No file selected.",
      "file.invalid": "Choose a PDF no larger than 5 MiB.",
      "file.selected": "{name} · {size} KiB · Selected locally, not uploaded",
      "file.rejected": "Choose a PDF no larger than 5 MiB. File contents have not been validated.",
    });
    register("file", "[data-u-file]", (field, { scope, options, listen }) => {
      const ids = (field.getAttribute("aria-describedby") || "").split(/\s+/);
      const output = ids
        .map((id) => scope.querySelector(`#${CSS.escape(id)}`))
        .find((el) => el?.getAttribute("role") === "status");
      if (!output) return;
      const t = translate(field, options);
      listen(field, "change", () => {
        const file = field.files?.[0];
        const valid =
          !file ||
          (/\.pdf$/i.test(file.name) &&
            (!file.type || file.type === "application/pdf") &&
            file.size <= 5 * 1024 * 1024);
        field.setAttribute("aria-invalid", String(!valid));
        field.setCustomValidity(valid ? "" : t("file.invalid"));
        output.dataset.uState = !file ? "needed" : valid ? "selected" : "rejected";
        output.textContent = !file
          ? t("file.none")
          : valid
            ? t("file.selected", {
                name: file.name,
                size: new Intl.NumberFormat(t.locale, {
                  minimumFractionDigits: 1,
                  maximumFractionDigits: 1,
                }).format(file.size / 1024),
              })
            : t("file.rejected");
      });
    });
  });
})(globalThis);
