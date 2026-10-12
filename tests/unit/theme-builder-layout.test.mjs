import { test } from "node:test";
import assert from "node:assert/strict";
import { swatchLayout, ROLES } from "../../site/theme/card.js";
import { installSnippet } from "../../site/theme/model.js";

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
