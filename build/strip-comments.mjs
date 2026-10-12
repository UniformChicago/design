// Source-to-source edits on JavaScript that must never change what the code does, made with a real parser
// (the Babel parser Prettier ships) so text inside strings, template literals, regular expressions and block
// comments is never touched. Each result is parsed again and must have the same syntax tree as the input
// (comments and positions aside), or the edit throws.
//   stripLineComments(text, name)   removes `//` comments that have a line to themselves
//   indentLines(text, by, name)     indents every line that does not start inside a string or template
import { parsers } from "prettier/plugins/babel";

const parse = (text) => parsers.babel.parse(text, {});
// Positions and comments differ by design after an edit; everything else must match.
const POSITIONAL = new Set([
  "comments",
  "leadingComments",
  "trailingComments",
  "innerComments",
  "loc",
  "start",
  "end",
  "range",
  "parenStart", // extra.parenStart and extra.trailingComma are offsets
  "trailingComma",
  "errors",
  "__contentEnd", // prettier's own position bookkeeping
]);
const shape = (ast) => JSON.stringify(ast, (key, value) => (POSITIONAL.has(key) ? undefined : value));
const same = (ast, out, name, edit) => {
  if (shape(parse(out)) !== shape(ast)) throw new Error(`${name}: ${edit} changed the code`);
  return out;
};

export function stripLineComments(text, name = "source") {
  const ast = parse(text);
  let out = text;
  for (const comment of [...ast.comments].reverse()) {
    if (comment.type !== "CommentLine") continue;
    const lineStart = text.lastIndexOf("\n", comment.start - 1) + 1;
    if (text.slice(lineStart, comment.start).trim()) continue;
    const end = text[comment.end] === "\n" ? comment.end + 1 : comment.end;
    out = out.slice(0, lineStart) + out.slice(end);
  }
  return same(ast, out, name, "comment stripping");
}

export function indentLines(text, by, name = "source") {
  const ast = parse(text);
  const literals = [];
  const walk = (node) => {
    if (!node || typeof node !== "object") return;
    if (Array.isArray(node)) return node.forEach(walk);
    if (node.type === "TemplateLiteral" || node.type === "StringLiteral")
      literals.push([node.start, node.end]);
    for (const [key, value] of Object.entries(node)) if (!POSITIONAL.has(key)) walk(value);
  };
  walk(ast.program);
  const inside = (at) => literals.some(([start, end]) => start < at && at < end);
  const pad = " ".repeat(by);
  let out = "";
  let at = 0;
  for (const line of text.split(/(?<=\n)/)) {
    out += line.trim() && !inside(at) ? pad + line : line;
    at += line.length;
  }
  return same(ast, out, name, "indenting");
}
