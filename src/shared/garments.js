export const GARMENT = "uniform_set";
export const GARMENT_NAME = "School uniform set";
export const money = (amount) => `EGP ${amount.toLocaleString("en-US")}`;
export const isWhole = (value, min, max) => Number.isInteger(value) && value >= min && value <= max;
// The terms a quote and a hold are about. Both sites compare exactly these.
export const TERMS = ["garment", "pieces", "sewingDays", "specVersion", "pricePerPiece"];
export const sameTerms = (a, b, keys = TERMS) => keys.every((key) => a?.[key] === b?.[key]);

// "Eight days", "two weeks" and "1,000" as digits, for reading a question.
const COUNT = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen", "twenty"];
export const digits = (text) => String(text).replace(/(\d),(?=\d{3}\b)/g, "$1").replace(new RegExp(`\\b(${COUNT.join("|")})\\b(?=[- ](?:more |extra |sewing )?(?:days?|weeks?|uniforms?|pieces|sets?)\\b)`, "gi"), (word) => COUNT.indexOf(word.toLowerCase())).replace(/\ba (?=week\b)/gi, "1 ").replace(/\b(\d+)[- ](more |extra )?weeks?\b/gi, (_, count, more = "") => `${count * 7} ${more}days`);
