// A PNG decoder on node:zlib: every color type, bit depths 1 to 16, palettes with transparency and
// Adam7 interlacing. Returns { width, height, data } with 8-bit RGBA pixels.
import { inflateSync } from "node:zlib";

const SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const CHANNELS = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 };
const ADAM7 = [
  [0, 0, 8, 8],
  [4, 0, 8, 8],
  [0, 4, 4, 8],
  [2, 0, 4, 4],
  [0, 2, 2, 4],
  [1, 0, 2, 2],
  [0, 1, 1, 2],
];

export function imageFormat(buffer) {
  if (buffer.subarray(0, 8).equals(SIGNATURE)) return "png";
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return "jpeg";
  if (
    buffer.subarray(0, 4).toString("latin1") === "RIFF" &&
    buffer.subarray(8, 12).toString("latin1") === "WEBP"
  )
    return "webp";
  if (buffer.subarray(0, 3).toString("latin1") === "GIF") return "gif";
  return "unknown";
}

export function decodePng(buffer) {
  if (!buffer.subarray(0, 8).equals(SIGNATURE)) throw new Error("not a PNG file");
  let at = 8;
  let header;
  let palette;
  let transparency;
  const idat = [];
  while (at + 8 <= buffer.length) {
    const length = buffer.readUInt32BE(at);
    const type = buffer.subarray(at + 4, at + 8).toString("latin1");
    const data = buffer.subarray(at + 8, at + 8 + length);
    if (data.length !== length) throw new Error("PNG is truncated");
    at += 12 + length;
    if (type === "IHDR")
      header = {
        width: data.readUInt32BE(0),
        height: data.readUInt32BE(4),
        depth: data[8],
        color: data[9],
        interlace: data[12],
      };
    else if (type === "PLTE") palette = data;
    else if (type === "tRNS") transparency = data;
    else if (type === "IDAT") idat.push(data);
    else if (type === "IEND") break;
  }
  if (!header) throw new Error("PNG has no header");
  const { width, height, depth, color, interlace } = header;
  const channels = CHANNELS[color];
  if (!channels || ![1, 2, 4, 8, 16].includes(depth))
    throw new Error(`unsupported PNG color type ${color}/${depth}`);
  if (color === 3 && !palette) throw new Error("PNG palette is missing");
  if (width * height > 40_000_000) throw new Error("PNG is too large");
  const raw = inflateSync(Buffer.concat(idat));
  const bitsPerPixel = channels * depth;
  const bpp = Math.max(1, bitsPerPixel >> 3);
  const out = new Uint8Array(width * height * 4);
  const max = (1 << depth) - 1;

  let offset = 0;
  const pass = (x0, y0, dx, dy) => {
    const w = Math.ceil((width - x0) / dx);
    const h = Math.ceil((height - y0) / dy);
    if (w <= 0 || h <= 0) return;
    const stride = Math.ceil((w * bitsPerPixel) / 8);
    let previous = new Uint8Array(stride);
    for (let row = 0; row < h; row++) {
      const filter = raw[offset];
      const line = Uint8Array.from(raw.subarray(offset + 1, offset + 1 + stride));
      if (line.length !== stride) throw new Error("PNG image data is truncated");
      offset += 1 + stride;
      for (let i = 0; i < stride; i++) {
        const a = i >= bpp ? line[i - bpp] : 0;
        const b = previous[i];
        const c = i >= bpp ? previous[i - bpp] : 0;
        if (filter === 1) line[i] = (line[i] + a) & 255;
        else if (filter === 2) line[i] = (line[i] + b) & 255;
        else if (filter === 3) line[i] = (line[i] + ((a + b) >> 1)) & 255;
        else if (filter === 4) {
          const p = a + b - c;
          const pa = Math.abs(p - a);
          const pb = Math.abs(p - b);
          const pc = Math.abs(p - c);
          line[i] = (line[i] + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c)) & 255;
        } else if (filter !== 0) throw new Error(`bad PNG filter ${filter}`);
      }
      previous = line;
      const sample = (index) => {
        if (depth === 16) return line[index * 2];
        if (depth === 8) return line[index];
        const bit = index * depth;
        const v = (line[bit >> 3] >> (8 - depth - (bit & 7))) & max;
        return color === 3 ? v : Math.round((v * 255) / max);
      };
      const raw16 = (index) => (depth === 16 ? line[index * 2] * 256 + line[index * 2 + 1] : null);
      for (let col = 0; col < w; col++) {
        const x = x0 + col * dx;
        const y = y0 + row * dy;
        const o = (y * width + x) * 4;
        const s = col * channels;
        let r;
        let g;
        let b2;
        let alpha = 255;
        if (color === 0 || color === 4) {
          r = g = b2 = sample(s);
          if (color === 4) alpha = sample(s + 1);
          else if (transparency) {
            const key = transparency.readUInt16BE(0);
            const value = depth === 16 ? raw16(s) : depth === 8 ? line[s] : (sample(s) * max) / 255;
            if (Math.round(value) === key) alpha = 0;
          }
        } else if (color === 2 || color === 6) {
          r = sample(s);
          g = sample(s + 1);
          b2 = sample(s + 2);
          if (color === 6) alpha = sample(s + 3);
          else if (transparency && transparency.length >= 6) {
            const key = [0, 2, 4].map((k) => transparency.readUInt16BE(k));
            const value =
              depth === 16 ? [raw16(s), raw16(s + 1), raw16(s + 2)] : [line[s], line[s + 1], line[s + 2]];
            if (value.every((v, k) => v === key[k])) alpha = 0;
          }
        } else {
          const index = sample(s);
          r = palette[index * 3];
          g = palette[index * 3 + 1];
          b2 = palette[index * 3 + 2];
          if (transparency && index < transparency.length) alpha = transparency[index];
        }
        out[o] = r;
        out[o + 1] = g;
        out[o + 2] = b2;
        out[o + 3] = alpha;
      }
    }
  };
  if (interlace === 1) for (const [x0, y0, dx, dy] of ADAM7) pass(x0, y0, dx, dy);
  else pass(0, 0, 1, 1);
  return { width, height, data: out };
}
