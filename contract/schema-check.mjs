// Checks a value against one of the contract's schemas. It knows only the few JSON Schema words that these
// schemas use, and stops at any other, so a rule is never skipped in silence. Runs in Node and in a browser.
const KNOWN = new Set(["$schema", "$id", "$defs", "$ref", "title", "description", "type", "const", "enum", "required", "properties", "items", "minItems", "maxItems", "minLength", "maxLength", "pattern", "minimum", "maximum", "allOf", "if", "then"]);
const isObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
const TYPES = { object: isObject, array: Array.isArray, string: (value) => typeof value === "string", integer: Number.isInteger, number: Number.isFinite, boolean: (value) => typeof value === "boolean" };
const patterns = new Map(), fits = (pattern, value) => { if (!patterns.has(pattern)) patterns.set(pattern, new RegExp(pattern)); return patterns.get(pattern).test(value); };

// Returns a list of problems, such as "offer.unitPrice: must be a number". Empty means valid.
export function problems(schema, value, root = schema, at = "") {
  const wrong = [], say = (words) => wrong.push(`${at || "the document"}: ${words}`), deeper = (rule, item, name) => wrong.push(...problems(rule, item, root, name));
  for (const word of Object.keys(schema)) if (!KNOWN.has(word)) throw new Error(`The schema uses "${word}", which this checker does not know.`);
  if (schema.$ref) { const name = schema.$ref.replace("#/$defs/", ""); if (!Object.hasOwn(root.$defs ?? {}, name)) throw new Error(`Unknown ${schema.$ref}`); deeper(root.$defs[name], value, at); }
  if (schema.type && !TYPES[schema.type](value)) { say(`must be ${/^[aeiou]/.test(schema.type) ? "an" : "a"} ${schema.type}`); return wrong; }
  if ("const" in schema && value !== schema.const) say(`must be ${JSON.stringify(schema.const)}`);
  if (schema.enum && !schema.enum.includes(value)) say(`must be one of ${schema.enum.join(", ")}`);
  if (typeof value === "string") {
    if (value.length < (schema.minLength ?? 0) || value.length > (schema.maxLength ?? Infinity)) say(`must have ${schema.minLength ?? 0} to ${schema.maxLength ?? "any number of"} characters`);
    else if (schema.pattern && !fits(schema.pattern, value)) say(`has a wrong form`);
  }
  if (typeof value === "number" && (value < (schema.minimum ?? -Infinity) || value > (schema.maximum ?? Infinity))) say(`must be from ${schema.minimum ?? "any number"} to ${schema.maximum ?? "any number"}`);
  if (Array.isArray(value)) {
    if (value.length < (schema.minItems ?? 0) || value.length > (schema.maxItems ?? Infinity)) { say(`must have ${schema.minItems ?? 0} to ${schema.maxItems ?? "any number of"} entries`); return wrong; }
    if (schema.items) value.forEach((item, index) => deeper(schema.items, item, `${at}[${index}]`));
  }
  if (isObject(value)) {
    for (const name of schema.required ?? []) if (!Object.hasOwn(value, name)) say(`${name} is missing`);
    for (const [name, rule] of Object.entries(schema.properties ?? {})) if (Object.hasOwn(value, name)) deeper(rule, value[name], at ? `${at}.${name}` : name);
  }
  for (const rule of schema.allOf ?? []) deeper(rule, value, at);
  if (schema.if && !problems(schema.if, value, root, at).length) deeper(schema.then ?? {}, value, at);
  return wrong;
}
// Fields that the schema does not name. The contract allows them, and nobody may use them.
export function unknownFields(schema, value, root = schema) {
  if (!isObject(value) || !schema.properties) return [];
  return Object.entries(value).flatMap(([name, item]) => (Object.hasOwn(schema.properties, name) ? unknownFields(schema.properties[name].$ref ? root.$defs[schema.properties[name].$ref.slice(8)] : schema.properties[name], item, root).map((inner) => `${name}.${inner}`) : [name]));
}
