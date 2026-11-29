import { gzipSync } from "node:zlib";

// Each catalog entry, as serialized in catalog.json, has its own gzip ceiling, so one entry cannot take the
// room of the rest and a failure names the entry. The two largest entries carry their own, documented limits.
export const ENTRY_CEILING = 3100;
export const ENTRY_LIMITS = {
  "patterns/searchable-collection": 3950, // measured 3612 + 10%: pattern-language fields
  "patterns/map-list": 13000, // measured 11787 + 10%: full snap views and accessible close
  "patterns/multi-step-intake": 5300, // measured 4832 + 10%: likewise
  "patterns/property-detail": 5350, // measured 4868 + 10%: likewise
  "patterns/status-dashboard": 5550, // measured 5061 + 10%: likewise
  "components/charts": 5600, // measured 5068 + 10%: the pattern-language fields
  "components/card": 3750, // measured 3387 + 10%: the first fully written pattern-language entry
  "components/field": 3500, // measured 3157 + 10%: likewise
  "components/review": 3950, // measured 3606 + 10%: the full pattern-language fields
  "patterns/calculator": 3850, // measured 3517 + 10%: pattern-language fields
};
export function entryWeights(catalog) {
  return ["foundations", "components", "patterns"].flatMap((kind) =>
    (catalog[kind] || []).map((entry) => ({
      id: `${kind}/${entry.id}`,
      bytes: gzipSync(JSON.stringify(entry, null, 2)).length,
    })),
  );
}
export const entryProblems = (catalog) =>
  entryWeights(catalog)
    .filter(({ id, bytes }) => bytes > (ENTRY_LIMITS[id] ?? ENTRY_CEILING))
    .map(
      ({ id, bytes }) =>
        `catalog.json entry ${id}: ${bytes} gzip bytes / ${ENTRY_LIMITS[id] ?? ENTRY_CEILING}`,
    );
