export type ClassValue = string | false | null | undefined;

/** Minimal className joiner (avoids extra deps). */
export function cn(...classes: ClassValue[]): string {
  return classes.filter(Boolean).join(" ");
}

/** Format a YYYY-MM-01 billing month as "Mon YYYY" (e.g. "Jun 2026"). */
export function formatMonth(billingMonth: string): string {
  const [y, m] = billingMonth.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1, 1));
  return d.toLocaleDateString("en-US", {
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

/** Format a kWh number for display. */
export function kwh(n: number | null | undefined): string {
  if (n === null || n === undefined) return "—";
  return `${n.toLocaleString("en-US", { maximumFractionDigits: 2 })} kWh`;
}
