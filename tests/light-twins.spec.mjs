import { existsSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { test, expect } from "@playwright/test";

// Light mode swaps every home photo for its light twin, so each photo must have one on disk in every size
// and format. A photo added without its twin would show a broken image in light mode.
const SITE = process.env.UNIFORM_SITE_URL;
const root = new URL("../site/media/", import.meta.url).pathname;
const photos = [];
const walk = (dir) => {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path);
    else if (/-(480|960|1600|2048)\.(jpg|webp)$/.test(name) && !name.includes("-light-"))
      photos.push(path.slice(root.length));
  }
};
walk(root);

test("every media photo swaps to a light twin that exists", async ({ page }) => {
  await page.goto(SITE + "/");
  const swapped = await page.evaluate(
    (urls) => urls.map((url) => UniformDocsTheme.swapUrl(`/media/${url}`, true)),
    photos,
  );
  expect(photos.length).toBeGreaterThan(100);
  swapped.forEach((url, i) => {
    const twin = url.replace(/^\/media\//, "");
    const hero = /^hero\//.test(photos[i]);
    // The hero set names its own light image; everything else gains -light before the size.
    if (!hero) expect(twin, photos[i]).not.toBe(photos[i]);
    expect(existsSync(join(root, twin)), `${photos[i]} -> ${twin}`).toBe(true);
  });
});
