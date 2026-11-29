// design theme <name> --primary #hex […]   |   design theme --from <share link, state or brand.json>
// Calls the shipped theme function (dist/theme.js) and prints its report.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { theme as loadTheme } from "./kit.mjs";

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
  if (args["from-image"] !== undefined)
    throw new UsageError(
      "Image extraction is available in the theme builder: https://design.uniformrealestate.com/theme/. Copy its share link, then run theme --from <share-link> --out brand.css.",
    );
  const [name] = args.positionals;
  let input;
  if (args.from) {
    input = (await resolveThemeInput(args.from, io)).input;
    if (name && !("keys" in input)) input = { ...input, name };
  } else {
    if (!name) throw new UsageError("theme needs a name or --from input");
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
