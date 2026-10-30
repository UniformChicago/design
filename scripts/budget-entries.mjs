import { gzipSync } from "node:zlib";

// Each catalog entry, as serialized in catalog.json, has its own gzip ceiling, so one entry cannot take the
// room of the rest and a failure names the entry. The two largest entries carry their own, documented limits.
export const ENTRY_CEILING = 3100;
export const ENTRY_LIMITS = {
  "patterns/searchable-collection": 3450,
  "patterns/map-list": 11750,
  "patterns/multi-step-intake": 4750,
  "patterns/property-detail": 4500,
  "patterns/status-dashboard": 5050,
  "components/charts": 5600, // measured 5068 + 10%: the pattern-language fields
  "components/card": 3750, // measured 3387 + 10%: the first fully written pattern-language entry
  "components/field": 3500, // measured 3157 + 10%: likewise
  "components/review": 3550, // measured 3212 + 10%: use-when and use-instead moved in from the docs guide
  "patterns/calculator": 3400, // measured 3104 + 10%: likewise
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
