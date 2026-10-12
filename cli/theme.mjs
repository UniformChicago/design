// design theme <name> --primary #hex […]   |   design theme --from <share link, state or brand.json>
// design theme --from-image <file.png> [name]
// Calls the shipped theme function (dist/theme.js) and prints its report.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { basename, extname, resolve } from "node:path";
import { theme as loadTheme } from "./kit.mjs";
import { decodePng, imageFormat } from "./png.mjs";

export class UsageError extends Error {}

// A share state from a raw state, a full link (query or fragment) or a path to a brand/input JSON file.
export async function resolveThemeInput(value, { cwd }) {
  const api = await loadTheme();
  const path = resolve(cwd, value);
  if (/\.json$/i.test(value) || (existsSync(path) && !/^https?:/.test(value))) {
    if (!existsSync(path)) throw new UsageError(`${value}: no such file`);
    let json;
    try {
      json = JSON.parse(readFileSync(path, "utf8"));
    } catch (error) {
      throw new UsageError(`${value}: not valid JSON (${error.message})`);
    }
    return { input: json, source: value };
  }
  const candidates = [value];
  try {
    const url = new URL(value);
    candidates.push(decodeURIComponent(url.hash.replace(/^#/, "")));
    for (const [, v] of url.searchParams) candidates.push(v);
    for (const part of url.hash.replace(/^#/, "").split(/[&?]/))
      candidates.push(decodeURIComponent(part.replace(/^[^=]*=/, "")));
  } catch {
    // not a URL: the value itself is the state
  }
  const errors = [];
  for (const candidate of candidates) {
    if (!/^\d+\./.test(candidate)) continue;
    try {
      return { input: api.fromShareState(candidate), source: candidate };
    } catch (error) {
      errors.push(error.message);
    }
  }
  throw new UsageError(errors[0] || `${value}: not a share link, share state or JSON file`);
}

const slug = (text) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^[^a-z]+|-+$/g, "") || "brand";

export async function imageColors(file, { cwd, count = 4 }) {
  const api = await loadTheme();
  const path = resolve(cwd, file);
  if (!existsSync(path)) throw new UsageError(`${file}: no such file`);
  const buffer = readFileSync(path);
  const format = imageFormat(buffer);
  if (format !== "png")
    throw new UsageError(
      `${file}: ${format === "unknown" ? "not a recognized image" : `${format.toUpperCase()} images are not supported`}. The command line decodes PNG only; convert the image to PNG, or use the theme builder page, which reads any image the browser can.`,
    );
  const image = decodePng(buffer);
  return api.colorsFromPixels(image.data, image.width, image.height, { count });
}

// One-paragraph summary of a report.
export function summarize(report, input) {
  const lines = [];
  const failing = report.pairs.filter((p) => !p.pass);
  lines.push(`Theme "${report.brand}": ${report.pass ? "pass" : "FAIL"}`);
  lines.push(
    `  Contrast   ${report.pairs.length - failing.length} of ${report.pairs.length} pairs meet the policy (light and dark, standard and more contrast)`,
  );
  for (const p of failing.slice(0, 20))
    lines.push(
      `    fails    ${p.mode}/${p.contrast} ${p.role} on ${p.on}${p.state ? ` (${p.state})` : ""}: ${p.ratio} (needs ${p.needs})`,
    );
  if (failing.length > 20) lines.push(`    … and ${failing.length - 20} more`);
  const cvd = report.cvd;
  const worst = cvd.combos.reduce((a, b) => (b.minDifference < a.minDifference ? b : a), cvd.combos[0]);
  lines.push(
    `  Charts     color-vision check ${cvd.pass ? "passes" : "FAILS"} (${cvd.simulated.join(", ")}); smallest difference ${worst ? worst.minDifference.toFixed(3) : "n/a"}, needs ${cvd.needs.minDifference}`,
  );
  if (report.moved.length) {
    const roles = [...new Set(report.moved.map((m) => m.role))];
    lines.push(
      `  Moved      ${report.moved.length} role setting${report.moved.length === 1 ? "" : "s"} to meet contrast: ${roles.join(", ")}`,
    );
    for (const m of report.moved.slice(0, 8))
      lines.push(
        `    ${m.mode}/${m.contrast} ${m.role}: lightness ${m.lightness.toFixed(3)} → ${m.solvedLightness.toFixed(3)}`,
      );
    if (report.moved.length > 8) lines.push(`    … and ${report.moved.length - 8} more`);
  } else lines.push("  Moved      no roles; every preference met the policy as given");
  lines.push(`  Material   ${report.glass.material}`);
  if (input?.colors)
    lines.push(
      `  Colors     ${Object.entries(input.colors)
        .map(([slot, value]) => `${slot} ${Array.isArray(value) ? `oklch(${value.join(" ")})` : value}`)
        .join(", ")}`,
    );
  return lines.join("\n");
}

// Builds the theme and returns { theme, input, share }. Throws UsageError on invalid input.
export async function buildTheme(input) {
  const api = await loadTheme();
  let result;
  try {
    result = api.createTheme(input);
  } catch (error) {
    throw new UsageError(error.message);
  }
  let share = null;
  if (!("keys" in input)) {
    try {
      share = api.shareState(input);
    } catch {
      share = null;
    }
  }
  return { theme: result, input, share };
}

export async function theme(args, io) {
  const [name] = args.positionals;
  let input;
  if (args.from) {
    input = (await resolveThemeInput(args.from, io)).input;
    if (name && !("keys" in input)) input = { ...input, name };
  } else if (args["from-image"]) {
    const colors = await imageColors(args["from-image"], io);
    if (!colors.length)
      throw new UsageError(`${args["from-image"]}: no usable colors (the image is blank, white or black)`);
    io.err(`Colors found: ${colors.map((c) => `${c.color} (${Math.round(c.share * 100)}%)`).join(", ")}`);
    const slots = ["primary", "secondary", "tertiary"];
    input = {
      name: name || slug(basename(args["from-image"], extname(args["from-image"]))),
      colors: Object.fromEntries(colors.slice(0, 3).map((c, i) => [slots[i], c.color])),
    };
  } else {
    if (!name) throw new UsageError("theme needs a name, --from or --from-image");
    if (!args.primary) throw new UsageError("theme needs --primary #rrggbb");
    const colors = { primary: args.primary };
    for (const slot of ["secondary", "tertiary", "neutral"]) if (args[slot]) colors[slot] = args[slot];
    input = { name, colors };
  }
  if (args.material && !("keys" in input)) input = { ...input, material: args.material };
  const { theme: result, share } = await buildTheme(input);
  const summary = summarize(result.report, "keys" in input ? null : input);
  const writeOut = args.out || args.tokens || args.brand;
  const say = writeOut || args.json ? io.out : io.err;
  if (args.json) {
    io.out(JSON.stringify({ brand: result.brand, share, report: result.report }, null, 2));
  } else {
    say(summary);
    if (share) say(`  Share      ${share}`);
  }
  if (!result.report.pass) {
    io.err("\nThe theme does not meet the contrast policy; nothing was written.");
    return 1;
  }
  const write = (file, text, what) => {
    const path = resolve(io.cwd, file);
    if (existsSync(path) && !args.force) throw new UsageError(`${file} exists; pass --force to replace it`);
    writeFileSync(path, text);
    io.out(`Wrote ${what} ${file}`);
  };
  if (args.out) write(args.out, result.css, "stylesheet");
  if (args.tokens) write(args.tokens, `${JSON.stringify(result.dtcg, null, 2)}\n`, "DTCG tokens");
  if (args.brand) write(args.brand, `${JSON.stringify(result.brand, null, 2)}\n`, "brand file");
  if (!writeOut && !args.json) io.out(result.css.replace(/\n?$/, ""));
  if (args.out)
    io.out(
      `\nLink it after design.css and set the brand on the page:\n  <link rel="stylesheet" href="${args.out}" />\n  <html data-u-brand="${result.brand.name}">`,
    );
  return 0;
}
