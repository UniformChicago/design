// Remove formatting indentation and blank lines after source comments are stripped.
// Keep line breaks as token separators and preserve quoted strings byte-for-byte.
export function compactCssIndentation(source) {
  let result = "";
  let quote = "";
  let escaped = false;
  let lineStart = true;
  for (const char of source) {
    if (quote) {
      result += char;
      if (escaped) escaped = false;
      else if (char === "\\") escaped = true;
      else if (char === quote) quote = "";
      lineStart = char === "\n";
      continue;
    }
    if (lineStart && (char === " " || char === "\t")) continue;
    if (char === "\n") {
      if (!result.endsWith("\n")) result += char;
      lineStart = true;
      continue;
    }
    if (char === '"' || char === "'") quote = char;
    result += char;
    lineStart = false;
  }
  return result;
}
