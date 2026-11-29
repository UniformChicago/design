// The catalog as a pattern language: the guidance fields every entry carries, and the checks the build
// runs on them. The fields live in the catalog fragments (catalog/<kind>/<id>.json); the reference pages,
// llms.txt, the skill references and the MCP tools all read them from there.
//
// Entries still to be written are listed in catalog/pattern-language-todo.json. That list can only shrink:
// the build fails for an incomplete entry that is not on it, and for a listed entry that is complete.
import { readFileSync, existsSync } from "node:fs";

export const KINDS = ["foundations", "components", "patterns"];

// What each field holds, for the schema docs and the agent contract (catalog/meta.json repeats this text).
export const FIELD_HELP = {
  useWhen: "One plain sentence: the situation in which this is the right piece.",
  useInstead: "A list of { id, when }: another entry, and when to pick it instead.",
  context: "Where this lives in a real-estate product, in plain words.",
  forces: "A list of short lines: the trade-offs the piece balances.",
  relationships:
    "{ contains: [ids] }: the entries it holds. The build derives containedBy, the entries that hold it.",
  whenNotToUse: "A list of short lines: the cases it does not fit.",
};

const isText = (v) => typeof v === "string" && v.trim().length > 0;
const isLines = (v) => Array.isArray(v) && v.length > 0 && v.every(isText);
const isIdList = (v) => Array.isArray(v) && v.every(isText);

// The fields an entry is missing or has wrong. Empty when the entry is complete.
export function incompleteFields(entry) {
  const missing = [];
  if (!isText(entry.useWhen)) missing.push("useWhen");
  if (!Array.isArray(entry.useInstead) || !entry.useInstead.every((x) => x && isText(x.id) && isText(x.when)))
    missing.push("useInstead");
  if (!isText(entry.context)) missing.push("context");
  if (!isLines(entry.forces)) missing.push("forces");
  const r = entry.relationships;
  if (!r || !isIdList(r.contains)) missing.push("relationships");
  if (!isLines(entry.whenNotToUse)) missing.push("whenNotToUse");
  return missing;
}

export function loadTodo(root) {
  const path = `${root}/catalog/pattern-language-todo.json`;
  return existsSync(path) ? JSON.parse(readFileSync(path, "utf8")).incomplete : [];
}

// Problems as messages. source: { foundations, components, patterns }; todo: the allowlist of ids.
export function patternLanguageProblems(source, todo) {
  const problems = [];
  const entries = KINDS.flatMap((k) => source[k].map((item) => ({ kind: k, item })));
  const byId = new Map(entries.map(({ item }) => [item.id, item]));
  const listed = new Set(todo);
  for (const id of listed)
    if (!byId.has(id)) problems.push(`pattern-language-todo.json: "${id}" is not a catalog entry`);
  for (const { kind, item } of entries) {
    const where = `catalog/${kind}/${item.id}.json`;
    const missing = incompleteFields(item);
    if (missing.length && !listed.has(item.id))
      problems.push(
        `${where}: missing or invalid ${missing.join(", ")} (fill them in; do not extend the todo list)`,
      );
    if (!missing.length && listed.has(item.id))
      problems.push(`${where}: complete, so remove "${item.id}" from catalog/pattern-language-todo.json`);
    for (const alt of item.useInstead ?? []) {
      if (!byId.has(alt?.id)) problems.push(`${where}: useInstead names unknown entry "${alt?.id}"`);
      else if (alt.id === item.id) problems.push(`${where}: useInstead names the entry itself`);
    }
    const rel = item.relationships;
    if (!rel) continue;
    // containedBy is derived from the other entries' contains; a fragment never stores it.
    if ("containedBy" in rel)
      problems.push(
        `${where}: relationships.containedBy is derived by the build; remove it from the fragment`,
      );
    for (const id of rel.contains ?? []) {
      if (!byId.has(id)) problems.push(`${where}: relationships.contains names unknown entry "${id}"`);
      else if (id === item.id) problems.push(`${where}: relationships.contains names the entry itself`);
    }
  }
  return problems;
}

// Fills relationships.containedBy on every entry from the other entries' contains, so a relationship is
// written once. Mutates the entries; an entry nothing contains and that has no relationships stays as it is.
export function deriveContainedBy(source) {
  const entries = KINDS.flatMap((k) => source[k]);
  const holders = new Map();
  for (const e of entries)
    for (const id of e.relationships?.contains ?? []) holders.set(id, [...(holders.get(id) ?? []), e.id]);
  for (const e of entries) {
    const by = [...new Set(holders.get(e.id) ?? [])].sort();
    if (e.relationships || by.length)
      e.relationships = { contains: e.relationships?.contains ?? [], containedBy: by };
  }
  return source;
}

// The same fields as markdown sections, for llms.txt, llms-full.txt and the skill references. h(n) gives the
// heading marks for a level; an entry still on the todo list prints only what it carries.
export function guidanceMarkdown(item, h) {
  const bullets = (lines) => lines.map((x) => `- ${x}`).join("\n");
  const ids = (list) => list.map((id) => `\`${id}\``).join(", ");
  const parts = [];
  if (item.useWhen) parts.push(`${h(2)} Use when\n\n${item.useWhen}`);
  if (item.useInstead?.length)
    parts.push(
      `${h(2)} Use instead\n\n${bullets(item.useInstead.map((a) => `\`${a.id}\` when ${a.when}.`))}`,
    );
  if (item.context) parts.push(`${h(2)} Where it lives\n\n${item.context}`);
  if (item.forces?.length) parts.push(`${h(2)} What it balances\n\n${bullets(item.forces)}`);
  const rel = item.relationships;
  if (rel?.contains?.length) parts.push(`${h(2)} Contains\n\n${ids(rel.contains)}`);
  if (rel?.containedBy?.length) parts.push(`${h(2)} Used inside\n\n${ids(rel.containedBy)}`);
  if (item.whenNotToUse?.length) parts.push(`${h(2)} When not to use it\n\n${bullets(item.whenNotToUse)}`);
  return parts;
}
