// A small JSON Schema checker for tool inputs. It supports the keywords the kit's tool schemas use:
// type, properties, required, additionalProperties, items, enum, const, anyOf, pattern, minLength, maxLength,
// minimum, maximum, minItems, maxItems. Unknown keywords are ignored, and $ref is never followed.
// validate() returns a list of messages, each starting with the path of the value it is about.
const MAX_DEPTH = 8;
const typeOf = (value) =>
  value === null
    ? "null"
    : Array.isArray(value)
      ? "array"
      : Number.isInteger(value)
        ? "integer"
        : typeof value === "number"
          ? Number.isFinite(value)
            ? "number"
            : "invalid"
          : typeof value;
const typeMatches = (type, value) => {
  const actual = typeOf(value);
  return actual === type || (type === "number" && actual === "integer");
};

export function validate(schema, value, path = "input", depth = 0) {
  if (depth > MAX_DEPTH) return [`${path}: nested too deeply`];
  const problems = [];
  if (schema.anyOf) {
    const attempts = schema.anyOf.map((option) => validate(option, value, path, depth + 1));
    if (attempts.every((list) => list.length)) problems.push(`${path}: does not match any allowed form`);
  }
  if (schema.type && !typeMatches(schema.type, value)) {
    problems.push(`${path}: expected ${schema.type}, got ${typeOf(value)}`);
    return problems;
  }
  if ("const" in schema && value !== schema.const)
    problems.push(`${path}: must be ${JSON.stringify(schema.const)}`);
  if (schema.enum && !schema.enum.includes(value))
    problems.push(`${path}: must be one of ${schema.enum.map((x) => JSON.stringify(x)).join(", ")}`);
  if (typeof value === "string") {
    if (schema.minLength !== undefined && value.length < schema.minLength)
      problems.push(`${path}: must have at least ${schema.minLength} characters`);
    if (schema.maxLength !== undefined && value.length > schema.maxLength)
      problems.push(`${path}: must have at most ${schema.maxLength} characters`);
    if (schema.pattern && !new RegExp(schema.pattern).test(value))
      problems.push(`${path}: does not match ${schema.pattern}`);
  }
  if (typeof value === "number") {
    if (schema.minimum !== undefined && value < schema.minimum)
      problems.push(`${path}: must be at least ${schema.minimum}`);
    if (schema.maximum !== undefined && value > schema.maximum)
      problems.push(`${path}: must be at most ${schema.maximum}`);
  }
  if (Array.isArray(value)) {
    if (schema.minItems !== undefined && value.length < schema.minItems)
      problems.push(`${path}: must have at least ${schema.minItems} items`);
    if (schema.maxItems !== undefined && value.length > schema.maxItems)
      problems.push(`${path}: must have at most ${schema.maxItems} items`);
    if (schema.items)
      value.forEach((item, i) => problems.push(...validate(schema.items, item, `${path}[${i}]`, depth + 1)));
  }
  if (value && typeof value === "object" && !Array.isArray(value)) {
    const properties = schema.properties || {};
    for (const key of schema.required || [])
      if (!(key in value)) problems.push(`${path}.${key}: is required`);
    for (const [key, item] of Object.entries(value)) {
      if (Object.hasOwn(properties, key))
        problems.push(...validate(properties[key], item, `${path}.${key}`, depth + 1));
      else if (schema.additionalProperties === false)
        problems.push(`${path}.${key}: is not a known property`);
    }
  }
  return problems;
}
