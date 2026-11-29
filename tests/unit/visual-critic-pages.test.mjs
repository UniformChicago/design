// The screenshot critic must see every built page: each built HTML file is listed or
// deliberately excluded with a reason, and each Playground pattern has its deep link.
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { builtUrls, pageList, exclusion, matches } from "../../scripts/visual-critic/pages.mjs";
import { routes } from "../../build/patterns.mjs";

const SITE = fileURLToPath(new URL("../../_site", import.meta.url));

test("every built page is listed or excluded with a reason", { skip: !existsSync(SITE) }, () => {
  const listed = new Set(pageList(SITE).map((p) => p.url));
  for (const url of builtUrls(SITE)) {
    assert.ok(listed.has(url) || exclusion(url), `${url} is built but not in the critic's page list`);
  }
});

test(
  "docs home, tools, Playground examples and every pattern deep link are listed",
  { skip: !existsSync(SITE) },
  () => {
    const urls = pageList(SITE).map((p) => p.url);
    for (const url of ["/", "/docs/", "/icons/", "/theme/", "/agent/", "/playground/"])
      assert.ok(urls.includes(url), `${url} missing`);
    for (const route of routes) assert.ok(urls.includes(`/playground/#${route.id}`), route.id);
    assert.ok(
      urls.some((u) => /^\/playground\/examples\/property-/.test(u)),
      "property pages missing",
    );
    assert.equal(new Set(pageList(SITE).map((p) => p.id)).size, urls.length, "page ids must be unique");
  },
);

test("globs limit the list", () => {
  assert.ok(matches("/docs/card/", "/docs/*"));
  assert.ok(matches("/theme/", "/,/theme/"));
  assert.ok(!matches("/icons/", "/,/theme/"));
  assert.ok(matches("/anything", undefined));
});
