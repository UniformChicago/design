// Every word the builder's script writes. The English defaults register with the kit's string catalog
// (dist/strings.js), so a page can translate them with UniformStrings.add() like any other kit text.
// Markup text in index.html is the page's own.
export const EN = {
  "theme.status.solving": "Checking your colors…",
  "theme.status.ready": "Preview updated. {pass} of {total} checks pass.",
  "theme.status.stale": "Showing the last valid colors. Fix the highlighted fields to update.",
  "theme.status.shared": "Colors restored from the share link.",
  "theme.status.copied": "Share link copied.",
  "theme.status.copiedSnippet": "Install snippet copied.",
  "theme.status.copyFailed": "Copying failed. Select the text and copy it yourself.",
  "theme.status.downloaded": "{file} downloaded.",
  "theme.status.imageReading": "Reading the image…",
  "theme.status.imageNone": "No clear colors found in that image. Try a logo or a photo with more color.",
  "theme.status.imageFailed": "That file could not be read as an image. Choose a PNG, JPEG or WebP file.",
  "theme.status.imageSvg":
    "SVG files are not supported. Export your logo as a PNG, JPEG or WebP file and choose that.",
  "theme.logo.hint":
    "PNG, JPEG or WebP; SVG is not supported. The image is read in this browser and never leaves your device.",
  "theme.status.preparing": "Preparing your brand…",
  "theme.status.imageFound": {
    one: "Found {count} color in the image. Tap it to use it.",
    other: "Found {count} colors in the image. Tap one to use it.",
  },
  "theme.status.imageApplied": "{slot} set to {color}.",
  "theme.status.imageAppliedAll": "Primary, secondary and tertiary set from the image.",
  "theme.status.workerFallback": "Checking on this page instead of in the background.",
  "theme.slot.primary": "Primary",
  "theme.slot.secondary": "Secondary",
  "theme.slot.tertiary": "Tertiary",
  "theme.slot.neutral": "Neutral",
  "theme.material.frosted": "Frosted",
  "theme.material.glass": "Glass",
  "theme.material.solid": "Solid",
  "theme.error.nameRequired": "Enter a brand name.",
  "theme.error.name": "Use lowercase letters, digits and hyphens, starting with a letter.",
  "theme.error.shipped": "That name belongs to a brand the kit ships. Choose another name.",
  "theme.error.required": "Enter a {slot} color.",
  "theme.error.color": "Enter the {slot} color as six hex digits, like #1b6a8a.",
  "theme.error.input": "The builder could not solve those inputs. Change a color and try again.",
  "theme.error.unreachable": "No version of these colors can meet the contrast rules. Try a different color.",
  "theme.error.share": "That share link could not be read, so the builder started from its sample colors.",
  "theme.error.unknown": "The colors could not be checked. Change a color and try again.",
  "theme.error.summary": "There is a problem",
  "theme.error.summaryIntro": "Fix these before you download or copy:",
  "theme.error.unsupported":
    "This browser cannot apply a brand to the preview, so the preview stays unstyled.",
  "theme.summary.pass": "Every check passes",
  "theme.summary.fail": {
    one: "{count} check fails",
    other: "{count} checks fail",
  },
  "theme.summary.pairs": "{count} contrast pairs checked in light and dark, at standard and more contrast.",
  "theme.checks.mode.light": "Light",
  "theme.checks.mode.dark": "Dark",
  "theme.checks.contrast.standard": "Standard",
  "theme.checks.contrast.more": "More contrast",
  "theme.checks.headingRoles": "Contrast by role",
  "theme.checks.headingMoved": "Roles the solver moved",
  "theme.checks.headingGlass": "Glass opacity",
  "theme.checks.headingCvd": "Color vision",
  "theme.checks.pass": "Pass",
  "theme.checks.fail": "Fail",
  "theme.checks.colMode": "Mode",
  "theme.checks.colContrast": "Contrast",
  "theme.checks.colOn": "Drawn on",
  "theme.checks.colRatio": "Ratio",
  "theme.checks.colNeeds": "Needs",
  "theme.checks.colResult": "Result",
  "theme.checks.pairsPass": {
    one: "{count} pair, all pass",
    other: "{count} pairs, all pass",
  },
  "theme.checks.pairsFail": {
    one: "{count} pair, {failing} fail",
    other: "{count} pairs, {failing} fail",
  },
  "theme.checks.state.hover": "hover",
  "theme.checks.state.pressed": "pressed",
  "theme.checks.kind.text": "text",
  "theme.checks.kind.ui": "control",
  "theme.checks.kind.decorative": "decorative",
  "theme.checks.kind.indicator": "indicator",
  "theme.checks.movedNone": "No roles moved. Your colors met every rule as picked.",
  "theme.checks.movedBrand": "Brand roles the solver moved",
  "theme.checks.movedSystem":
    "Meaning roles the solver moved (success, warning, danger, info, focus, charts)",
  "theme.checks.colRole": "Role",
  "theme.checks.colLightness": "Lightness",
  "theme.checks.movedRow": "{from} to {to} ({by})",
  "theme.checks.glassNote": "Tint opacity the solver chose so text stays readable over any backdrop.",
  "theme.checks.colFrosted": "Frosted",
  "theme.checks.colGlass": "Glass",
  "theme.checks.colSolid": "Solid",
  "theme.checks.cvdIntro": "The five chart colors and the status colors stay apart under {types}.",
  "theme.checks.cvdTypes": "normal vision, protanopia, deuteranopia and tritanopia",
  "theme.checks.colSmallest": "Smallest difference",
  "theme.checks.colWithOther": "Against the other color",
  "theme.checks.colStatus": "Against status colors",
  "theme.checks.cvdNeeds": "Needs at least {a}, {b} and {c}.",
  "theme.checks.apcaNote": "APCA is advisory and never fails a theme.",
  "theme.glass.opacity": "{material} tint at {percent} opacity",
  "theme.image.alt": "Preview image of the {name} brand: swatches in light and dark.",
  "theme.image.light": "Light",
  "theme.image.dark": "Dark",
  "theme.image.footer": "Uniform Design",
  "theme.copy.label": "Copy",
  "theme.chart.title": "Listings by quarter",
  "theme.chart.q1": "Q1",
  "theme.chart.q2": "Q2",
  "theme.chart.q3": "Q3",
  "theme.chart.q4": "Q4",
  "theme.chart.active": "Active",
  "theme.chart.pending": "Pending",
  "theme.chart.closed": "Closed",
};

// A translator for the page. With strings.js loaded it follows the catalog (including any language the
// adopter registered); without it the English defaults answer.
export function translator(scope = document.documentElement) {
  const catalog = globalThis.UniformStrings;
  if (catalog) {
    catalog.define(EN);
    return catalog.translator(scope, { defaults: EN });
  }
  return (key, values = {}) => {
    let text = EN[key];
    if (text && typeof text === "object")
      text = new Intl.PluralRules("en").select(values.count) === "one" ? text.one : text.other;
    return (text ?? key).replace(/\{(\w+)\}/g, (_, name) => {
      const value = values[name];
      return typeof value === "number" ? new Intl.NumberFormat("en").format(value) : (value ?? "");
    });
  };
}
