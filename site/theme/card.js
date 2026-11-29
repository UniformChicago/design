// Draws the brand's preview image on a canvas: the name and the solved swatches in light and dark. It
// paints from the solved colors, not from the page, so the picture is the same whatever the viewer shows.
export const ROLES = ["primary", "link", "brand", "border-strong"];
const MARGIN = 48;
const GAP = 16;

// The swatch row inside one half of a card `width` wide: every rectangle (relative to the half's left
// edge) stays between the margins, so nothing is clipped at the seam.
export function swatchLayout(width, count = ROLES.length) {
  const half = width / 2;
  const size = Math.min(112, Math.floor((half - 2 * MARGIN - (count - 1) * GAP) / count));
  return Array.from({ length: count }, (_, i) => ({ x: MARGIN + i * (size + GAP), size }));
}

function roundRect(context, x, y, w, h, r) {
  context.beginPath();
  context.moveTo(x + r, y);
  context.arcTo(x + w, y, x + w, y + h, r);
  context.arcTo(x + w, y + h, x, y + h, r);
  context.arcTo(x, y + h, x, y, r);
  context.arcTo(x, y, x + w, y, r);
  context.closePath();
}

// Sets the largest font up to `size` px at which `text` fits in `max` px.
function fit(context, weight, size, family, text, max) {
  for (let px = size; px > 10; px -= 1) {
    context.font = `${weight} ${px}px ${family}`;
    if (context.measureText(text).width <= max) return px;
  }
  return 10;
}

// canvas: the target; model: { name, colors: { light, dark }, labels, font }.
export function drawCard(canvas, { name, colors, labels, font }) {
  const context = canvas.getContext("2d");
  const { width, height } = canvas;
  const family = font?.trim() || "sans-serif";
  const half = width / 2;
  const inner = half - 2 * MARGIN;
  const swatches = swatchLayout(width);
  context.clearRect(0, 0, width, height);
  ["light", "dark"].forEach((mode, index) => {
    const c = colors[mode];
    const left = index * half;
    context.fillStyle = c.surface;
    context.fillRect(left, 0, half, height);
    context.textBaseline = "alphabetic";
    context.textAlign = "start";
    context.fillStyle = c["on-surface-muted"];
    context.font = `600 24px ${family}`;
    context.fillText(labels[mode].toUpperCase(), left + MARGIN, 88);
    // The name, shrunk to leave room for the brand dot.
    context.fillStyle = c["on-surface"];
    const px = fit(context, 700, 76, family, name, inner - 40);
    context.fillText(name, left + MARGIN, 190);
    const end = left + MARGIN + context.measureText(name).width;
    context.fillStyle = c.brand;
    context.beginPath();
    context.arc(end + 18, 190 - px * 0.1, Math.max(5, px * 0.12), 0, Math.PI * 2);
    context.fill();
    // Swatches: the role's solved color with a specimen, and its name underneath at a size that fits.
    ROLES.forEach((role, i) => {
      const { x, size } = swatches[i];
      const y = 250;
      context.fillStyle = c[role];
      roundRect(context, left + x, y, size, size, 14);
      context.fill();
      context.lineWidth = 2;
      context.strokeStyle = c.border;
      context.stroke();
      context.fillStyle = role === "primary" ? c["on-primary"] : c["on-surface"];
      context.font = `700 30px ${family}`;
      context.textAlign = "center";
      context.fillText("Aa", left + x + size / 2, y + size / 2 + 10);
      context.fillStyle = c["on-surface-muted"];
      fit(context, 500, 18, family, role, size + GAP - 2);
      context.fillText(role, left + x + size / 2, y + size + 30);
      context.textAlign = "start";
    });
    // A button, as the brand draws it.
    context.fillStyle = c.primary;
    roundRect(context, left + MARGIN, 450, 200, 64, 12);
    context.fill();
    context.fillStyle = c["on-primary"];
    context.font = `600 24px ${family}`;
    context.textAlign = "center";
    context.fillText(labels.button, left + MARGIN + 100, 490);
    context.textAlign = "start";
  });
  context.fillStyle = colors.dark["on-surface-muted"];
  context.font = `500 18px ${family}`;
  context.textAlign = "end";
  context.fillText(labels.footer, width - 32, height - 28);
  context.textAlign = "start";
}
