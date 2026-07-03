// Pure consumption math. Cumulative readings arrive as strings (numeric) or
// numbers; callers pass parsed numbers. Baseline (no prior month) → null.

export type GreenValues = {
  importPeak: number;
  importOffPeak: number;
  exportPeak: number;
  exportOffPeak: number;
};

export type GreenConsumption = {
  unitsImport: number;
  unitsExport: number;
  netUnits: number;
};

/** Green import/export/net from a current and previous month reading. */
export function greenConsumption(
  curr: GreenValues,
  prev: GreenValues | null | undefined,
): GreenConsumption | null {
  if (!prev) return null; // baseline month — no consumption (FR-026)
  const unitsImport =
    curr.importPeak - prev.importPeak + (curr.importOffPeak - prev.importOffPeak);
  const unitsExport =
    curr.exportPeak - prev.exportPeak + (curr.exportOffPeak - prev.exportOffPeak);
  // net may be negative in high-solar months — do not clamp
  return { unitsImport, unitsExport, netUnits: unitsImport - unitsExport };
}

/** Simple meter units consumed from current and previous month reading. */
export function simpleConsumption(
  currentReading: number,
  prevReading: number | null | undefined,
): number | null {
  if (prevReading === null || prevReading === undefined) return null; // baseline
  return currentReading - prevReading;
}

/** "Complete" if the reading was taken at/after the end of its billing month. */
export function monthStatus(
  billingMonth: string, // YYYY-MM-01
  readingDate: string, // YYYY-MM-DD
): "complete" | "in_progress" {
  const [y, m] = billingMonth.split("-").map(Number);
  // last day of the billing month
  const lastDay = new Date(Date.UTC(y, m, 0));
  const read = new Date(`${readingDate}T00:00:00Z`);
  return read.getTime() >= lastDay.getTime() ? "complete" : "in_progress";
}
