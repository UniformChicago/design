#!/usr/bin/env node
// Kit-authored scripts must contain no HTML or code injection sinks, so a page can enforce
// Trusted Types (`require-trusted-types-for 'script'`) without a policy for the kit.
// Scans interactions/*.js (with parts/), atmosphere/*.js and agent/*.mjs. Comments are ignored; string
// contents are ignored except where a string itself names a sink (el["innerHTML"], an on*
// attribute name, or a string handed to a timer).
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const SCANNED = [
  ["interactions", /\.js$/],
  ["interactions/parts", /\.js$/],
  ["atmosphere", /\.js$/],
  ["agent", /\.mjs$/],
];

// Identifier-level sinks: any use is a violation.
const IDENTIFIERS = [
  "innerHTML",
  "outerHTML",
  "insertAdjacentHTML",
  "createContextualFragment",
  "parseFromString",
  "setHTMLUnsafe",
  "parseHTMLUnsafe",
  "srcdoc",
  "eval",
  "writeln",
];
// Property names that must not appear as bracket-access or attribute-name strings either.
const STRING_SINKS = new Set(["innerHTML", "outerHTML", "insertAdjacentHTML", "srcdoc", "setHTMLUnsafe"]);

// Returns { code, text }: `code` has comments removed and string/template/regex bodies blanked;
// `text` has only comments removed. Both keep line structure so positions map to line numbers.
export function strip(source) {
  let code = "";
  let text = "";
  const out = (c, t = c) => {
    code += c;
    text += t;
  };
  const blank = (c) => (c === "\n" ? "\n" : " ");
  // Stack of template-literal brace depths, so `${ ... }` expressions are scanned as code.
  const templates = [];
  let depth = 0;
  let prevSignificant = "";
  let i = 0;
  const n = source.length;
  const readTemplateBody = () => {
    // Positioned just after a backtick or just after the closing brace of a `${}`.
    while (i < n) {
      const c = source[i];
      if (c === "\\") {
        out(blank(c), c);
        i++;
        if (i < n) out(blank(source[i]), source[i]);
        i++;
      } else if (c === "`") {
        out("`");
        i++;
        prevSignificant = "`";
        return;
      } else if (c === "$" && source[i + 1] === "{") {
        out("${");
        i += 2;
        templates.push(depth);
        depth = 0;
        return;
      } else {
        out(blank(c), c);
        i++;
      }
    }
  };
  while (i < n) {
    const c = source[i];
    const next = source[i + 1];
    if (c === "/" && next === "/") {
      while (i < n && source[i] !== "\n") i++;
    } else if (c === "/" && next === "*") {
      i += 2;
      while (i < n && !(source[i] === "*" && source[i + 1] === "/")) {
        if (source[i] === "\n") out("\n");
        i++;
      }
      i += 2;
    } else if (c === '"' || c === "'") {
      out(c);
      i++;
      while (i < n && source[i] !== c && source[i] !== "\n") {
        if (source[i] === "\\") {
          out(" ", source[i]);
          i++;
        }
        out(blank(source[i]), source[i]);
        i++;
      }
      out(c);
      i++;
      prevSignificant = c;
    } else if (c === "`") {
      out("`");
      i++;
      readTemplateBody();
    } else if (c === "{") {
      depth++;
      out(c);
      i++;
      prevSignificant = c;
    } else if (c === "}") {
      if (templates.length && depth === 0) {
        out("}");
        i++;
        depth = templates.pop();
        readTemplateBody();
      } else {
        depth--;
        out(c);
        i++;
        prevSignificant = c;
      }
    } else if (c === "/" && /[=(,:;!&|?{}[\n+\-*%<>~^]|^$|return$/.test(prevSignificant)) {
      // A regular expression literal: blank its body so quotes inside it cannot confuse the scan.
      out("/");
      i++;
      let inClass = false;
      while (i < n && source[i] !== "\n" && (inClass || source[i] !== "/")) {
        if (source[i] === "\\") {
          out(" ", source[i]);
          i++;
        } else if (source[i] === "[") inClass = true;
        else if (source[i] === "]") inClass = false;
        out(blank(source[i]), source[i]);
        i++;
      }
      out("/");
      i++;
      prevSignificant = "/";
    } else {
      out(c);
      if (!/\s/.test(c)) {
        // Track a trailing word so `return /re/` is read as a regex and `a / b` as division.
        if (/[A-Za-z_$]/.test(c)) {
          let j = i;
          while (j < n && /[\w$]/.test(source[j])) j++;
          const word = source.slice(i, j);
          out(source.slice(i + 1, j));
          i = j;
          prevSignificant = word === "return" || word === "typeof" ? "return" : "a";
          continue;
        }
        prevSignificant = c === ")" || c === "]" || /\d/.test(c) ? "a" : c;
      }
      i++;
    }
  }
  return { code, text };
}

const lineOf = (s, index) => s.slice(0, index).split("\n").length;

export function lintSource(source) {
  const { code, text } = strip(source);
  const problems = [];
  const add = (index, message, haystack = code) => problems.push({ line: lineOf(haystack, index), message });
  for (const name of IDENTIFIERS) {
    const re = new RegExp(`(?<![\\w$])${name}(?![\\w$])`, "g");
    for (const m of code.matchAll(re)) {
      const before = code.slice(0, m.index);
      const after = code.slice(m.index + name.length);
      if (name === "eval") {
        if (/^\s*\(/.test(after)) add(m.index, "eval()");
      } else if (name === "writeln") {
        if (/\.\s*$/.test(before)) add(m.index, "document.writeln");
      } else add(m.index, name);
    }
  }
  for (const m of code.matchAll(/(?<![\w$])document\s*\.\s*write(?![\w$])/g)) add(m.index, "document.write");
  for (const m of code.matchAll(/(?<![\w$])(?:new\s+)?Function\s*\(/g)) add(m.index, "Function constructor");
  for (const m of code.matchAll(/(?<![\w$])(setTimeout|setInterval)\s*\(\s*(["'`])/g))
    add(m.index, `${m[1]} with a string`);
  // Strings that name a sink: el["innerHTML"], setAttribute("srcdoc", ...), setAttribute("onclick", ...).
  for (const m of text.matchAll(/(["'`])((?:[^"'`\\\n]|\\.)*)\1/g)) {
    const value = m[2].trim();
    if (STRING_SINKS.has(value)) add(m.index, `"${value}" used as a property or attribute name`, text);
  }
  for (const m of text.matchAll(/setAttribute(?:NS)?\s*\(\s*(?:[^,()]*,\s*)?(["'`])\s*(on[a-z]+)\s*\1/gi))
    add(m.index, `setAttribute("${m[2]}") event handler attribute`, text);
  for (const m of text.matchAll(/createElement\s*\(\s*(["'`])\s*script\s*\1/gi))
    add(m.index, 'createElement("script")', text);
  return problems.sort((a, b) => a.line - b.line);
}

export function scannedFiles() {
  const files = [];
  for (const [dir, pattern] of SCANNED) {
    for (const name of readdirSync(join(ROOT, dir)).sort())
      if (pattern.test(name)) files.push(join(ROOT, dir, name));
  }
  return files;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const failures = [];
  const files = scannedFiles();
  for (const file of files)
    for (const p of lintSource(readFileSync(file, "utf8")))
      failures.push(`${relative(ROOT, file)}:${p.line}: ${p.message}`);
  if (failures.length) {
    console.error(failures.map((f) => `  ✗ ${f}`).join("\n"));
    console.error(`${failures.length} injection sink(s) in kit scripts.`);
    process.exit(1);
  }
  console.log(`No HTML or code injection sinks in ${files.length} kit scripts.`);
}
