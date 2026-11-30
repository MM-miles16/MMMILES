// Blog posts are written with long dashes (— and –). The site shows a plain hyphen instead, so the
// text reads the way it was meant to be typed ("very low - is roadside support available?").
export function plainDashes(text) {
  if (typeof text !== "string") return text;
  return text.replace(/\s*—\s*/g, " - ").replace(/–/g, "-");
}

// The same for every piece of text inside a post (title, blocks, table cells, FAQs, …)
export function plainDeep(value) {
  if (typeof value === "string") return plainDashes(value);
  if (Array.isArray(value)) return value.map(plainDeep);
  if (value && typeof value === "object" && Object.getPrototypeOf(value) === Object.prototype) {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, plainDeep(v)]));
  }
  return value;
}

// Button labels in posts sometimes end with a typed arrow ("Book Your Car →"); buttons show text only
export const withoutArrow = (text) => String(text || "").replace(/\s*(→|->|›|»)\s*$/, "");
