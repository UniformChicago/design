// Holds build/renames-1.0.json to what the build really ships. dist/renames.json and compat.css are
// generated from it, so a target that does not exist would send adopters to a name
// that is not there. Returns the problems as messages.
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// css: every shipped stylesheet's text. files: paths the build writes. attributes: every registered
// data-u-* attribute (catalog "api" plus the theme and material attributes). events and globals: the
// registered names, when given.
export function renameProblems(renames, { css, files, attributes, events = null, globals = null }) {
  const problems = [];
  const hasClass = (name) => new RegExp(`\\.${esc(name)}(?![\\w-])`).test(css);
  const hasProperty = (name) => new RegExp(`${esc(name)}\\s*:`).test(css);
  const known = new Set(attributes);
  const hasAttribute = (name) =>
    name.endsWith("*") ? [...known].some((a) => a.startsWith(name.slice(0, -1))) : known.has(name);
  // A class rename may name several classes, space-separated; every one must be shipped.
  for (const [old, now] of Object.entries(renames.classes || {}))
    for (const name of now.split(/\s+/))
      if (!hasClass(name)) problems.push(`classes: ${old} -> .${name}, but no stylesheet defines .${name}`);
  for (const [old, [attribute, value]] of Object.entries(renames.classToAttribute || {})) {
    if (!hasAttribute(attribute))
      problems.push(`classToAttribute: ${old} -> ${attribute} is not a registered attribute`);
    if (!new RegExp(`\\[${esc(attribute)}=["']?${esc(value)}["']?\\]`).test(css))
      problems.push(`classToAttribute: ${old} -> [${attribute}="${value}"], but no stylesheet selects it`);
  }
  for (const [old, now] of Object.entries(renames.attributes || {}))
    if (!hasAttribute(now)) problems.push(`attributes: ${old} -> ${now} is not a registered attribute`);
  for (const [old, now] of Object.entries(renames.customProperties || {}))
    if (!hasProperty(now))
      problems.push(`customProperties: ${old} -> ${now}, but no stylesheet declares ${now}`);
  for (const [old, now] of Object.entries(renames.files || {}))
    if (!files.has(now)) problems.push(`files: ${old} -> ${now}, but the build does not write ${now}`);
  for (const name of renames.removedClasses || [])
    if (hasClass(name)) problems.push(`removedClasses: .${name} is still defined by a stylesheet`);
  for (const old of Object.keys(renames.classes || {}))
    if (hasClass(old)) problems.push(`classes: the old name .${old} is still defined by a stylesheet`);
  // Removed events point at a registered event; a moved global's new home is a registered global.
  if (events)
    for (const [old, now] of Object.entries(renames.removedEvents || {})) {
      if (events.includes(old)) problems.push(`removedEvents: ${old} is still a registered event`);
      if (!events.includes(now)) problems.push(`removedEvents: ${old} -> ${now} is not a registered event`);
    }
  if (globals)
    for (const [old, now] of Object.entries(renames.movedGlobals || {}))
      if (!globals.includes(now.split(".")[0]))
        problems.push(`movedGlobals: ${old} -> ${now}, but ${now.split(".")[0]} is not a registered global`);
  return problems;
}
