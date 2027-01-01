import { plain } from "./words.js";
export const GARMENT = "uniform_set";
export const GARMENT_NAME = "School uniform set";
export const money = (amount) => `EGP ${amount.toLocaleString("en-US")}`;
export const isWhole = (value, min, max) => Number.isInteger(value) && value >= min && value <= max;
// The terms a quote and a hold are about. Both sites compare exactly these.
export const TERMS = ["garment", "pieces", "sewingDays", "specVersion", "pricePerPiece"];
export const sameTerms = (a, b, keys = TERMS) => keys.every((key) => a?.[key] === b?.[key]);

// "Eight days", "two weeks" and "1,000" as digits, for reading a question.
const COUNT = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen", "twenty"];
const TENS = { thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90, hundred: 100 };
const larger = (text) => String(text).replace(/(\d),(?=\d{3}\b)/g, "$1").replace(/\b(\d+(?:\.\d+)?) ?(k|thousand)\b/gi, (_, count) => String(Math.round(count * 1000)))
  .replace(new RegExp(`\\b(?:an? )?(${Object.keys(TENS).join("|")})\\b(?=[- ](?:more |extra |sewing |new |additional )?(?:days?|uniforms?|pieces|sets?|students?|pupils|children|kids)\\b)`, "gi"), (_, word) => TENS[word.toLowerCase()])
  .replace(/\bhalf of (\d+)\b/gi, (_, count) => String(Math.floor(count / 2))).replace(/\b(?:a|one) month\b/gi, "30 days").replace(/\bday (\d{1,3})\b/gi, "$1 days").replace(/\b(\d+) (days?|uniforms?|pieces|sets?) (more|extra|later|longer)\b/gi, "$1 more $2").replace(/\banother (?=days?\b|weeks?\b)/gi, "1 more ");
export const digits = (text) => larger(plain(text)).replace(new RegExp(`\\b(${COUNT.join("|")})\\b(?=[- ](?:more |extra |sewing )?(?:days?|weeks?|uniforms?|pieces|sets?)\\b)`, "gi"), (word) => COUNT.indexOf(word.toLowerCase())).replace(/\ba (?=week\b)/gi, "1 ").replace(/\b(\d+)[- ](more |extra )?weeks?\b/gi, (_, count, more = "") => `${count * 7} ${more}days`);
