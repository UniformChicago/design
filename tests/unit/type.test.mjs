import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { loadSources } from "../../build/theme.mjs";
import { typeScale, fallbackFaces, remScaled } from "../../build/type.mjs";
import { lintCss, lintType, floorProblems } from "../../scripts/lint-type.mjs";

const ROOT = new URL("../..", import.meta.url).pathname;
const sources = loadSources(ROOT);
const { type } = sources.system;
const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");

test("the text scale is one ratio from the 1rem body anchor and no step is under the 12px floor", () => {
  const sizes = typeScale(type);
  const text = Object.keys(type.steps)
    .filter((name) => name[0] !== "$")
    .map((name) => sizes[name]);
  assert.equal(text.length, 6);
  assert.equal(sizes.body, 1);
  assert.equal(type.anchor.step, "body");
  for (let i = 1; i < text.length; i++)
    assert.ok(Math.abs(text[i] / text[i - 1] - type.ratio) < 0.001, `step ${i}`);
  for (const [name, rem] of Object.entries(sizes))
    assert.ok(rem >= type.floor.rem, `${name} is under the floor`);
  assert.ok(sizes.label * 16 >= 12);
  for (const n of [1, 2, 3, 4]) assert.ok(sizes[`display-${n}`] > sizes.section);
});

test("a scale step below the floor stops the build", () => {
  const low = structuredClone(type);
  low.steps.label = -5;
  assert.throws(() => typeScale(low), /below the 0.75rem floor/);
});

test("there are three tracking values and the line heights are unitless", () => {
  const tracking = Object.keys(type.letterSpacing).filter((k) => k[0] !== "$");
  assert.deepEqual(tracking, ["tight", "normal", "wide"]);
  assert.ok(type.letterSpacing.tight < 0 && type.letterSpacing.normal === 0 && type.letterSpacing.wide > 0);
  for (const [name, value] of Object.entries(type.lineHeight))
    if (name[0] !== "$") assert.equal(typeof value, "number");
});

test("every font size ships as rem times --u-rem-scale, in the CSS and plain in the JavaScript values", () => {
  const css = read("dist/tokens.css");
  for (const name of Object.keys(typeScale(type))) {
    const match = css.match(new RegExp(`--u-font-size-${name}: ([^;]+);`));
    assert.ok(match, name);
    assert.equal(match[1], remScaled(typeScale(type)[name]));
  }
  assert.doesNotMatch(css, /--u-font-size-[\w-]+: [\d.]+px/);
  const js = read("dist/tokens.js");
  assert.match(js, /"body": "1rem"/);
  const base = JSON.parse(read("dist/tokens/base.tokens.json"));
  assert.deepEqual(base["font-size"].body.$value, { value: 1, unit: "rem" });
});

test("no stylesheet hard-codes a size, a tracking or a leading, shows text under the floor, or uppercases outside the eyebrow", () => {
  assert.deepEqual(lintType(), []);
  assert.deepEqual(floorProblems(), []);
});

test("the lint refuses each kind of literal", () => {
  const lint = (css) => lintCss("x.css", css).map((p) => p.match(/\[([\w-]+)\]/)[1]);
  assert.deepEqual(lint(".a { font-size: 13px; }"), ["font-size"]);
  assert.deepEqual(lint(".a { font-size: 0.75rem; }"), ["font-size"]);
  assert.deepEqual(lint(".a { font-size: clamp(20px, 3vw, var(--u-font-size-display-1)); }"), ["font-size"]);
  // A bare vw does not grow with browser zoom or text size: the rem part must be added to it.
  assert.deepEqual(
    lint(".a { font-size: clamp(var(--u-font-size-display-1), 4vw, var(--u-font-size-display-3)); }"),
    ["font-size"],
  );
  assert.deepEqual(lint(".a { font-size: calc(var(--u-font-size-body) * 1vw); }"), []);
  assert.deepEqual(lint(".a { font-size: min(5vw, var(--u-font-size-display-1)); }"), ["font-size"]);
  assert.deepEqual(
    lint(
      ".a { font: 600 clamp(var(--u-font-size-body), 3vw, var(--u-font-size-section)) var(--u-font-sans); }",
    ),
    ["font-size"],
  );
  // Measures of text blocks are ch or em.
  assert.deepEqual(lint(".u-lede { max-width: 560px; }"), ["measure"]);
  assert.deepEqual(lint(".s-main p:not(.u-lede) { max-width: 40rem; }"), ["measure"]);
  assert.deepEqual(lint("h2 { max-inline-size: 700px; }"), ["measure"]);
  assert.deepEqual(
    lint(".u-lede { max-width: 60ch; } .u-hint { max-inline-size: 32em; } .s-palette { max-width: 520px; }"),
    [],
  );
  // Uppercase belongs to .u-eyebrow alone.
  assert.deepEqual(lint(".s-group { text-transform: uppercase; }"), ["uppercase"]);
  assert.deepEqual(lint(".s-hero-meta { text-transform: uppercase; }"), ["uppercase"]);
  assert.deepEqual(lint(".u-eyebrowish { text-transform: uppercase; }"), ["uppercase"]);
  assert.deepEqual(lint(".a { font: 500 10px/1.5 var(--u-font-mono); }"), ["font-size", "line-height"]);
  assert.deepEqual(lint(".a { font: 500 var(--u-font-size-nope) var(--u-font-mono); }"), ["font-size"]);
  assert.deepEqual(lint(".a { font: var(--u-font-sans); }"), ["font"]);
  assert.deepEqual(lint(".a { letter-spacing: 0.1em; }"), ["letter-spacing"]);
  assert.deepEqual(lint(".a { line-height: 1.4; }"), ["line-height"]);
  assert.deepEqual(lint(".u-tag { text-transform: uppercase; }"), ["uppercase"]);
  assert.deepEqual(lint(".a, .u-eyebrow { text-transform: uppercase; }"), ["uppercase"]);
  assert.deepEqual(lint("@media (max-width: 700px) { .a { color: red; } }"), ["media-units"]);
  // The allowed forms.
  assert.deepEqual(
    lint(`.u-eyebrow { font: 500 var(--u-font-size-label)/var(--u-line-height-normal) var(--u-font-mono); text-transform: uppercase; letter-spacing: var(--u-letter-spacing-wide); }
      .b { font-size: clamp(var(--u-font-size-display-1), calc(var(--u-font-size-display-1) + 2vw), var(--u-font-size-display-3)); line-height: 44px; letter-spacing: normal; font: inherit; }
      .c { font-size: 0; font-size: 1em; text-transform: none; }
      @media (max-width: 43.75em) { .d { font-size: var(--u-font-size-small); } }`),
    [],
  );
});

test("the fallback faces match the web fonts' metrics and every fallback is in the font stacks", () => {
  const css = fallbackFaces(sources.system);
  const faces = [...css.matchAll(/@font-face \{([^}]*)\}/g)].map((m) => m[1]);
  assert.equal(faces.length, 5);
  for (const face of faces) {
    const adjust = Number(face.match(/size-adjust: ([\d.]+)%/)[1]);
    assert.ok(adjust > 95 && adjust < 110, `size-adjust ${adjust}`);
    assert.match(face, /ascent-override: [\d.]+%/);
    assert.match(face, /descent-override: [\d.]+%/);
    assert.match(face, /line-gap-override: 0%/);
    assert.match(face, /src: local\(/);
    assert.doesNotMatch(face, /url\(/); // fallbacks never download anything
  }
  // Android's Roboto comes before the Apple and Windows Arial face, so each platform finds its own.
  const sans = String(sources.base.font.sans.$value);
  assert.ok(sans.indexOf("Public Sans Fallback Android") < sans.indexOf("Public Sans Fallback,"));
  assert.match(String(sources.base.font.mono.$value), /IBM Plex Mono Fallback/);
  const built = read("dist/tokens.css");
  for (const family of ["Public Sans Fallback", "Public Sans Fallback Android", "IBM Plex Mono Fallback"])
    assert.ok(built.includes(`font-family: "${family}"`), family);
  // The web fonts swap in over the fallbacks.
  assert.equal([...built.matchAll(/font-display: swap/g)].length, 7);
});

test("docs and site pages preload exactly one font file: Public Sans 400", () => {
  // _site/ is built by `node build/site.mjs`, which npm run test:contracts runs first.
  assert.ok(existsSync(`${ROOT}_site/index.html`), "run node build/site.mjs first");
  for (const page of ["index.html", "playground/index.html", "gallery/index.html", "agent/index.html"]) {
    const html = read(`_site/${page}`);
    const preloads = [...html.matchAll(/<link rel="preload"[^>]*>/g)].map((m) => m[0]);
    assert.equal(preloads.length, 1, page);
    assert.match(preloads[0], /public-sans-latin-400-normal\.woff2/);
    assert.match(preloads[0], /as="font"/);
    assert.match(preloads[0], /crossorigin/);
  }
});
