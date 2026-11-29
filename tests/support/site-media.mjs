import { readFile } from "node:fs/promises";

// The reference pages name their sample photos /media/..., where the built docs site serves them. A page opened
// from the repository server (/workflows/map.html) has no /media, so a spec that counts console errors serves
// the same files from site/media for it.
const TYPES = { ".webp": "image/webp", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".mp4": "video/mp4" };

export async function serveSiteMedia(page) {
  await page.route("**/media/**", async (route) => {
    const { pathname } = new URL(route.request().url());
    try {
      const body = await readFile(new URL(`../../site${pathname}`, import.meta.url));
      const type = TYPES[pathname.slice(pathname.lastIndexOf("."))] ?? "application/octet-stream";
      await route.fulfill({ body, contentType: type });
    } catch {
      await route.continue();
    }
  });
}
