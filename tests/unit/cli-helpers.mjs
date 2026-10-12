// Shared helpers for the command-line tests: an in-process runner with captured output, temp folders and
// a small PNG encoder.
import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { crc32, deflateSync } from "node:zlib";
import { main } from "../../cli/main.mjs";

export async function run(argv, cwd) {
  const out = [];
  const err = [];
  const code = await main(argv, { cwd, out: (t) => out.push(t), err: (t) => err.push(t) });
  return { code, out: out.join("\n"), err: err.join("\n") };
}

export const temp = (prefix = "uniform-cli-") => mkdtempSync(join(tmpdir(), prefix));

export function files(root, map) {
  for (const [path, text] of Object.entries(map)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  return root;
}

const chunk = (type, data) => {
  const head = Buffer.alloc(8);
  head.writeUInt32BE(data.length, 0);
  head.write(type, 4, "latin1");
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([Buffer.from(type, "latin1"), data])) >>> 0, 0);
  return Buffer.concat([head, data, crc]);
};

const paeth = (a, b, c) => {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  return pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
};

// Encodes rows of already-packed bytes ({ width, height, depth, color, rows: Buffer[] }), cycling through
// the five filters so the decoder's unfiltering is exercised. `interlaced` takes rows per Adam7 pass.
export function encodePng({ width, height, depth, color, rows, passes, palette, transparency, bpp = 1 }) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = depth;
  ihdr[9] = color;
  ihdr[12] = passes ? 1 : 0;
  const filtered = [];
  const filterRows = (list) => {
    let previous = Buffer.alloc(list[0]?.length || 0);
    list.forEach((row, index) => {
      const filter = index % 5;
      const out = Buffer.alloc(row.length);
      for (let i = 0; i < row.length; i++) {
        const a = i >= bpp ? row[i - bpp] : 0;
        const b = previous[i];
        const c = i >= bpp ? previous[i - bpp] : 0;
        const predictor = [0, a, b, (a + b) >> 1, paeth(a, b, c)][filter];
        out[i] = (row[i] - predictor) & 255;
      }
      filtered.push(Buffer.from([filter]), out);
      previous = row;
    });
  };
  if (passes) for (const pass of passes) if (pass.length) filterRows(pass);
  if (!passes) filterRows(rows);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    ...(palette ? [chunk("PLTE", palette)] : []),
    ...(transparency ? [chunk("tRNS", transparency)] : []),
    chunk("IDAT", deflateSync(Buffer.concat(filtered))),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

// An 8-bit RGB image from a function (x, y) => [r, g, b].
export function rgbPng(width, height, pixel) {
  const rows = [];
  for (let y = 0; y < height; y++)
    rows.push(Buffer.from(Array.from({ length: width }, (_, x) => pixel(x, y)).flat()));
  return encodePng({ width, height, depth: 8, color: 2, rows, bpp: 3 });
}
