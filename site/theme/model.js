// The theme builder's pure logic: no DOM, no network. The page (theme.js) and the unit tests share it.

export const SLOTS = ["primary", "secondary", "tertiary", "neutral"];
export const MATERIALS = ["frosted", "glass", "solid"];
const REQUIRED = new Set(["primary"]);
// A brand name as createTheme reads it (the value of data-u-brand).
export const BRAND_NAME = /^(?!constructor$)[a-z][a-z0-9-]*$/;

// Sample brand shown before anyone picks anything. "neutral" is unset: the engine derives it from primary.
export const DEFAULTS = Object.freeze({
  name: "my-brand",
  colors: Object.freeze({ primary: "#1b6a8a", secondary: "#2f7d5b", tertiary: "#c8402a", neutral: "" }),
  material: "frosted",
});

// "#1B6A8A", "1b6a8a", "#abc" and " #abc " all read as a color; anything else is not one.
export function parseHex(text) {
  const value = String(text ?? "")
    .trim()
    .replace(/^#/, "")
    .toLowerCase();
  if (/^[0-9a-f]{3}$/.test(value)) return "#" + [...value].map((c) => c + c).join("");
  if (/^[0-9a-f]{6}$/.test(value)) return "#" + value;
  return null;
}

// The state is { name, colors: { slot: text }, material }; an empty color means "not set".
// Returns [{ field, key, values }] with string-catalog keys, in form order.
export function validate(state) {
  const errors = [];
  if (!state.name) errors.push({ field: "name", key: "theme.error.nameRequired" });
  else if (!BRAND_NAME.test(state.name)) errors.push({ field: "name", key: "theme.error.name" });
  for (const slot of SLOTS) {
    const text = (state.colors[slot] ?? "").trim();
    if (!text) {
      if (REQUIRED.has(slot)) errors.push({ field: slot, key: "theme.error.required", values: { slot } });
    } else if (!parseHex(text)) errors.push({ field: slot, key: "theme.error.color", values: { slot } });
  }
  return errors;
}

// The createTheme input for a valid state.
export function toInput(state) {
  const colors = {};
  for (const slot of SLOTS) {
    const hex = parseHex(state.colors[slot]);
    if (hex) colors[slot] = hex;
  }
  return { name: state.name, colors, material: state.material };
}

// The state for a createTheme input (a restored share link).
export function fromInput(input) {
  return {
    name: input.name,
    colors: Object.fromEntries(SLOTS.map((slot) => [slot, input.colors?.[slot] ?? ""])),
    material: input.material ?? "frosted",
  };
}

// createTheme and fromShareState throw developer-facing English messages. Map each to a catalog key (and
// the values it needs), so the page shows catalog text; an unknown message gets the generic key.
export function classify(message) {
  const text = String(message ?? "");
  let m;
  if (/is a shipped brand/.test(text)) return { key: "theme.error.shipped", field: "name" };
  if (/must be lowercase|name constructor is reserved/.test(text))
    return { key: "theme.error.name", field: "name" };
  if (/colors\.primary is required/.test(text))
    return { key: "theme.error.required", values: { slot: "primary" }, field: "primary" };
  if ((m = text.match(/colors\.(\w+): .* is not a color/)))
    return { key: "theme.error.color", values: { slot: m[1] }, field: m[1] };
  if (/system-owned meaning role|unknown color|unknown field/.test(text)) return { key: "theme.error.input" };
  if (/no lightness reaches|no hue set meets/.test(text)) return { key: "theme.error.unreachable" };
  if (/fromShareState/.test(text)) return { key: "theme.error.share" };
  return { key: "theme.error.unknown" };
}

// The brand stylesheet's solved colors at the standard contrast level:
//   { light: { surface: "#ffffff", … }, dark: { … } }. Used to draw the preview image without a DOM.
export function solvedColors(css) {
  const out = { light: {}, dark: {} };
  for (const [, mode, role, value] of css.matchAll(/--u-(light|dark)-color-([a-z0-9-]+):\s*([^;]+);/g))
    out[mode][role] = value.trim();
  return out;
}

// The lines that put a brand on a page. `source` says where the kit's own design.css comes from; the brand
// file is always the one you host yourself. cdn: { url, integrity } for jsDelivr.
export function installSnippet(name, file, source = "hosted", cdn = {}) {
  const html = `<html lang="en" data-u-brand="${name}">`;
  if (source === "npm")
    return [
      `/* in your entry file */`,
      `import "@uniformchicago/design/design.css";`,
      ``,
      `<!-- in your page -->`,
      `<link rel="stylesheet" href="/${file}" />`,
      html,
    ].join("\n");
  if (source === "cdn")
    return [
      `<link rel="stylesheet" href="${cdn.url}" integrity="${cdn.integrity}" crossorigin="anonymous" />`,
      `<link rel="stylesheet" href="/${file}" />`,
      ``,
      html,
    ].join("\n");
  return [
    `<link rel="stylesheet" href="/design/design.css" />`,
    `<link rel="stylesheet" href="/design/${file}" />`,
    ``,
    html,
  ].join("\n");
}

// The report's pairs grouped by role, in report order.
export function groupPairs(report) {
  const groups = new Map();
  for (const pair of report.pairs) {
    if (!groups.has(pair.role)) groups.set(pair.role, []);
    groups.get(pair.role).push(pair);
  }
  return [...groups].map(([role, pairs]) => ({
    role,
    pairs,
    failing: pairs.filter((p) => !p.pass).length,
  }));
}

// Brand roles are the ones the brand file sets; every other role in the report is a system meaning role.
export function isBrandRole(brand, role) {
  return Object.hasOwn(brand.roles, role.replace(/^color\./, ""));
}

// The tint opacity the solver chose for a material in one mode and contrast level.
export function glassOpacity(report, material, mode, contrast) {
  const row = report.glass.opacities.find((o) => o.mode === mode && o.contrast === contrast);
  return row ? row[material] : undefined;
}
