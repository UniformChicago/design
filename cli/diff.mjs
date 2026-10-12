// Unified diff for line-preserving rewrites. migrate only changes text inside a line, so the old and the
// new file have the same number of lines and line i always corresponds to line i.
export function unifiedDiff(path, before, after, context = 3) {
  const a = before.split("\n");
  const b = after.split("\n");
  if (a.length !== b.length) throw new Error(`${path}: a rewrite changed the number of lines`);
  const changed = [];
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) changed.push(i);
  if (!changed.length) return { text: "", added: 0, removed: 0 };
  const hunks = [];
  for (const line of changed) {
    const last = hunks.at(-1);
    if (last && line - last.end <= context * 2) last.end = line;
    else hunks.push({ start: line, end: line });
  }
  const out = [`--- a/${path}`, `+++ b/${path}`];
  for (const hunk of hunks) {
    const from = Math.max(0, hunk.start - context);
    const to = Math.min(a.length - 1, hunk.end + context);
    const length = to - from + 1;
    out.push(`@@ -${from + 1},${length} +${from + 1},${length} @@`);
    for (let i = from; i <= to; i++) {
      if (a[i] === b[i]) out.push(` ${a[i]}`);
      else {
        out.push(`-${a[i]}`);
        out.push(`+${b[i]}`);
      }
    }
  }
  // Removed and added lines are listed pairwise; reorder each run so all removals come first, as diff does.
  const lines = [];
  let minus = [];
  let plus = [];
  const flush = () => {
    lines.push(...minus, ...plus);
    minus = [];
    plus = [];
  };
  for (const line of out) {
    if (line.startsWith("-") && !line.startsWith("--- ")) minus.push(line);
    else if (line.startsWith("+") && !line.startsWith("+++ ")) plus.push(line);
    else {
      flush();
      lines.push(line);
    }
  }
  flush();
  return { text: `${lines.join("\n")}\n`, added: changed.length, removed: changed.length };
}
