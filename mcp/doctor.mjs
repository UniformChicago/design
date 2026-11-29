// Static scan of file contents an agent passes in. Nothing here touches the file system: the caller supplies
// text, so the scan sees only what it was given. It reuses the markup linter and adds checks for the habits
// that break the kit's rules in application code. Bounded and advisory; it is not an accessibility audit.
import { lintDesign } from "./source.mjs";

export const DOCTOR_LIMITS = Object.freeze({
  files: 50,
  fileChars: 200000,
  totalChars: 1000000,
  findings: 200,
});

const MARKUP = /\.(?:html?|jsx|tsx|vue|svelte|astro|njk|erb|php|liquid|hbs)$/i;
const SCRIPT = /\.(?:m?js|cjs|jsx|tsx?|vue|svelte|astro)$/i;
const STYLE = /\.(?:css|pcss|scss|less)$/i;
const lineOf = (text, index) => text.slice(0, index).split("\n").length;
const PROPERTY_WITH_COLOR =
  /(?:color|background(?:-color)?|border(?:-[a-z]+)?|outline|fill|stroke|box-shadow|text-shadow)\s*:[^;{]*$/i;

export function doctor(files, catalog, renames = {}) {
  const renamedClasses = renames.classes || {};
  const renamedProperties = renames.customProperties || {};
  const out = [];
  let total = 0;
  for (const file of files) {
    total += file.content.length;
    const text = file.content;
    const findings = [];
    const add = (index, rule, message) => findings.push({ line: lineOf(text, index), rule, message });
    for (const f of lintDesign(text, catalog)) {
      // A name renamed for 1.0 gets a more helpful finding below.
      const old = /^Unknown (\S+)\./.exec(f.message)?.[1];
      if (f.rule === "unknown-class" && old && Object.hasOwn(renamedClasses, old)) continue;
      if (f.rule === "unknown-token" && old && Object.hasOwn(renamedProperties, old)) continue;
      findings.push({ line: f.line, rule: f.rule, message: f.message });
    }
    for (const m of text.matchAll(/className\s*=\s*["']([^"']*)["']/g))
      for (const cls of m[1].split(/\s+/))
        if (cls.startsWith("u-") && !catalog.classes.includes(cls) && !Object.hasOwn(renamedClasses, cls))
          add(
            m.index,
            "unknown-class",
            `Unknown ${cls}. Query the catalog for supported classes; do not invent u-* names.`,
          );
    const seenNames = new Set();
    for (const m of text.matchAll(/(?<![\w-])(?:u-[a-z0-9_-]+|--u-[a-z0-9-]+)/g)) {
      const table = m[0].startsWith("--") ? renamedProperties : renamedClasses;
      if (!Object.hasOwn(table, m[0]) || seenNames.has(m[0])) continue;
      if (catalog.classes.includes(m[0]) || catalog.customProperties?.includes(m[0])) continue;
      seenNames.add(m[0]);
      add(m.index, "renamed", `${m[0]} was renamed to ${table[m[0]]}.`);
    }
    if (MARKUP.test(file.path) || /<\/?[a-z][\w-]*[\s>]/i.test(text)) {
      for (const m of text.matchAll(/\s(on[a-z]+)\s*=\s*["']/gi))
        add(
          m.index,
          "inline-handler",
          `Remove the ${m[1]} attribute and attach the listener from a script (strict CSP).`,
        );
      for (const m of text.matchAll(/(?:href|src|action)\s*=\s*["']\s*javascript:/gi))
        add(m.index, "javascript-url", "Remove the javascript: URL (strict CSP).");
      for (const m of text.matchAll(/(?:src|href)\s*=\s*["']\s*data:/gi))
        add(m.index, "data-uri", "Serve the file from your own origin instead of a data: URI (strict CSP).");
      if (
        /<html[\s>]/i.test(text) &&
        /\bu-[a-z]/.test(text) &&
        !/(?:design|core|uniform|app|site|tokens|vars)\.css|design\.embed/.test(text)
      )
        add(
          0,
          "stylesheet",
          "The page uses u-* classes but links no kit stylesheet (design.css, or core.css with the modules you use).",
        );
      for (const m of text.matchAll(
        /class\s*=\s*["'][^"']*\b(?:is|has)-(?:open|active|selected|expanded|disabled|loading)\b/g,
      ))
        add(m.index, "state-class", "Express runtime state with ARIA or data-u-state, never a class.");
    }
    if (SCRIPT.test(file.path)) {
      for (const m of text.matchAll(
        /\.(?:innerHTML|outerHTML)\s*\+?=(?!=)|insertAdjacentHTML\s*\(|document\.write\s*\(/g,
      ))
        add(
          m.index,
          "html-sink",
          "Build nodes and use textContent for values that came from a user or a server.",
        );
      for (const m of text.matchAll(/\.style\.(?!setProperty)\w+\s*=(?!=)|\.style\.cssText\s*=/g))
        add(
          m.index,
          "inline-style",
          "Set a data attribute or class and style it from a stylesheet using --u-* tokens.",
        );
    }
    if (STYLE.test(file.path)) {
      for (const m of text.matchAll(/\b(?:rgba?|hsla?|oklch|oklab|lab|lch|color)\(\s*[\d.]/gi)) {
        const before = text.slice(Math.max(0, text.lastIndexOf("\n", m.index), m.index - 160), m.index);
        if (PROPERTY_WITH_COLOR.test(before))
          add(m.index, "raw-color", "Use a semantic --u-* color token instead of a literal color.");
      }
      for (const m of text.matchAll(/!important/g))
        add(
          m.index,
          "important",
          "Avoid !important; the kit's cascade layers let your rules win without it.",
        );
    }
    const seen = new Set();
    const unique = findings
      .filter((f) => {
        const key = `${f.line}|${f.rule}|${f.message}`;
        return seen.has(key) ? false : (seen.add(key), true);
      })
      .sort((a, b) => a.line - b.line);
    out.push({ path: file.path, findings: unique });
  }
  const count = out.reduce((n, f) => n + f.findings.length, 0);
  let budget = DOCTOR_LIMITS.findings;
  const shown = out.map((f) => {
    const kept = f.findings.slice(0, Math.max(0, budget));
    budget -= kept.length;
    return { path: f.path, findings: kept };
  });
  return {
    summary: {
      files: files.length,
      characters: total,
      findings: count,
      truncated: count > DOCTOR_LIMITS.findings,
    },
    files: shown,
    scope:
      "Bounded static checks of the text given; run browser and accessibility checks in the application.",
  };
}
