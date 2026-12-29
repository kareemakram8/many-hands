export const GARMENT = "uniform_set";
export const GARMENT_NAME = "School uniform set";
export const money = (amount) => `EGP ${amount.toLocaleString("en-US")}`;
export const isWhole = (value, min, max) => Number.isInteger(value) && value >= min && value <= max;
// The terms a quote and a hold are about. Both sites compare exactly these.
export const TERMS = ["garment", "pieces", "sewingDays", "specVersion", "pricePerPiece"];
export const sameTerms = (a, b, keys = TERMS) => keys.every((key) => a?.[key] === b?.[key]);
