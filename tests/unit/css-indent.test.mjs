import { test } from "node:test";
import assert from "node:assert/strict";
import { compactCssIndentation } from "../../build/css-indent.mjs";
import { parse, declarations } from "../../build/css.mjs";

test("CSS compaction retains descendant selectors, calc separators and quoted content", () => {
  const source = `.parent\n  .child {\n    width: calc(100% - 2px);\n    content: "a : b; { c }";\n    --value: "continued\\\n      text";\n\n  }\n`;
  const result = compactCssIndentation(source);
  const before = parse(source)[0];
  const after = parse(result)[0];
  assert.equal(after.selector.replace(/\s+/g, " "), before.selector.replace(/\s+/g, " "));
  assert.deepEqual(declarations(after.body), declarations(before.body));
  assert.ok(result.includes('"continued\\\n      text"'));
  assert.ok(result.length < source.length);
  assert.equal(compactCssIndentation(result), result);
});
