// A file field (input type=file data-u-file) checks the chosen file's metadata, never its contents. The types it
// takes come from the input's own accept attribute (extensions, MIME types and wildcards such as image/*), and
// the limit from data-u-max-bytes; without them it takes a PDF of at most 5 MiB. The status the field names in
// aria-describedby (role=status, a .u-file-row) says what was chosen, or what the field takes.
strings({
  "file.none": "No file selected.",
  "file.invalid": "Choose a file ({kinds}) no larger than {size}.",
  "file.selected": "{name} · {size} KiB · Selected locally, not uploaded",
  "file.rejected": "Choose a file ({kinds}) no larger than {size}. File contents have not been validated.",
  "file.kind.image": "image",
  "file.kind.video": "video",
  "file.kind.audio": "audio",
});
const DEFAULT_ACCEPT = ".pdf";
const DEFAULT_MAX = 5 * 1024 * 1024;
register("file", "[data-u-file]", (field, { scope, options, listen, cleanups }) => {
  const ids = (field.getAttribute("aria-describedby") || "").split(/\s+/);
  const output = ids
    .map((id) => scope.querySelector(`#${CSS.escape(id)}`))
    .find((el) => el?.getAttribute("role") === "status");
  if (!output) return;
  const original = {
    invalid: field.getAttribute("aria-invalid"),
    message: field.validity?.customError ? field.validationMessage : "",
    text: output.textContent,
    nodes: [...(output.childNodes || [])],
    state: output.dataset.uState,
  };
  const t = translate(field, options);
  const accept = (field.getAttribute("accept") || DEFAULT_ACCEPT)
    .split(",")
    .map((token) => token.trim().toLowerCase())
    .filter(Boolean);
  const max = Number(field.dataset.uMaxBytes) > 0 ? Number(field.dataset.uMaxBytes) : DEFAULT_MAX;
  const takes = (file) =>
    accept.some((token) =>
      token.startsWith(".")
        ? file.name.toLowerCase().endsWith(token)
        : token.endsWith("/*")
          ? (file.type || "").toLowerCase().startsWith(token.slice(0, -1))
          : (file.type || "").toLowerCase() === token,
    );
  // What the field takes, in words: image/* reads "image", .pdf and application/pdf read "PDF".
  const kind = (token) =>
    token.endsWith("/*")
      ? t(`file.kind.${token.slice(0, -2)}`)
      : (token.startsWith(".") ? token.slice(1) : token.split("/").pop()).toUpperCase();
  const limits = () => ({
    kinds: new Intl.ListFormat(t.locale, { type: "disjunction" }).format([...new Set(accept.map(kind))]),
    size: new Intl.NumberFormat(t.locale, {
      style: "unit",
      unit: "megabyte",
      unitDisplay: "short",
      maximumFractionDigits: 1,
    }).format(max / (1024 * 1024)),
  });
  const update = () => {
    const file = field.files?.[0];
    const valid = !file || (takes(file) && file.size <= max);
    field.setAttribute("aria-invalid", String(!valid));
    field.setCustomValidity(valid ? "" : t("file.invalid", limits()));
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
        : t("file.rejected", limits());
  };
  listen(field, "change", update);
  let resetTimer;
  if (field.form)
    listen(field.form, "reset", (event) => {
      root.clearTimeout(resetTimer);
      resetTimer = root.setTimeout(() => {
        if (!event.defaultPrevented) update();
      }, 0);
    });
  cleanups.push(() => {
    root.clearTimeout(resetTimer);
    field.setCustomValidity(original.message);
    if (original.invalid === null) field.removeAttribute("aria-invalid");
    else field.setAttribute("aria-invalid", original.invalid);
    if (original.nodes.length) output.replaceChildren(...original.nodes);
    else output.textContent = original.text;
    if (original.state === undefined) delete output.dataset.uState;
    else output.dataset.uState = original.state;
  });
});
