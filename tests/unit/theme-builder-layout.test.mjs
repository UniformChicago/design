import { test } from "node:test";
import assert from "node:assert/strict";
import { swatchLayout, ROLES } from "../../site/theme/card.js";
import { readFileSync } from "node:fs";
import { createTheme } from "../../dist/theme.js";
import {
  installSnippet,
  shortInstall,
  parseHex,
  slugify,
  titleFromSlug,
  SAMPLES,
  toInput,
  DEFAULTS,
  solvedColors,
  contrastRatio,
  failingItems,
  failingVision,
  brandAdjustments,
} from "../../site/theme/model.js";

test("hex accepts pasted values with spaces, three digits and no hash", () => {
  assert.equal(parseHex("1b6a8a"), "#1b6a8a");
  assert.equal(parseHex("  #1B 6A 8A "), "#1b6a8a");
  assert.equal(parseHex("a b c"), "#aabbcc");
  assert.equal(parseHex("#1b6a8"), null);
});

test("a brokerage name becomes a brand id and back", () => {
  assert.equal(slugify("Draftline Realty"), "draftline-realty");
  assert.equal(slugify("  Café & Co. Homes "), "cafe-and-co-homes");
  assert.equal(slugify("!!!"), "");
  assert.equal(titleFromSlug("draftline-realty"), "Draftline Realty");
  assert.equal(DEFAULTS.name, "draftline-realty");
});

test("every sample brand solves and reads in plain terms", () => {
  assert.equal(SAMPLES.length, 3);
  for (const sample of SAMPLES) {
    const { report } = createTheme(
      toInput({ name: "sample", colors: { ...sample, neutral: "" }, material: "frosted" }),
    );
    assert.deepEqual(failingItems(report), [], sample.id);
    assert.deepEqual(failingVision(report), [], sample.id);
  }
});

test("only moves big enough to see are reported, as the key color they came from", () => {
  const yellow = createTheme({ name: "sunny", colors: { primary: "#f5d90a" } }).report;
  const moves = brandAdjustments(yellow);
  assert.ok(moves.some((m) => m.slot === "primary" && m.darker && !m.slight));
  const calm = createTheme({
    name: "calm",
    colors: { primary: "#1b6a8a", secondary: "#2f7d5b", tertiary: "#c8402a" },
  }).report;
  assert.deepEqual(brandAdjustments(calm), []);
});

test("failing pairs are named by role, background and mode, never by token", () => {
  const { report } = createTheme({ name: "x", colors: { primary: "#1b6a8a" } });
  const pair = report.pairs.find((p) => p.role === "color.link" && p.mode === "dark");
  pair.pass = false;
  assert.deepEqual(failingItems(report), [
    { role: "link", on: "surface", mode: "dark", contrast: pair.contrast },
  ]);
});

test("the two install lines name the brand file and turn the brand on", () => {
  assert.equal(
    shortInstall("harbor"),
    '<link rel="stylesheet" href="/harbor.css" />\n<html lang="en" data-u-brand="harbor">',
  );
});

test("the preview's listings match the shared Draftline dataset", () => {
  const data = JSON.parse(readFileSync(new URL("../../site/data/draftline.json", import.meta.url), "utf8"));
  const html = readFileSync(new URL("../../site/theme/index.html", import.meta.url), "utf8");
  const usd = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  });
  const shown = [...html.matchAll(/u-card__price">([^<]+)</g)].map((m) => m[1]);
  assert.equal(shown.length, 3);
  for (const price of shown) {
    const home = data.properties.find((p) => usd.format(p.price) === price);
    assert.ok(home, price);
    const status = html.slice(html.indexOf(price)).match(/u-card__status[^>]*>([^<]+)</)[1];
    assert.equal(status, home.status, price);
    assert.ok(html.includes(home.name.replace("&", "&amp;")), home.name);
  }
});

test("the preview image's swatch row fits inside its half with room for the labels", () => {
  for (const width of [1200, 1000, 800]) {
    const rects = swatchLayout(width);
    assert.equal(rects.length, ROLES.length);
    const half = width / 2;
    for (const [i, { x, size }] of rects.entries()) {
      assert.ok(x >= 48, "left margin");
      assert.ok(x + size <= half - 48, `${width}: swatch ${i} ends at ${x + size}, half is ${half}`);
      if (i) assert.ok(x >= rects[i - 1].x + rects[i - 1].size + 16, "gap between swatches");
    }
  }
});

test("install snippets for each source", () => {
  assert.match(
    installSnippet("harbor", "harbor.css"),
    /\/design\/design\.css[\s\S]*\/design\/harbor\.css[\s\S]*data-u-brand="harbor"/,
  );
  assert.match(
    installSnippet("harbor", "harbor.css", "npm"),
    /import "@uniformchicago\/design\/design\.css"/,
  );
  const cdn = installSnippet("harbor", "harbor.css", "cdn", {
    url: "https://x/y.css",
    integrity: "sha384-abc",
  });
  assert.match(cdn, /href="https:\/\/x\/y\.css" integrity="sha384-abc" crossorigin="anonymous"/);
  assert.match(cdn, /href="\/harbor\.css"/);
});

test("locked samples measure their actual text backgrounds and the focus surface", () => {
  assert.equal(contrastRatio("#000000", "#ffffff"), 21);
  assert.equal(contrastRatio("#ffffff", "#000000"), 21);
  assert.equal(contrastRatio("#123456", "#123456"), 1);
  const colors = solvedColors(createTheme(toInput(DEFAULTS)).css);
  for (const mode of Object.values(colors)) {
    for (const role of ["success", "warning", "danger", "info"]) {
      const measured = contrastRatio(mode[role], mode[`${role}-container`]);
      assert.ok(Number.isFinite(measured) && measured >= 4.5, `${role}: ${measured}`);
    }
    assert.ok(contrastRatio(mode.focus, mode["surface-raised"]) >= 3);
  }
});
