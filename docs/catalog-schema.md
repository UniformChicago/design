# Catalog schema

The catalog is built from fragments: `catalog/meta.json` for the rules and the contract, and one JSON file per entry in `catalog/{foundations,components,patterns}/<id>.json`. `npm run build` joins them into `dist/catalog.json`, and everything else (the reference pages at `/docs/<id>/`, `llms.txt`, `llms-full.txt`, the skill references, `dist/agent-contract.md` and the MCP tools) is generated from that file. Schema version 1.1.0.

## Pattern-language fields

Every entry says when to use it, not only what it is. These fields are written in the fragment and nowhere else.

| Field           | Holds                                                                                                 |
| --------------- | ----------------------------------------------------------------------------------------------------- |
| `useWhen`       | One plain sentence: the situation in which this is the right piece.                                   |
| `useInstead`    | A list of `{ id, when }`: another entry, and when to pick it instead.                                 |
| `context`       | Where this lives in a real-estate product, in plain words.                                            |
| `forces`        | A list of short lines: the trade-offs the piece balances.                                             |
| `relationships` | `{ contains: [ids] }`: the entries it holds. The build adds `containedBy` (the entries that hold it). |
| `whenNotToUse`  | A list of short lines: the cases it does not fit.                                                     |

Rules the build enforces:

- Every id in `useInstead` and `relationships` is a catalog entry, and not the entry itself.
- A fragment stores only `contains`. The build derives `containedBy` for every entry (if `A` contains `B`, `B` is contained by `A`) and publishes both in `dist/catalog.json`, the reference pages, `llms` files and the MCP tools. A fragment that stores `containedBy` fails the build.
- Every entry has all the fields, except the entries on `catalog/pattern-language-todo.json`. That list can only shrink: an incomplete entry that is not on it fails the build, and so does a complete entry that is still on it. `tests/unit/pattern-language.test.mjs` checks it.
- `forces` and `whenNotToUse` have at least one line. `useInstead` and `contains` may be empty when nothing applies.

`card`, `dialog`, `field`, `status`, `map-list` and `layout` are complete: copy their wording and depth.

## Docs placement

An entry may carry a `docs` object that places its reference page: `section` (the docs-home section it belongs to), `sub` (the sidebar sub-group), `keywords` (search words), `live` (the built page that shows a pattern whole) and `example` (the docs-home example file to show instead of the catalog's own source).
