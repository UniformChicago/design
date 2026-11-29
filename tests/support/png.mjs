import { inflateSync } from "node:zlib";

// Minimal PNG reader for Playwright screenshots (8-bit, non-interlaced, RGB or RGBA): pixel(x, y) → [r, g, b].
export function readPng(buffer) {
  let at = 8;
  let header = null;
  const data = [];
  while (at < buffer.length) {
    const length = buffer.readUInt32BE(at);
    const type = buffer.toString("ascii", at + 4, at + 8);
    const body = buffer.subarray(at + 8, at + 8 + length);
    if (type === "IHDR")
      header = { width: body.readUInt32BE(0), height: body.readUInt32BE(4), depth: body[8], color: body[9] };
    if (type === "IDAT") data.push(body);
    at += 12 + length;
  }
  if (!header || header.depth !== 8 || ![2, 6].includes(header.color)) throw new Error("unsupported PNG");
  const bpp = header.color === 6 ? 4 : 3;
  const stride = header.width * bpp;
  const raw = inflateSync(Buffer.concat(data));
  const out = Buffer.alloc(stride * header.height);
  for (let y = 0; y < header.height; y++) {
    const filter = raw[y * (stride + 1)];
    for (let x = 0; x < stride; x++) {
      const value = raw[y * (stride + 1) + 1 + x];
      const left = x >= bpp ? out[y * stride + x - bpp] : 0;
      const up = y ? out[(y - 1) * stride + x] : 0;
      const upLeft = y && x >= bpp ? out[(y - 1) * stride + x - bpp] : 0;
      let predicted = 0;
      if (filter === 1) predicted = left;
      else if (filter === 2) predicted = up;
      else if (filter === 3) predicted = (left + up) >> 1;
      else if (filter === 4) {
        const p = left + up - upLeft;
        const [pa, pb, pc] = [Math.abs(p - left), Math.abs(p - up), Math.abs(p - upLeft)];
        predicted = pa <= pb && pa <= pc ? left : pb <= pc ? up : upLeft;
      }
      out[y * stride + x] = (value + predicted) & 255;
    }
  }
  return {
    width: header.width,
    height: header.height,
    pixel: (x, y) => [0, 1, 2].map((c) => out[y * stride + x * bpp + c] / 255),
  };
}

// page.screenshot, retried when Chromium drops the capture ("Unable to capture screenshot"), a protocol
// error under load that says nothing about the page. Any other failure is thrown at once.
export async function capture(page, options) {
  for (let attempt = 1; ; attempt++) {
    try {
      return await page.screenshot(options);
    } catch (error) {
      if (attempt === 5 || !/Unable to capture screenshot/.test(error.message)) throw error;
      // A tab that lost the foreground to another worker's cannot be captured; bring it back and try again.
      await page.bringToFront();
      await page.waitForTimeout(500);
    }
  }
}
