#!/usr/bin/env node
// Geometric lint for Format floor plan SVGs. Zero dependencies.
//
//   node floorplan-check.mjs plan.svg [more.svg] [--json] [--overlay <dir>]
//
// Rasterizes the plan on a 1-unit grid and reports drafting defects that a
// source read misses: unassigned floor (white voids), overlapping room fills,
// openings in the envelope with no door or window, doors drawn over solid
// wall, swings that cross walls or fixtures, and fixtures cut by walls.
// --overlay writes <name>.check.svg with each finding marked for inspection.
// Exit code 1 when any error is found. The checker understands the authoring
// subset documented in references/floorplan.md.

import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { basename, join } from "node:path";
import { fileURLToPath } from "node:url";

const LAYERS = ["rooms-floor-layer", "architectural-fixtures", "doors", "windows", "walls"];
const EXTERIOR_ROOM = /porch|balcony|terrace|courtyard|deck|patio|yard|stoop|garden/;

// ---------- parsing ----------

const attrs = (src) => {
  const out = {};
  for (const [, k, v] of src.matchAll(/([\w:-]+)\s*=\s*"([^"]*)"/g)) out[k] = v;
  return out;
};
const num = (v, d = 0) => (v === undefined ? d : Number.parseFloat(v));

export function parse(svg) {
  const elements = [];
  const stack = [];
  const roomShapeCounts = new Map();
  const structure = [];
  const body = svg.replace(/<!--[\s\S]*?-->/g, "");
  let viewBox = [0, 0, 1000, 700];
  for (const m of body.matchAll(/<(\/?)([a-zA-Z]+)([^>]*?)(\/?)>/g)) {
    const [, close, tag, rest, self] = m;
    if (close) {
      stack.pop();
      continue;
    }
    const a = attrs(rest);
    if (tag === "svg") {
      if (a.viewBox)
        viewBox = a.viewBox
          .trim()
          .split(/[\s,]+/)
          .map(Number);
      if (!self) stack.push({ tag, id: "svg" });
      continue;
    }
    const layer = stack.find((s) => LAYERS.includes(s.id))?.id;
    const room = stack.find((s) => s.id?.startsWith("room-"))?.id;
    if (tag === "g") {
      if (room && a.id?.startsWith("room-")) structure.push(`nested room group ${a.id} inside ${room}`);
      else if (room)
        structure.push(`${room} contains a nested <g>; the page build expects one shape per room group`);
      if (a.id?.startsWith("room-")) roomShapeCounts.set(a.id, roomShapeCounts.get(a.id) ?? 0);
      if (!self) stack.push({ tag, id: a.id });
      continue;
    }
    if (tag === "text" || tag === "tspan") structure.push("contains <text>; plans carry no labels");
    if (room) roomShapeCounts.set(room, (roomShapeCounts.get(room) ?? 0) + 1);
    elements.push({ tag, a, layer, room, index: elements.length });
    if (!self && !["path", "rect", "line", "circle", "ellipse", "polygon", "polyline"].includes(tag))
      stack.push({ tag });
  }
  for (const [id, n] of roomShapeCounts)
    if (n !== 1) structure.push(`${id} has ${n} shapes; use exactly one path per room group`);
  if (/#[0-9a-f]{3,8}\b|rgb\(|hsl\(/i.test(body))
    structure.push("hardcoded color found; use currentColor only");
  for (const l of LAYERS)
    if (!new RegExp(`<g[^>]*id="${l}"`).test(body)) structure.push(`missing layer <g id="${l}">`);
  return { elements, viewBox, structure };
}

// path → list of subpaths of points (arcs flattened)
function pathPoints(d) {
  const toks = d.match(/[a-zA-Z]|-?\d*\.?\d+(?:e-?\d+)?/g) ?? [];
  const subs = [];
  let cur = null;
  let x = 0;
  let y = 0;
  let sx = 0;
  let sy = 0;
  let cmd = "";
  let i = 0;
  const n = () => Number(toks[i++]);
  while (i < toks.length) {
    if (/[a-zA-Z]/.test(toks[i])) cmd = toks[i++];
    const rel = cmd === cmd.toLowerCase();
    const C = cmd.toUpperCase();
    if (C === "Z") {
      if (cur) cur.closed = true;
      x = sx;
      y = sy;
      continue;
    }
    if (C === "M") {
      const nx = n() + (rel ? x : 0);
      const ny = n() + (rel ? y : 0);
      x = sx = nx;
      y = sy = ny;
      cur = { pts: [[x, y]], closed: false };
      subs.push(cur);
      cmd = rel ? "l" : "L";
      continue;
    }
    if (!cur) {
      cur = { pts: [[x, y]], closed: false };
      subs.push(cur);
    }
    if (C === "L") {
      x = n() + (rel ? x : 0);
      y = n() + (rel ? y : 0);
    } else if (C === "H") x = n() + (rel ? x : 0);
    else if (C === "V") y = n() + (rel ? y : 0);
    else if (C === "A") {
      const rx = n();
      const ry = n();
      const rot = n();
      const large = n();
      const sweep = n();
      const ex = n() + (rel ? x : 0);
      const ey = n() + (rel ? y : 0);
      for (const p of arcPoints(x, y, rx, ry, rot, large, sweep, ex, ey)) cur.pts.push(p);
      x = ex;
      y = ey;
      cur.arc = { from: cur.pts[cur.pts.length - 1 - 0], start: null };
      continue;
    } else if (C === "C" || C === "S" || C === "Q" || C === "T") {
      const k = { C: 6, S: 4, Q: 4, T: 2 }[C];
      const v = Array.from({ length: k }, n);
      x = v[k - 2] + (rel ? x : 0);
      y = v[k - 1] + (rel ? y : 0);
    } else {
      i++;
      continue;
    }
    cur.pts.push([x, y]);
  }
  return subs;
}

function arcPoints(x1, y1, rx, ry, rotDeg, fa, fs, x2, y2) {
  if (!rx || !ry) return [[x2, y2]];
  const phi = (rotDeg * Math.PI) / 180;
  const cos = Math.cos(phi);
  const sin = Math.sin(phi);
  const dx = (x1 - x2) / 2;
  const dy = (y1 - y2) / 2;
  const x1p = cos * dx + sin * dy;
  const y1p = -sin * dx + cos * dy;
  rx = Math.abs(rx);
  ry = Math.abs(ry);
  const lam = (x1p * x1p) / (rx * rx) + (y1p * y1p) / (ry * ry);
  if (lam > 1) {
    rx *= Math.sqrt(lam);
    ry *= Math.sqrt(lam);
  }
  const num_ = rx * rx * ry * ry - rx * rx * y1p * y1p - ry * ry * x1p * x1p;
  const den = rx * rx * y1p * y1p + ry * ry * x1p * x1p;
  let co = Math.sqrt(Math.max(0, num_ / den));
  if (fa === fs) co = -co;
  const cxp = (co * rx * y1p) / ry;
  const cyp = (-co * ry * x1p) / rx;
  const cx = cos * cxp - sin * cyp + (x1 + x2) / 2;
  const cy = sin * cxp + cos * cyp + (y1 + y2) / 2;
  const ang = (ux, uy, vx, vy) => {
    const a = Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy);
    return a;
  };
  const t1 = ang(1, 0, (x1p - cxp) / rx, (y1p - cyp) / ry);
  let dt = ang((x1p - cxp) / rx, (y1p - cyp) / ry, (-x1p - cxp) / rx, (-y1p - cyp) / ry);
  if (!fs && dt > 0) dt -= 2 * Math.PI;
  if (fs && dt < 0) dt += 2 * Math.PI;
  const steps = Math.max(8, Math.ceil((Math.abs(dt) * Math.max(rx, ry)) / 3));
  const out = [];
  for (let s = 1; s <= steps; s++) {
    const t = t1 + (dt * s) / steps;
    out.push([
      cx + rx * Math.cos(t) * cos - ry * Math.sin(t) * sin,
      cy + rx * Math.cos(t) * sin + ry * Math.sin(t) * cos,
    ]);
  }
  return out;
}

// element → { polys: [[pts, closed]], kind }
function geometry(el) {
  const { tag, a } = el;
  if (tag === "rect") {
    const x = num(a.x);
    const y = num(a.y);
    const w = num(a.width);
    const h = num(a.height);
    return {
      kind: "area",
      polys: [
        {
          pts: [
            [x, y],
            [x + w, y],
            [x + w, y + h],
            [x, y + h],
          ],
          closed: true,
        },
      ],
    };
  }
  if (tag === "line")
    return {
      kind: "line",
      polys: [
        {
          pts: [
            [num(a.x1), num(a.y1)],
            [num(a.x2), num(a.y2)],
          ],
          closed: false,
        },
      ],
    };
  if (tag === "polygon" || tag === "polyline") {
    const v = (a.points ?? "")
      .trim()
      .split(/[\s,]+/)
      .map(Number);
    const pts = [];
    for (let i = 0; i + 1 < v.length; i += 2) pts.push([v[i], v[i + 1]]);
    return { kind: tag === "polygon" ? "area" : "line", polys: [{ pts, closed: tag === "polygon" }] };
  }
  if (tag === "circle" || tag === "ellipse") {
    const cx = num(a.cx);
    const cy = num(a.cy);
    const rx = tag === "circle" ? num(a.r) : num(a.rx);
    const ry = tag === "circle" ? num(a.r) : num(a.ry);
    const pts = [];
    for (let i = 0; i < 48; i++)
      pts.push([cx + rx * Math.cos((i / 48) * 2 * Math.PI), cy + ry * Math.sin((i / 48) * 2 * Math.PI)]);
    return { kind: "area", polys: [{ pts, closed: true }] };
  }
  if (tag === "path") {
    const subs = pathPoints(a.d ?? "");
    const closed = subs.length && subs.every((s) => s.closed);
    return { kind: closed ? "area" : "line", polys: subs };
  }
  return { kind: "none", polys: [] };
}

// ---------- raster ----------

class Grid {
  constructor(w, h, ox, oy, Type = Uint8Array) {
    Object.assign(this, { w, h, ox, oy });
    this.d = new Type(w * h);
  }
  idx(x, y) {
    const i = Math.floor(x - this.ox);
    const j = Math.floor(y - this.oy);
    return i < 0 || j < 0 || i >= this.w || j >= this.h ? -1 : j * this.w + i;
  }
  get(x, y) {
    const k = this.idx(x, y);
    return k < 0 ? 0 : this.d[k];
  }
}

function fillPolys(grid, polys, fn) {
  // even-odd scanline at cell centers
  let minY = Infinity;
  let maxY = -Infinity;
  const edges = [];
  for (const { pts } of polys) {
    for (let i = 0; i < pts.length; i++) {
      const [x1, y1] = pts[i];
      const [x2, y2] = pts[(i + 1) % pts.length];
      if (y1 === y2) continue;
      edges.push([x1, y1, x2, y2]);
      minY = Math.min(minY, y1, y2);
      maxY = Math.max(maxY, y1, y2);
    }
  }
  const j0 = Math.max(0, Math.floor(minY - grid.oy));
  const j1 = Math.min(grid.h - 1, Math.ceil(maxY - grid.oy));
  for (let j = j0; j <= j1; j++) {
    const cy = grid.oy + j + 0.5;
    const xs = [];
    for (const [x1, y1, x2, y2] of edges)
      if (cy >= Math.min(y1, y2) && cy < Math.max(y1, y2)) xs.push(x1 + ((cy - y1) * (x2 - x1)) / (y2 - y1));
    xs.sort((p, q) => p - q);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const i0 = Math.max(0, Math.ceil(xs[k] - grid.ox - 0.5));
      const i1 = Math.min(grid.w - 1, Math.floor(xs[k + 1] - grid.ox - 0.5));
      for (let i = i0; i <= i1; i++) fn(j * grid.w + i);
    }
  }
}

function strokePolys(grid, polys, half, fn) {
  for (const { pts, closed } of polys) {
    const segs = pts.length - (closed ? 0 : 1);
    for (let s = 0; s < segs; s++) {
      const [x1, y1] = pts[s];
      const [x2, y2] = pts[(s + 1) % pts.length];
      const len = Math.hypot(x2 - x1, y2 - y1);
      const steps = Math.max(1, Math.ceil(len * 2));
      for (let t = 0; t <= steps; t++) {
        const x = x1 + ((x2 - x1) * t) / steps;
        const y = y1 + ((y2 - y1) * t) / steps;
        for (let dy = -half; dy <= half; dy++)
          for (let dx = -half; dx <= half; dx++) {
            const k = grid.idx(x + dx, y + dy);
            if (k >= 0) fn(k);
          }
      }
    }
  }
}

function components(grid, mask, minArea) {
  const seen = new Uint8Array(mask.length);
  const out = [];
  const { w, h } = grid;
  for (let k = 0; k < mask.length; k++) {
    if (!mask[k] || seen[k]) continue;
    const q = [k];
    seen[k] = 1;
    let area = 0;
    let x0 = Infinity;
    let y0 = Infinity;
    let x1 = -Infinity;
    let y1 = -Infinity;
    while (q.length) {
      const c = q.pop();
      area++;
      const i = c % w;
      const j = (c - i) / w;
      x0 = Math.min(x0, i);
      x1 = Math.max(x1, i);
      y0 = Math.min(y0, j);
      y1 = Math.max(y1, j);
      for (const n of [c - 1, c + 1, c - w, c + w]) {
        if (n < 0 || n >= mask.length || seen[n] || !mask[n]) continue;
        if ((n === c - 1 && i === 0) || (n === c + 1 && i === w - 1)) continue;
        seen[n] = 1;
        q.push(n);
      }
    }
    if (area >= minArea) out.push({ area, x: x0 + grid.ox, y: y0 + grid.oy, w: x1 - x0 + 1, h: y1 - y0 + 1 });
  }
  return out;
}

// keep only cells whose (2r+1)^2 neighbourhood is entirely in mask (erosion)
function erode(grid, mask, r) {
  const { w, h } = grid;
  const sat = new Int32Array((w + 1) * (h + 1));
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++)
      sat[(j + 1) * (w + 1) + i + 1] =
        (mask[j * w + i] ? 1 : 0) +
        sat[j * (w + 1) + i + 1] +
        sat[(j + 1) * (w + 1) + i] -
        sat[j * (w + 1) + i];
  const out = new Uint8Array(mask.length);
  const full = (2 * r + 1) ** 2;
  for (let j = r; j < h - r; j++)
    for (let i = r; i < w - r; i++) {
      const a = sat[(j - r) * (w + 1) + i - r];
      const b = sat[(j - r) * (w + 1) + i + r + 1];
      const c = sat[(j + r + 1) * (w + 1) + i - r];
      const d = sat[(j + r + 1) * (w + 1) + i + r + 1];
      if (d - b - c + a === full) out[j * w + i] = 1;
    }
  return out;
}

const fmt = (b) =>
  `x=${Math.round(b.x)}..${Math.round(b.x + b.w)} y=${Math.round(b.y)}..${Math.round(b.y + b.h)}`;
const near = (p, q, tol = 1.5) => Math.hypot(p[0] - q[0], p[1] - q[1]) <= tol;
const label = (el) => {
  const a = el.a;
  if (el.tag === "rect") return `<rect x="${a.x}" y="${a.y}" width="${a.width}" height="${a.height}">`;
  if (el.tag === "line") return `<line ${a.x1},${a.y1} → ${a.x2},${a.y2}>`;
  if (el.tag === "circle" || el.tag === "ellipse") return `<${el.tag} cx="${a.cx}" cy="${a.cy}">`;
  if (el.tag === "path") return `<path d="${(a.d ?? "").slice(0, 40)}">`;
  return `<${el.tag} ${(a.points ?? "").slice(0, 40)}>`;
};

// ---------- checks ----------

export function check(svg) {
  const { elements, viewBox, structure } = parse(svg);
  const [ox, oy, vw, vh] = viewBox;
  const W = Math.ceil(vw);
  const H = Math.ceil(vh);
  const G = () => new Grid(W, H, ox, oy);
  const findings = [];
  const add = (level, rule, msg, box) => findings.push({ level, rule, msg, box });
  for (const s of structure) add("error", "structure", s);

  const wall = G();
  const win = G();
  const block = G();
  const roomCount = G();
  const roomId = new Grid(W, H, ox, oy, Int16Array);
  const fixture = new Grid(W, H, ox, oy, Int32Array);
  fixture.d.fill(-1);
  const rooms = [];

  for (const el of elements) {
    const g = geometry(el);
    el.g = g;
    if (el.layer === "walls") {
      fillPolys(wall, g.polys, (k) => (wall.d[k] = 1));
    } else if (el.layer === "windows" && g.kind === "area") {
      fillPolys(win, g.polys, (k) => (win.d[k] = 1));
    } else if (el.layer === "rooms-floor-layer" && el.room) {
      const r = rooms.length;
      rooms.push({ id: el.room, el, cells: 0 });
      fillPolys(roomCount, g.polys, (k) => {
        roomCount.d[k]++;
        if (roomCount.d[k] === 1) roomId.d[k] = r;
        rooms[r].cells++;
      });
    } else if (el.layer === "architectural-fixtures" && g.kind === "area") {
      fillPolys(fixture, g.polys, (k) => {
        if (fixture.d[k] < 0) fixture.d[k] = el.index;
      });
    }
  }

  // ----- doors -----
  const doorEls = elements.filter((e) => e.layer === "doors");
  const arcs = doorEls.filter((e) => e.tag === "path" && /[Aa]/.test(e.a.d ?? ""));
  const leaves = doorEls.filter((e) => e.tag === "line");
  const used = new Set();
  const swings = [];
  for (const arc of arcs) {
    const pts = arc.g.polys[0]?.pts ?? [];
    if (pts.length < 2) continue;
    const a0 = pts[0];
    const a1 = pts[pts.length - 1];
    const leaf = leaves.find((l) => {
      if (used.has(l)) return false;
      const [p, q] = l.g.polys[0].pts;
      return near(p, a0) || near(q, a0) || near(p, a1) || near(q, a1);
    });
    if (!leaf) {
      add("error", "door-arc", `swing arc ${label(arc)} has no matching leaf line sharing an endpoint`);
      continue;
    }
    used.add(leaf);
    const [p, q] = leaf.g.polys[0].pts;
    let tip;
    let hinge;
    if (near(p, a0) || near(p, a1)) [tip, hinge] = [p, q];
    else [tip, hinge] = [q, p];
    const jamb = near(tip, a0) ? a1 : a0;
    const r = Math.hypot(tip[0] - hinge[0], tip[1] - hinge[1]);
    const rj = Math.hypot(jamb[0] - hinge[0], jamb[1] - hinge[1]);
    const v1 = [(tip[0] - hinge[0]) / r, (tip[1] - hinge[1]) / r];
    const v2 = [(jamb[0] - hinge[0]) / rj, (jamb[1] - hinge[1]) / rj];
    const dot = v1[0] * v2[0] + v1[1] * v2[1];
    const name = `door at hinge ${hinge.map(Math.round).join(",")}`;
    if (Math.abs(r - rj) > 2)
      add(
        "error",
        "door-arc",
        `${name}: arc radius ${rj.toFixed(0)} ≠ leaf length ${r.toFixed(0)}; arc must be centred on the hinge`,
      );
    if (Math.abs(dot) > 0.12) add("warn", "door-arc", `${name}: swing is not a 90° quadrant`);
    swings.push({ arc, leaf, hinge, tip, jamb, r, v1, v2, name });
  }

  // blockers for the envelope flood: walls, windows, doors (leaf+arc closes an opening), sliders
  for (let k = 0; k < block.d.length; k++) block.d[k] = wall.d[k] | win.d[k];
  for (const e of doorEls) {
    const isSwing = swings.some((s) => s.arc === e || s.leaf === e);
    // sliders are drawn as offset leaves inside the opening; seal the band they occupy
    strokePolys(block, e.g.polys, isSwing ? 1 : 4, (k) => (block.d[k] = 1));
  }
  for (const s of swings)
    strokePolys(block, [{ pts: [s.hinge, s.jamb], closed: false }], 1, (k) => (block.d[k] = 1));

  // ----- envelope flood from the canvas edge -----
  const outside = new Uint8Array(W * H);
  const q = [];
  for (let i = 0; i < W; i++) q.push(i, (H - 1) * W + i);
  for (let j = 0; j < H; j++) q.push(j * W, j * W + W - 1);
  while (q.length) {
    const c = q.pop();
    if (outside[c] || block.d[c]) continue;
    outside[c] = 1;
    const i = c % W;
    if (i > 0) q.push(c - 1);
    if (i < W - 1) q.push(c + 1);
    if (c >= W) q.push(c - W);
    if (c < W * (H - 1)) q.push(c + W);
  }

  // rooms that should be enclosed but leak to outside
  for (const [r, room] of rooms.entries()) {
    if (EXTERIOR_ROOM.test(room.id)) continue;
    const leak = new Uint8Array(W * H);
    let n = 0;
    fillPolys(roomCount, room.el.g.polys, (k) => {
      if (outside[k]) {
        leak[k] = 1;
        n++;
      }
    });
    if (n > room.cells * 0.02) {
      const comp = components(roomCount, leak, 1).sort((a, b) => b.area - a.area)[0];
      add(
        "error",
        "envelope",
        `${room.id} is open to the outside: the envelope has a gap with no wall, window or door (leaking area ${fmt(comp)})`,
        comp,
      );
    }
    void r;
  }

  // unassigned interior floor (white voids)
  const interior = new Uint8Array(W * H);
  for (let k = 0; k < interior.length; k++)
    interior[k] = !outside[k] && !block.d[k] && !roomCount.d[k] ? 1 : 0;
  // r=6 ignores door thresholds and cased openings inside wall thickness (≤ 12px)
  for (const c of components(roomCount, erode(roomCount, interior, 6), 1)) {
    const box = { x: c.x - 6, y: c.y - 6, w: c.w + 12, h: c.h + 12 };
    add(
      "error",
      "void",
      `enclosed floor with no room fill at ${fmt(box)}; extend a room path or add a room`,
      box,
    );
  }

  // overlapping room fills (outside wall thickness)
  const overlap = new Uint8Array(W * H);
  for (let k = 0; k < overlap.length; k++) overlap[k] = roomCount.d[k] > 1 && !wall.d[k] && !win.d[k] ? 1 : 0;
  for (const c of components(roomCount, erode(roomCount, overlap, 2), 1)) {
    const box = { x: c.x - 2, y: c.y - 2, w: c.w + 4, h: c.h + 4 };
    const ids = new Set();
    for (const room of rooms) {
      let hit = false;
      fillPolys(roomCount, room.el.g.polys, (k) => {
        const i = k % W;
        const j = (k - i) / W;
        if (i >= c.x - ox && i < c.x - ox + c.w && j >= c.y - oy && j < c.y - oy + c.h && overlap[k])
          hit = true;
      });
      if (hit) ids.add(room.id);
    }
    add(
      "error",
      "overlap",
      `room fills overlap (${[...ids].join(", ")}) at ${fmt(box)}; rooms must tile without double-shading`,
      box,
    );
  }

  // ----- per-door checks -----
  for (const s of swings) {
    const { hinge, r, v1, v2, name } = s;
    let wallHits = 0;
    const fixtureHits = new Map();
    let hb = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
    const x0 = Math.floor(hinge[0] - r);
    const y0 = Math.floor(hinge[1] - r);
    for (let y = y0; y <= hinge[1] + r; y++)
      for (let x = x0; x <= hinge[0] + r; x++) {
        const px = x + 0.5 - hinge[0];
        const py = y + 0.5 - hinge[1];
        const d = Math.hypot(px, py);
        if (d > r - 1.5 || d < 3) continue;
        // inside the quadrant spanned by v1, v2, inset 2.5 from both radii
        const c1 = v1[0] * py - v1[1] * px;
        const c2 = v2[0] * py - v2[1] * px;
        const s12 = v1[0] * v2[1] - v1[1] * v2[0];
        const inside = s12 > 0 ? c1 > 2.5 && c2 < -2.5 : c1 < -2.5 && c2 > 2.5;
        if (!inside) continue;
        if (wall.get(x + 0.5, y + 0.5)) {
          wallHits++;
          hb = {
            x0: Math.min(hb.x0, x),
            y0: Math.min(hb.y0, y),
            x1: Math.max(hb.x1, x),
            y1: Math.max(hb.y1, y),
          };
        }
        const f = fixture.get(x + 0.5, y + 0.5);
        if (f >= 0 && fixture.d[fixture.idx(x + 0.5, y + 0.5)] >= 0)
          fixtureHits.set(f, (fixtureHits.get(f) ?? 0) + 1);
      }
    if (wallHits > 4) {
      const box = { x: hb.x0, y: hb.y0, w: hb.x1 - hb.x0 + 1, h: hb.y1 - hb.y0 + 1 };
      add(
        "error",
        "swing-wall",
        `${name}: swing passes through a wall at ${fmt(box)}; flip the swing or move the door`,
        box,
      );
    }
    for (const [f, n] of fixtureHits)
      if (n > 6) {
        const el = elements[f];
        const pb = bbox(el.g.polys);
        add(
          "error",
          "swing-fixture",
          `${name}: swing hits fixture ${label(el)}; door swings must clear fixtures, counters and stairs`,
          pb,
        );
      }

    // closed position must sit in a wall opening, flanked by jambs
    const chord = [s.hinge, s.jamb];
    let solid = 0;
    for (let t = 0.15; t <= 0.85; t += 0.05) {
      const x = chord[0][0] + (chord[1][0] - chord[0][0]) * t;
      const y = chord[0][1] + (chord[1][1] - chord[0][1]) * t;
      // sample the wall band on the side away from the open leaf
      for (const off of [-4, -2, 0]) {
        const sx = x + v1[0] * off;
        const sy = y + v1[1] * off;
        if (wall.get(sx, sy)) {
          solid++;
          break;
        }
      }
    }
    if (solid >= 4) {
      const box = bbox([{ pts: chord }]);
      add(
        "error",
        "door-opening",
        `${name}: door is drawn over a solid wall; cut a gap in the wall the width of the leaf`,
        pad(box, 6),
      );
    }
    const jambed = (p, dir) => {
      for (let o = 1; o <= 7; o++)
        for (const off of [-6, -4, -2, 0, 2])
          if (
            wall.get(p[0] + dir[0] * o + v1[0] * off, p[1] + dir[1] * o + v1[1] * off) ||
            win.get(p[0] + dir[0] * o + v1[0] * off, p[1] + dir[1] * o + v1[1] * off)
          )
            return true;
      return false;
    };
    if (!jambed(s.hinge, [-v2[0], -v2[1]]) || !jambed(s.jamb, v2))
      add(
        "warn",
        "door-jamb",
        `${name}: one side of the opening has no wall within 7px; a door should sit between two jambs`,
        pad(bbox([{ pts: chord }]), 8),
      );
  }

  // sliding / pocket / bifold doors: anything in doors not part of a swing
  for (const e of doorEls) {
    if (swings.some((s) => s.arc === e || s.leaf === e)) continue;
    if (e.tag === "path" && /[Aa]/.test(e.a.d ?? "")) continue;
    let n = 0;
    let hit = 0;
    strokePolys(wall, e.g.polys, 0, (k) => {
      n++;
      if (wall.d[k]) hit++;
    });
    if (n && hit / n > 0.4)
      add(
        "error",
        "door-opening",
        `${label(e)} slider/pocket door is drawn over solid wall; cut the opening`,
        pad(bbox(e.g.polys), 6),
      );
  }

  // fixtures cut by walls, or straddling rooms
  for (const el of elements) {
    if (el.layer !== "architectural-fixtures" || el.g.kind !== "area") continue;
    let n = 0;
    let w = 0;
    const per = new Map();
    fillPolys(wall, el.g.polys, (k) => {
      n++;
      if (wall.d[k]) w++;
      else if (roomCount.d[k]) per.set(roomId.d[k], (per.get(roomId.d[k]) ?? 0) + 1);
    });
    if (n && w > 6 && w / n > 0.05)
      add(
        "error",
        "fixture-wall",
        `fixture ${label(el)} runs into a wall (${Math.round((100 * w) / n)}% covered)`,
        bbox(el.g.polys),
      );
    const sig = [...per.entries()].filter(([, c]) => c > n * 0.2 && c > 40);
    if (sig.length > 1 && !EXTERIOR_ROOM.test(sig.map(([r]) => rooms[r].id).join(" ")))
      add(
        "warn",
        "fixture-rooms",
        `fixture ${label(el)} straddles ${sig.map(([r]) => rooms[r].id).join(" and ")}`,
        bbox(el.g.polys),
      );
  }

  return { findings, viewBox };
}

function bbox(polys) {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const { pts } of polys)
    for (const [x, y] of pts) {
      x0 = Math.min(x0, x);
      y0 = Math.min(y0, y);
      x1 = Math.max(x1, x);
      y1 = Math.max(y1, y);
    }
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}
const pad = (b, p) => ({ x: b.x - p, y: b.y - p, w: b.w + 2 * p, h: b.h + 2 * p });

export function overlay(svg, findings) {
  const marks = findings
    .filter((f) => f.box)
    .map((f, i) => {
      const c = f.level === "error" ? "#d0021b" : "#f5a623";
      const b = f.box;
      return `<rect x="${b.x}" y="${b.y}" width="${Math.max(b.w, 4)}" height="${Math.max(b.h, 4)}" fill="${c}" fill-opacity="0.18" stroke="${c}" stroke-width="2"/><text x="${b.x + 2}" y="${b.y - 3}" font-size="12" fill="${c}" font-family="sans-serif">${i + 1} ${f.rule}</text>`;
    })
    .join("\n");
  return svg
    .replace(/<\/svg>\s*$/, `<g id="floorplan-check">\n${marks}\n</g>\n</svg>\n`)
    .replace("<svg", '<svg color="#1d2a35" style="background:#fff"');
}

// ---------- cli ----------

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const args = process.argv.slice(2);
  const json = args.includes("--json");
  const oi = args.indexOf("--overlay");
  const odir = oi >= 0 ? args[oi + 1] : null;
  const files = args.filter((a, i) => !a.startsWith("--") && (oi < 0 || i !== oi + 1));
  if (!files.length) {
    console.error("usage: floorplan-check.mjs plan.svg [...] [--json] [--overlay <dir>]");
    process.exit(2);
  }
  let errors = 0;
  const report = {};
  for (const file of files) {
    const svg = readFileSync(file, "utf8");
    const { findings } = check(svg);
    report[file] = findings;
    errors += findings.filter((f) => f.level === "error").length;
    if (odir) {
      mkdirSync(odir, { recursive: true });
      const name = `${basename(file, ".svg")}-${basename(join(file, ".."))}.check.svg`;
      writeFileSync(join(odir, name), overlay(svg, findings));
    }
    if (!json) {
      const e = findings.filter((f) => f.level === "error").length;
      const w = findings.length - e;
      console.log(`${e ? "✗" : "✓"} ${file}  ${e} error(s), ${w} warning(s)`);
      findings.forEach((f, i) => console.log(`  ${i + 1}. [${f.level}] ${f.rule}: ${f.msg}`));
    }
  }
  if (json) console.log(JSON.stringify(report, null, 2));
  process.exit(errors ? 1 : 0);
}
