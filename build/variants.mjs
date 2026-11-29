// Generated variants of the kit stylesheet: the CMS embed build and the opt-in compatibility aliases.
import { parse, serialize, splitSelectors } from "./css.mjs";

const unlayer = (items) =>
  items.flatMap((item) =>
    item.type === "at" && item.name === "layer"
      ? unlayer(item.children)
      : item.type === "statement" && item.text.startsWith("@layer")
        ? []
        : item.type === "at"
          ? [{ ...item, children: unlayer(item.children) }]
          : [item],
  );

// Selectors that only set variables or page-level state keep their own scope.
const GLOBAL = /(?:^|[\s(,])(?::root|html)\b|data-u-theme/;
const scope = (selector) => {
  if (GLOBAL.test(selector) || /^\.u-root(?![\w-])/.test(selector)) return selector;
  return `.u-root ${selector}`;
};
const rescope = (items) =>
  items.map((item) => {
    if (item.type === "rule")
      return { ...item, selector: splitSelectors(item.selector).map(scope).join(",\n") };
    if (item.type === "at") return { ...item, children: rescope(item.children) };
    return item;
  });

// design.embed.css: for pages the kit does not own (Webflow, Squarespace, WordPress). Unlayered, so a
// host theme's own unlayered rules cannot outrank it by layer order; every kit selector sits under .u-root
// at specificity (0,1,0) or higher; and a reset at (0,1,1) returns elements inside .u-root to browser
// defaults before the kit styles them, so host rules such as button, a or .entry-content p do not leak in.
export function embedCss(css, header) {
  // (0,1,1): above the class-scoped element rules themes ship (.entry-content p), below every kit block
  // rule. :not(u-reset) adds element weight without matching less. It also restores the kit's own box
  // sizing, the one kit rule below it.
  const reset = `.u-root :not(u-reset),
.u-root :not(u-reset)::before,
.u-root :not(u-reset)::after {
  all: revert;
  box-sizing: border-box;
}
`;
  const items = rescope(unlayer(parse(css)));
  const first = items.findIndex((item) => item.type === "rule" && !GLOBAL.test(item.selector));
  return (
    header +
    serialize(items.slice(0, first)) +
    "/* Host reset: browser defaults inside .u-root, below every kit rule. */\n" +
    reset +
    serialize(items.slice(first))
  );
}

// compat.css: every rule that uses a renamed class or attribute, repeated under the pre-1.0 name. It is
// opt-in, outside the public API and the size budget, and removed in 2.0.
export function compatCss(css, renames, header) {
  const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const swaps = [];
  // A rename to several classes is aliased by its last class, the one that names the old element.
  for (const [old, now] of Object.entries(renames.classes))
    swaps.push([new RegExp(`\\.${esc(now.split(/\s+/).at(-1))}(?![\\w-])`, "g"), `.${old}`]);
  for (const [old, [attribute, value]] of Object.entries(renames.classToAttribute))
    swaps.push([new RegExp(`\\[${esc(attribute)}=["']?${esc(value)}["']?\\]`, "g"), `.${old}`]);
  for (const [old, now] of Object.entries(renames.attributes)) {
    if (old.endsWith("*")) {
      const [from, to] = [old.slice(0, -1), now.slice(0, -1)];
      swaps.push([new RegExp(`\\[${esc(to)}`, "g"), `[${from}`]);
    } else swaps.push([new RegExp(`\\[${esc(now)}(?![\\w-])`, "g"), `[${old}`]);
  }
  const alias = (selector) => swaps.reduce((s, [pattern, old]) => s.replace(pattern, old), selector);
  const keep = (items) =>
    items.flatMap((item) => {
      if (item.type === "rule") {
        const old = splitSelectors(item.selector)
          .map((s) => [s, alias(s)])
          .filter(([s, a]) => s !== a)
          .map(([, a]) => a);
        return old.length ? [{ ...item, selector: old.join(",\n") }] : [];
      }
      if (item.type === "at") {
        const children = keep(item.children);
        return children.length ? [{ ...item, children }] : [];
      }
      return item.type === "statement" ? [item] : [];
    });
  return header + serialize(keep(parse(css)));
}
