// Verification locales. They exist only in tests: the kit ships English. Each one is generated from the
// English defaults the kit's scripts register, so it is complete by construction.
//   pseudo  en-XA  accented look-alikes, about 40% longer, bracketed: any English left on the page is a miss.
//   rtl     he-XB  Latin letters replaced by Hebrew letters, right to left: the layout must mirror.
import { readFileSync } from "node:fs";

// Self-contained so its source can run inside the page.
export function transformer(kind) {
  const letters = {
    pseudo: "åƀçðéƒĝĥîĵķļɱñöþʠŕšţûṽŵẋýž",
    rtl: "אבגדהוזחטיכלמנסעפצקרשתאבגדהוז",
  }[kind];
  const swap = (text) =>
    text.replace(/[A-Za-z]/g, (c) => {
      const mapped = letters[c.toLowerCase().charCodeAt(0) - 97];
      return c === c.toLowerCase() ? mapped : mapped.toUpperCase();
    });
  // Placeholders such as {count} stay as they are; everything around them is transformed.
  const wrap = (text) =>
    text
      .split(/(\{\w+\})/)
      .map((part, i) => (i % 2 ? part : swap(part)))
      .join("");
  if (kind === "rtl") return wrap;
  return (text) => `[${wrap(text)}${"~".repeat(Math.ceil(text.replace(/\{\w+\}/g, "").length * 0.4))}]`;
}
export const pseudoText = transformer("pseudo");
export const rtlText = transformer("rtl");

export const LOCALES = {
  pseudo: { tag: "en-XA", dir: "ltr", kind: "pseudo", text: pseudoText },
  rtl: { tag: "he-XB", dir: "rtl", kind: "rtl", text: rtlText },
  english: { tag: "en", dir: "ltr", text: (text) => text },
};

const stringsSource = readFileSync(new URL("../../interactions/strings.js", import.meta.url), "utf8");

// Makes the page speak a verification locale: html lang and dir, the real catalog engine, and every
// English default the kit's scripts register translated as it is registered. Also records every string
// the page's scripts write after load, so tests can prove none of them came from outside the catalog.
export async function speak(page, name) {
  const { tag, dir, kind } = LOCALES[name];
  await page.route(/\/(?:workflows|playground\/examples)\/[^?]*$/, async (route) => {
    if (route.request().resourceType() !== "document") return route.fallback();
    const response = await route.fetch();
    const body = (await response.text()).replace(/<html lang="[^"]*"/, `<html lang="${tag}" dir="${dir}"`);
    await route.fulfill({ response, body });
  });
  await page.addInitScript(
    ({ source, tag, makeSource, kind, english }) => {
      (0, eval)(source);
      const real = globalThis.UniformStrings;
      const transform = english ? (s) => s : (0, eval)(`(${makeSource})`)(kind);
      const mapValue = (v) =>
        typeof v === "string"
          ? transform(v)
          : Object.fromEntries(Object.entries(v).map(([k, s]) => [k, transform(s)]));
      const seen = {};
      globalThis.UniformStrings = Object.freeze({
        ...real,
        define(defaults) {
          real.define(defaults);
          Object.assign(seen, structuredClone(defaults));
          if (!english)
            real.add(tag, Object.fromEntries(Object.entries(defaults).map(([k, v]) => [k, mapValue(v)])));
        },
      });
      globalThis.__english = seen;
      // Everything written once the parser has finished: text, and the attributes a person hears or sees.
      const written = new Set();
      globalThis.__written = written;
      // Text the parser wrote is the page's own markup, not script output: a script that only moves it (a sheet
      // wrapping its panel in a dialog) has written nothing. Text a script sets makes new nodes or changes these
      // ones, and both are still collected.
      const parsed = new WeakSet();
      // The same for the attributes the parser wrote: a moved element keeps them, and that is not a write.
      const parsedAttrs = new WeakMap();
      const ATTRS = ["aria-label", "title", "alt", "placeholder"];
      const collect = (node) => {
        const walker = document.createTreeWalker(node, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
        for (let n = node; n; n = walker.nextNode()) {
          if (n.nodeType === 3) {
            if (!parsed.has(n)) written.add(n.data);
          } else
            for (const a of ATTRS)
              if (n.hasAttribute?.(a) && parsedAttrs.get(n)?.[a] !== n.getAttribute(a))
                written.add(n.getAttribute(a));
        }
      };
      document.addEventListener("readystatechange", () => {
        if (document.readyState !== "interactive") return;
        const texts = document.createTreeWalker(document, NodeFilter.SHOW_TEXT);
        for (let n = texts.nextNode(); n; n = texts.nextNode()) parsed.add(n);
        for (const el of document.querySelectorAll(ATTRS.map((a) => `[${a}]`).join(",")))
          parsedAttrs.set(el, Object.fromEntries(ATTRS.map((a) => [a, el.getAttribute(a)])));
        new MutationObserver((records) => {
          for (const r of records) {
            if (r.type === "characterData") written.add(r.target.data);
            else if (r.type === "attributes") written.add(r.target.getAttribute(r.attributeName));
            else r.addedNodes.forEach(collect);
          }
        }).observe(document, {
          subtree: true,
          childList: true,
          characterData: true,
          attributes: true,
          attributeFilter: ["aria-label", "title", "alt", "placeholder"],
        });
        globalThis.__initial =
          document.documentElement.textContent +
          " " +
          [...document.querySelectorAll("*")].flatMap((e) => [...e.attributes].map((a) => a.value)).join(" ");
      });
    },
    { source: stringsSource, tag, makeSource: transformer.toString(), kind, english: name === "english" },
  );
}

// Words that Intl, not the kit, writes (unit names), and values the tests type in.
const INTL_WORDS = new Set(["year", "years"]);
// The docs site shell (not a kit script) writes its own theme-switch label.
const SITE_SHELL = new Set([
  "Switch to light theme",
  "Switch to dark theme",
  "Theme: System. Switch to Light.",
  "Theme: Light. Switch to Dark.",
  "Theme: Dark. Switch to System.",
]);

// Strings the scripts wrote that did not come from the catalog: an English default left untranslated, or
// Latin words that appear nowhere in the page as it first loaded.
export async function strayEnglish(page, typed = []) {
  const { written, english, initial } = await page.evaluate(() => ({
    written: [...globalThis.__written].filter(Boolean),
    english: globalThis.__english,
    initial: globalThis.__initial,
  }));
  const patterns = Object.values(english)
    .flatMap((v) => (typeof v === "string" ? [v] : Object.values(v)))
    .filter((s) => /[A-Za-z]{3,}/.test(s.replace(/\{\w+\}/g, "")))
    .map((s) => new RegExp(`^${s.replace(/[.*+?^$()|[\]\\]/g, "\\$&").replace(/\{\w+\}/g, ".*")}$`));
  const corpus = initial + " " + typed.join(" ");
  const stray = [];
  for (const text of written) {
    const trimmed = text.trim();
    if (SITE_SHELL.has(trimmed)) continue;
    if (patterns.some((p) => p.test(trimmed))) stray.push(`English default: ${trimmed}`);
    for (const segment of trimmed.split(/[^\x20-\x7e]+/))
      for (const run of segment.split(/(?<=[.!?,:;·])\s+/)) {
        const bare = run.trim();
        const words = bare.match(/[A-Za-z]{3,}/g) ?? [];
        if (
          words.length &&
          !words.every((w) => INTL_WORDS.has(w.toLowerCase())) &&
          !corpus.includes(bare.replace(/^[^A-Za-z]+|[^A-Za-z]+$/g, ""))
        )
          stray.push(`Not in the catalog or the page: ${bare}`);
      }
  }
  return stray;
}

// Text that is cut off or pushed out of view: a scroll-free page, no ellipsis, no clipped overflow.
// Self-contained so it can be passed to page.evaluate().
export function clippedText(sideways = true) {
  const problems = [];
  const root = document.documentElement;
  if (sideways && root.scrollWidth > innerWidth)
    problems.push(`page scrolls sideways (${root.scrollWidth} > ${innerWidth})`);
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let node; (node = walker.nextNode());) {
    const el = node.parentElement;
    if (
      !node.data.trim() ||
      !el.checkVisibility?.({ visibilityProperty: true }) ||
      el.closest("script,style,.u-sr,.u-skip:not(:focus),.maplibregl-marker")
    )
      continue;
    // Text kept for assistive technology only (a stacked table's header row) is cut to a pixel on purpose.
    let hidden = false;
    for (let box = el; box && !hidden; box = box.parentElement)
      hidden = getComputedStyle(box).clipPath !== "none" && box.getBoundingClientRect().width <= 1;
    if (hidden) continue;
    const range = document.createRange();
    range.selectNodeContents(node);
    const rect = range.getBoundingClientRect();
    if (!rect.width || rect.right < 0 || rect.left > innerWidth) continue;
    const label = `${el.tagName.toLowerCase()}.${el.className}: ${node.data.trim().slice(0, 40)}`;
    for (let box = el; box && box !== document.documentElement; box = box.parentElement) {
      const style = getComputedStyle(box);
      if (style.textOverflow === "ellipsis" && box.scrollWidth > box.clientWidth + 1)
        problems.push(`ellipsis ${label}`);
      const clips = (axis) => !["visible", "auto", "scroll"].includes(style[axis]);
      const edge = box.getBoundingClientRect();
      if (
        (clips("overflowX") && (rect.left < edge.left - 1 || rect.right > edge.right + 1)) ||
        (clips("overflowY") &&
          rect.height <= edge.height &&
          (rect.top < edge.top - 1 || rect.bottom > edge.bottom + 1))
      ) {
        problems.push(`clipped by ${box.tagName.toLowerCase()}.${box.className}: ${label}`);
        break;
      }
      if (["auto", "scroll"].includes(style.overflowX)) break;
    }
    if (rect.left < -1 || rect.right > innerWidth + 1) {
      let scrollable = false;
      for (let box = el; box; box = box.parentElement)
        if (["auto", "scroll"].includes(getComputedStyle(box).overflowX)) scrollable = true;
      if (!scrollable) problems.push(`outside the viewport ${label}`);
    }
  }
  return [...new Set(problems)];
}
