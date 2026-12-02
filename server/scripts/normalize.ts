/** Collapses runs of whitespace and trims; casing is kept for display. */
export function normalizeClientName(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim();
}

// Zimbabwean plates in the live data are three letters then four digits, e.g. AGI2489.
const PLATE_AT_END = /^(.*?)\s*\b([A-Za-z]{3}\d{4})$/;

/** Splits "Toyota Fielder AGI2489" into { name, plate }; null when no plate is present. */
export function parseCarLabel(label: string): { name: string; plate: string } | null {
  const m = PLATE_AT_END.exec(label.trim());
  if (!m || !m[1].trim()) return null;
  return { name: m[1].trim(), plate: m[2].toUpperCase() };
}
