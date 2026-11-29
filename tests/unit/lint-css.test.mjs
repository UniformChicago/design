import { test } from "node:test";
import assert from "node:assert/strict";
import { lintStylesheet, physicalProblems, cornerProblems } from "../../scripts/lint-css.mjs";

const rules = (source) =>
  lintStylesheet("components/src/x.css", source).map((p) => p.match(/\[([a-z-]+)\]/)[1]);

test("role colors are mixed only at token opacities", () => {
  const bad = [
    ".a { background: color-mix(in srgb, var(--u-color-scrim) 75%, transparent); }",
    ".a { color: color-mix(in srgb, 20% var(--u-color-on-surface), transparent); }",
    ".a { --x: color-mix(in oklab, var(--u-color-link) 18.5%, transparent); }",
    ".a { background: color-mix(in srgb, var(--u-color-surface) calc(86%), transparent); }",
    ".a { background: linear-gradient(color-mix(in srgb, var(--u-color-on-surface) 20%, transparent), red); }",
  ];
  for (const css of bad)
    assert.deepEqual(
      rules(css).filter((r) => r === "color-mix"),
      ["color-mix"],
      css,
    );
  const good = [
    ".a { background: color-mix(in srgb, var(--u-color-scrim) calc(var(--u-scrim-opacity-modal) * 100%), transparent); }",
    ".a { background: color-mix(in srgb, var(--u-glass-tint) calc(var(--u-glass-tint-alpha-frosted) * 100%), transparent); }",
    ".a { background: var(--u-color-track); }",
  ];
  for (const css of good)
    assert.deepEqual(
      rules(css).filter((r) => r === "color-mix"),
      [],
      css,
    );
});

test("physical sides are rejected, one finding per declaration", () => {
  const bad = [
    ".a { left: 0; }",
    ".a { right: 1px; }",
    ".a { margin-left: 1px; }",
    ".a { padding-right: 1px; }",
    ".a { border-left: 1px solid red; }",
    ".a { border-right-color: red; }",
    ".a { border-top-left-radius: 2px; }",
    ".a { scroll-margin-left: 2px; }",
    ".a { text-align: left; }",
    ".a { text-align: right; }",
    ".a { float: right; }",
    ".a { margin: 0 1px 0 2px; }",
    ".a { inset: auto auto 1px 1px; }",
    ".a { border-radius: 4px 0 0 4px; }",
    ".a { background: linear-gradient(to right, red, blue); }",
    ".a { background-position: left center; }",
    ".a { justify-content: right; }",
    ".a { transform: translateX(calc((1 - var(--x)) * -100%)); }",
    ".a { transform: translateY(-70%) rotate(45deg); }",
  ];
  for (const css of bad)
    assert.deepEqual(
      rules(css).filter((r) => r === "logical"),
      ["logical"],
      css,
    );
});

test("logical sides and symmetric shorthands pass", () => {
  const good = [
    ".a { inset-inline-start: 0; margin-inline: auto 1px; padding-inline-end: 2px; }",
    ".a { text-align: start; text-align: end; text-align: center; float: inline-end; }",
    ".a { margin: 0 auto; padding: 1px 2px 3px; inset: 0 0 auto; border-radius: 4px 4px 0 0; }",
    ".a { transform: translateY(-50%); }",
  ];
  for (const css of good) assert.deepEqual(physicalProblems("x.css", css), [], css);
});

test("an allow comment with a reason documents an exception; one without a reason does not", () => {
  assert.deepEqual(
    physicalProblems("x.css", ".a {\n  /* lint-allow physical: the renderer pins it */\n  left: 0;\n}"),
    [],
  );
  assert.deepEqual(
    physicalProblems("x.css", ".a {\n  /* lint-allow physical: two lines\n     of reason */\n  left: 0;\n}"),
    [],
  );
  assert.equal(physicalProblems("x.css", ".a {\n  /* lint-allow physical: */\n  left: 0;\n}").length, 1);
  assert.equal(
    physicalProblems("x.css", ".a {\n  /* lint-allow physical: why */\n  color: red;\n}\n.b {\n  left: 0;\n}")
      .length,
    1,
  );
});

test("comment prose is not read as a declaration", () => {
  assert.deepEqual(physicalProblems("x.css", "/* left: 0 and text-align: left */\n.a { color: red; }"), []);
});

test("a tokenized color transition over 200ms is rejected like a literal one", () => {
  const slow = [
    ".a { transition-property: background-color; transition-duration: var(--u-motion-duration-slow); }",
    ".a { transition: color var(--u-motion-duration-slow) ease; }",
    ".a { transition: color 0.3s ease; }",
    ".a { transition-property: opacity, color; transition-duration: var(--u-motion-duration-fast), var(--u-motion-duration-loop); }",
  ];
  for (const css of slow) assert.ok(rules(css).includes("animation"), css);
  const fine = [
    ".a { transition-property: background-color; transition-duration: var(--u-motion-duration-fast); }",
    ".a { transition-property: background-color; transition-duration: var(--u-motion-duration-base); }",
    ".a { transition-property: transform; transition-duration: var(--u-motion-duration-slow); }",
    ".a { transition: color var(--u-motion-duration-fast) ease, opacity var(--u-motion-duration-slow) ease; }",
  ];
  for (const css of fine) assert.ok(!rules(css).includes("animation"), css);
});

test("a color transition whose duration is not a motion token is rejected", () => {
  assert.ok(rules(".a { transition: color var(--my-time) ease; }").includes("animation"));
});

test("a box-shadow side stripe at a physical offset is rejected", () => {
  const bad = [
    ".a { box-shadow: inset 3px 0 var(--u-color-link); }",
    ".a { box-shadow: inset -3px 0 0 var(--u-color-link); }",
    ".a { box-shadow: 4px 0 0 0 red; }",
    ".a { box-shadow: 0 0 0 1px var(--u-color-border), inset 3px 0 0 var(--u-color-link); }",
    ".a { box-shadow: inset calc(3px * var(--k)) 0 var(--u-color-link); }",
  ];
  for (const css of bad)
    assert.deepEqual(
      physicalProblems("components/src/x.css", css).map((p) => p.match(/\[([a-z-]+)\]/)[1]),
      ["logical"],
      css,
    );
  const good = [
    ".a { box-shadow: inset 0 0 0 3px var(--u-color-link); }",
    ".a { box-shadow: 0 1px 3px rgb(0 0 0 / 0.2); }",
    ".a { box-shadow: inset 0 1px 0 rgb(255 255 255 / var(--u-glass-tint-sheen)); }",
    ".a { box-shadow: 2px 0 8px var(--u-color-scrim); }",
    ".a { box-shadow: none; }",
    ".a { box-shadow: var(--u-elevation-2); }",
    ".a {\n/* lint-allow physical: a hairline rule at the trailing edge of a fixed rail */\nbox-shadow: 1px 0 0 var(--u-color-border); }",
  ];
  for (const css of good) assert.deepEqual(physicalProblems("components/src/x.css", css), [], css);
});

test("the viewer stylesheet has no literal mix opacity left, so nothing is scheduled as known", async () => {
  const { readFileSync } = await import("node:fs");
  const source = readFileSync(new URL("../../components/src/viewer.css", import.meta.url), "utf8");
  assert.deepEqual(lintStylesheet("components/src/viewer.css", source), []);
});

test("smooth corners use the shared primitive behind a support guard", () => {
  assert.equal(cornerProblems("site/example.css", ".box { corner-shape: squircle; }").length, 2);
  assert.equal(
    cornerProblems(
      "site/example.css",
      "@supports (corner-shape: squircle) { .box { corner-shape: squircle; } }",
    ).length,
    1,
  );
  for (const value of [
    "var(--u-corner-shape)",
    "var(--u-glass-corner-shape, var(--u-corner-shape))",
    "round",
    "inherit",
  ]) {
    assert.deepEqual(
      cornerProblems(
        "site/example.css",
        `@supports (corner-shape: squircle) { .box { corner-shape: ${value}; } }`,
      ),
      [],
    );
  }
  assert.deepEqual(
    cornerProblems(
      "components/src/corner.css",
      "@supports (corner-shape: squircle) { .u-corner { corner-shape: squircle; } }",
    ),
    [],
  );
});
