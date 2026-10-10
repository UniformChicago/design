// A small CSS reader for the kit's own stylesheets: enough structure for lint rules and generated
// variants (embed, compat), not a general-purpose parser. Comments are dropped.
//   rule      { type: "rule", selector, body }
//   block at  { type: "at", name, prelude, children }   @media, @supports, @layer, @container, @scope
//   raw at    { type: "raw", name, prelude, body }       @keyframes, @font-face, @property
//   statement { type: "statement", text }                @layer a, b;  @import …;
const BLOCK_AT = new Set(["media", "supports", "layer", "container", "scope", "starting-style"]);

export function parse(css) {
  let i = 0;
  const skipString = () => {
    const quote = css[i++];
    while (i < css.length && css[i] !== quote) i += css[i] === "\\" ? 2 : 1;
    i++;
  };
  const block = () => {
    const out = [];
    for (;;) {
      while (i < css.length && /\s/.test(css[i])) i++;
      if (i >= css.length) return out;
      if (css.startsWith("/*", i)) {
        i = css.indexOf("*/", i) + 2;
        continue;
      }
      if (css[i] === "}") {
        i++;
        return out;
      }
      const start = i;
      let depth = 0;
      while (i < css.length) {
        if (css[i] === '"' || css[i] === "'") skipString();
        else if (css.startsWith("/*", i)) i = css.indexOf("*/", i) + 2;
        else {
          if (css[i] === "(") depth++;
          else if (css[i] === ")") depth--;
          else if ((css[i] === "{" || css[i] === ";") && depth === 0) break;
          i++;
        }
      }
      const head = css
        .slice(start, i)
        .replace(/\/\*[\s\S]*?\*\//g, "")
        .trim();
      if (css[i] === ";") {
        i++;
        out.push({ type: "statement", text: head });
        continue;
      }
      i++; // {
      const at = head.match(/^@([\w-]+)\s*([\s\S]*)$/);
      if (at && BLOCK_AT.has(at[1])) {
        out.push({ type: "at", name: at[1], prelude: at[2].trim(), children: block() });
        continue;
      }
      const bodyStart = i;
      let level = 1;
      while (level) {
        if (css[i] === '"' || css[i] === "'") skipString();
        else if (css.startsWith("/*", i)) i = css.indexOf("*/", i) + 2;
        else {
          if (css[i] === "{") level++;
          else if (css[i] === "}") level--;
          i++;
        }
      }
      const body = css.slice(bodyStart, i - 1).replace(/\/\*[\s\S]*?\*\//g, "");
      out.push(
        at
          ? { type: "raw", name: at[1], prelude: at[2].trim(), body }
          : { type: "rule", selector: head.replace(/\s+/g, " "), body },
      );
    }
  };
  return block();
}

export function serialize(items, indent = "") {
  return items
    .map((item) => {
      if (item.type === "statement") return `${indent}${item.text};\n`;
      if (item.type === "rule")
        return `${indent}${item.selector} {${item.body.replace(/\s*$/, "")}\n${indent}}\n`;
      if (item.type === "raw")
        return `${indent}@${item.name} ${item.prelude} {${item.body.replace(/\s*$/, "")}\n${indent}}\n`;
      return `${indent}@${item.name}${item.prelude ? " " + item.prelude : ""} {\n${serialize(item.children, indent + "  ")}${indent}}\n`;
    })
    .join("");
}

// Split a selector list on top-level commas.
export function splitSelectors(selector) {
  const parts = [];
  let depth = 0,
    current = "";
  for (const c of selector) {
    if (c === "(" || c === "[") depth++;
    if (c === ")" || c === "]") depth--;
    if (c === "," && depth === 0) {
      parts.push(current.trim());
      current = "";
    } else current += c;
  }
  if (current.trim()) parts.push(current.trim());
  return parts;
}

// Declarations of a rule body as [property, value] pairs.
export function declarations(body) {
  const out = [];
  let depth = 0,
    current = "";
  for (const c of body) {
    if (c === "(") depth++;
    if (c === ")") depth--;
    if (c === ";" && depth === 0) {
      if (current.trim()) out.push(current.trim());
      current = "";
    } else current += c;
  }
  if (current.trim()) out.push(current.trim());
  return out
    .map((d) => {
      const at = d.indexOf(":");
      return [d.slice(0, at).trim().toLowerCase(), d.slice(at + 1).trim()];
    })
    .filter(([property]) => property);
}

// Visit every rule with the chain of enclosing at-rules.
export function walk(items, visit, context = []) {
  for (const item of items) {
    if (item.type === "at") walk(item.children, visit, [...context, item]);
    else visit(item, context);
  }
}
