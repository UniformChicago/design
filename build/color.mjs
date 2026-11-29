// Color math for the token build: sRGB, OKLab and OKLCH conversion, gamut mapping, alpha compositing,
// WCAG 2 contrast, APCA (advisory) and color-vision-deficiency simulation. No dependencies.
//
// Conventions: an "rgb" color is [r, g, b] in gamma-encoded sRGB, each 0..1. OKLCH is [L, C, h] with
// L in 0..1, C >= 0 and h in degrees. Hex strings are "#rrggbb".

export const clamp = (x, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x));

export function parseHex(hex) {
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!m) throw new Error(`Not a 6-digit hex color: ${hex}`);
  return [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16) / 255);
}

export const toHex = (rgb) =>
  "#" +
  rgb
    .map((c) =>
      Math.round(clamp(c) * 255)
        .toString(16)
        .padStart(2, "0"),
    )
    .join("");

// Round a color to what CSS will actually render (8 bits per channel).
export const quantize = (rgb) => parseHex(toHex(rgb));

const toLinear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const fromLinear = (c) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);
export const linear = (rgb) => rgb.map(toLinear);
export const gamma = (lin) => lin.map(fromLinear);

// OKLab (Björn Ottosson, 2020), from linear sRGB.
export function linearToOklab([r, g, b]) {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

export function oklabToLinear([L, a, b]) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
}

export const rgbToOklab = (rgb) => linearToOklab(linear(rgb));

export function rgbToOklch(rgb) {
  const [L, a, b] = rgbToOklab(rgb);
  const C = Math.hypot(a, b);
  const h = C < 1e-6 ? 0 : ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360;
  return [L, C, h];
}

export function oklchToOklab([L, C, h]) {
  const r = (h * Math.PI) / 180;
  return [L, C * Math.cos(r), C * Math.sin(r)];
}

const inGamutLinear = (lin, eps = 1e-6) => lin.every((c) => c >= -eps && c <= 1 + eps);
export const inGamut = (lch) => inGamutLinear(oklabToLinear(oklchToOklab(lch)));

// Map an OKLCH color into sRGB by reducing chroma at constant lightness and hue (binary search), the
// approach of CSS Color 4 without its final clip tolerance. Lightness outside 0..1 is clamped first.
export function gamutMap([L, C, h]) {
  L = clamp(L);
  if (L <= 0) return [0, 0, 0];
  if (L >= 1) return [1, 1, 1];
  if (inGamut([L, C, h])) return gamma(oklabToLinear(oklchToOklab([L, C, h])).map((c) => clamp(c)));
  let lo = 0;
  let hi = C;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (inGamut([L, mid, h])) lo = mid;
    else hi = mid;
  }
  return gamma(oklabToLinear(oklchToOklab([L, lo, h])).map((c) => clamp(c)));
}

export const oklchToHex = (lch) => toHex(gamutMap(lch));
export const hexToOklch = (hex) => rgbToOklch(parseHex(hex));

// Source-over compositing of a translucent color onto an opaque one.
export const composite = (fg, alpha, bg) => fg.map((c, i) => c * alpha + bg[i] * (1 - alpha));

// WCAG 2 relative luminance and contrast ratio.
export function luminance(rgb) {
  const [r, g, b] = linear(rgb);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

// APCA-W3 0.0.98G lightness contrast (Lc). Advisory only: WCAG 2 ratios are the gate.
export function apca(text, background) {
  const Y = (rgb) => {
    const [r, g, b] = rgb.map((c) => clamp(c) ** 2.4);
    const y = 0.2126729 * r + 0.7151522 * g + 0.072175 * b;
    return y > 0.022 ? y : y + (0.022 - y) ** 1.414;
  };
  const yt = Y(text);
  const yb = Y(background);
  if (Math.abs(yb - yt) < 0.0005) return 0;
  let sapc;
  if (yb > yt) {
    sapc = (yb ** 0.56 - yt ** 0.57) * 1.14;
    return sapc < 0.1 ? 0 : (sapc - 0.027) * 100;
  }
  sapc = (yb ** 0.65 - yt ** 0.62) * 1.14;
  return sapc > -0.1 ? 0 : (sapc + 0.027) * 100;
}

// Perceptual difference: Euclidean distance in OKLab (deltaE OK), on the 0..1 lightness scale.
export function deltaE(a, b) {
  const [l1, a1, b1] = rgbToOklab(a);
  const [l2, a2, b2] = rgbToOklab(b);
  return Math.hypot(l1 - l2, a1 - a2, b1 - b2);
}

// Color-vision-deficiency simulation: Machado, Oliveira and Fernandes (2009), severity 1.0, applied to
// linear sRGB and clipped back into gamut.
export const CVD = {
  protanopia: [
    [0.152286, 1.052583, -0.204868],
    [0.114503, 0.786281, 0.099216],
    [-0.003882, -0.048116, 1.051998],
  ],
  deuteranopia: [
    [0.367322, 0.860646, -0.227968],
    [0.280085, 0.672501, 0.047413],
    [-0.01182, 0.04294, 0.968881],
  ],
  tritanopia: [
    [1.255528, -0.076749, -0.178779],
    [-0.078411, 0.930809, 0.147602],
    [0.004733, 0.691367, 0.3039],
  ],
};

export function simulate(rgb, type) {
  const m = CVD[type];
  if (!m) throw new Error(`Unknown deficiency: ${type}`);
  const lin = linear(rgb);
  return gamma(m.map((row) => clamp(row[0] * lin[0] + row[1] * lin[1] + row[2] * lin[2])));
}
