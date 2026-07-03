import "server-only";
import { and, asc, eq } from "drizzle-orm";
import { db, meters, greenMeterReadings, simpleMeterReadings } from "@/lib/db";
import { requireUser } from "@/lib/auth/dal";
import {
  greenConsumption,
  simpleConsumption,
  monthStatus,
  type GreenValues,
} from "@/lib/consumption";

export type MonthStatusValue = "complete" | "in_progress";

export type MeterListItem = {
  id: string;
  name: string;
  type: "green" | "simple";
  meterNumber: string | null;
  isActive: boolean;
  lastReadingDate: string | null;
};

export type GreenMonth = {
  billingMonth: string;
  importPeak: number;
  importOffPeak: number;
  exportPeak: number;
  exportOffPeak: number;
  unitsImport: number | null;
  unitsExport: number | null;
  netUnits: number | null;
  status: MonthStatusValue;
  isBaseline: boolean;
};

export type SimpleMonth = {
  billingMonth: string;
  currentReading: number;
  unitsConsumed: number | null;
  status: MonthStatusValue;
  isBaseline: boolean;
};

export type DateRange = { from?: string; to?: string };

function inRange(month: string, range?: DateRange): boolean {
  if (!range) return true;
  if (range.from && month < `${range.from.slice(0, 7)}-01`) return false;
  if (range.to && month > `${range.to.slice(0, 7)}-01`) return false;
  return true;
}

/** Confirms a meter belongs to the current user; returns it or null (not-found). */
async function ownedMeter(userId: string, meterId: string) {
  const rows = await db
    .select()
    .from(meters)
    .where(and(eq(meters.id, meterId), eq(meters.userId, userId)))
    .limit(1);
  return rows[0] ?? null;
}

export async function getMeters(opts?: { activeOnly?: boolean }): Promise<MeterListItem[]> {
  const { userId } = await requireUser();
  const rows = await db
    .select()
    .from(meters)
    .where(eq(meters.userId, userId))
    .orderBy(asc(meters.createdAt));

  const result: MeterListItem[] = [];
  for (const m of rows) {
    if (opts?.activeOnly && !m.isActive) continue;
    const table = m.type === "green" ? greenMeterReadings : simpleMeterReadings;
    const last = await db
      .select({ d: table.readingDate })
      .from(table)
      .where(eq(table.meterId, m.id))
      .orderBy(asc(table.readingDate));
    result.push({
      id: m.id,
      name: m.name,
      type: m.type,
      meterNumber: m.meterNumber,
      isActive: m.isActive,
      lastReadingDate: last.length ? last[last.length - 1].d : null,
    });
  }
  return result;
}

export async function getGreenHistory(
  meterId: string,
  range?: DateRange,
): Promise<GreenMonth[]> {
  const { userId } = await requireUser();
  const m = await ownedMeter(userId, meterId);
  if (!m || m.type !== "green") return [];

  const rows = await db
    .select()
    .from(greenMeterReadings)
    .where(eq(greenMeterReadings.meterId, meterId))
    .orderBy(asc(greenMeterReadings.billingMonth));

  const parse = (r: (typeof rows)[number]): GreenValues => ({
    importPeak: Number(r.importPeak),
    importOffPeak: Number(r.importOffPeak),
    exportPeak: Number(r.exportPeak),
    exportOffPeak: Number(r.exportOffPeak),
  });

  return rows
    .map((r, i) => {
      const curr = parse(r);
      const prev = i > 0 ? parse(rows[i - 1]) : null;
      const c = greenConsumption(curr, prev);
      return {
        billingMonth: r.billingMonth,
        ...curr,
        unitsImport: c?.unitsImport ?? null,
        unitsExport: c?.unitsExport ?? null,
        netUnits: c?.netUnits ?? null,
        status: monthStatus(r.billingMonth, r.readingDate),
        isBaseline: prev === null,
      } satisfies GreenMonth;
    })
    .filter((r) => inRange(r.billingMonth, range));
}

export async function getSimpleHistory(
  meterId: string,
  range?: DateRange,
): Promise<SimpleMonth[]> {
  const { userId } = await requireUser();
  const m = await ownedMeter(userId, meterId);
  if (!m || m.type !== "simple") return [];

  const rows = await db
    .select()
    .from(simpleMeterReadings)
    .where(eq(simpleMeterReadings.meterId, meterId))
    .orderBy(asc(simpleMeterReadings.billingMonth));

  return rows
    .map((r, i) => {
      const curr = Number(r.currentReading);
      const prev = i > 0 ? Number(rows[i - 1].currentReading) : null;
      return {
        billingMonth: r.billingMonth,
        currentReading: curr,
        unitsConsumed: simpleConsumption(curr, prev),
        status: monthStatus(r.billingMonth, r.readingDate),
        isBaseline: prev === null,
      } satisfies SimpleMonth;
    })
    .filter((r) => inRange(r.billingMonth, range));
}

/** Previous recorded reading for a meter strictly before a billing month (for the form). */
export async function getPreviousReading(
  meterId: string,
  billingMonth: string,
): Promise<GreenMonth | SimpleMonth | null> {
  const { userId } = await requireUser();
  const m = await ownedMeter(userId, meterId);
  if (!m) return null;
  if (m.type === "green") {
    const hist = await getGreenHistory(meterId);
    const before = hist.filter((h) => h.billingMonth < billingMonth);
    return before.length ? before[before.length - 1] : null;
  }
  const hist = await getSimpleHistory(meterId);
  const before = hist.filter((h) => h.billingMonth < billingMonth);
  return before.length ? before[before.length - 1] : null;
}

export type DashboardMeter =
  | {
      kind: "simple";
      meterId: string;
      name: string;
      unitsConsumed: number | null;
      status: MonthStatusValue;
    }
  | {
      kind: "green";
      meterId: string;
      name: string;
      unitsImport: number | null;
      unitsExport: number | null;
      netUnits: number | null;
      status: MonthStatusValue;
    };

export type DashboardData = {
  month: string;
  hasMeters: boolean;
  meters: DashboardMeter[];
  totalImport: number | null;
  greenImportVsExport: { import: number | null; export: number | null };
  overallStatus: MonthStatusValue;
};

export function currentBillingMonth(): string {
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, "0");
  return `${y}-${m}-01`;
}

export async function getDashboard(month?: string): Promise<DashboardData> {
  const target = month ?? currentBillingMonth();
  const list = await getMeters();

  const cards: DashboardMeter[] = [];
  let totalImport: number | null = null;
  let gImport: number | null = null;
  let gExport: number | null = null;
  let anyInProgress = false;
  let anyCurrent = false;

  for (const m of list) {
    if (m.type === "green") {
      const hist = await getGreenHistory(m.id);
      const row = hist.find((h) => h.billingMonth === target);
      cards.push({
        kind: "green",
        meterId: m.id,
        name: m.name,
        unitsImport: row?.unitsImport ?? null,
        unitsExport: row?.unitsExport ?? null,
        netUnits: row?.netUnits ?? null,
        status: row?.status ?? "in_progress",
      });
      if (row) {
        anyCurrent = true;
        if (row.status === "in_progress") anyInProgress = true;
        if (row.unitsImport != null) {
          gImport = (gImport ?? 0) + row.unitsImport;
          totalImport = (totalImport ?? 0) + row.unitsImport;
        }
        if (row.unitsExport != null) gExport = (gExport ?? 0) + row.unitsExport;
      }
    } else {
      const hist = await getSimpleHistory(m.id);
      const row = hist.find((h) => h.billingMonth === target);
      cards.push({
        kind: "simple",
        meterId: m.id,
        name: m.name,
        unitsConsumed: row?.unitsConsumed ?? null,
        status: row?.status ?? "in_progress",
      });
      if (row) {
        anyCurrent = true;
        if (row.status === "in_progress") anyInProgress = true;
        if (row.unitsConsumed != null)
          totalImport = (totalImport ?? 0) + row.unitsConsumed;
      }
    }
  }

  return {
    month: target,
    hasMeters: list.length > 0,
    meters: cards,
    totalImport,
    greenImportVsExport: { import: gImport, export: gExport },
    overallStatus: anyCurrent && anyInProgress ? "in_progress" : "complete",
  };
}

export type ComparisonRow = {
  billingMonth: string;
  values: { meterId: string; name: string; units: number | null }[];
};

export async function getComparison(range?: DateRange): Promise<ComparisonRow[]> {
  const list = await getMeters();
  const byMonth = new Map<string, ComparisonRow>();

  const add = (month: string, meterId: string, name: string, units: number | null) => {
    if (!byMonth.has(month)) byMonth.set(month, { billingMonth: month, values: [] });
    byMonth.get(month)!.values.push({ meterId, name, units });
  };

  for (const m of list) {
    if (m.type === "green") {
      for (const h of await getGreenHistory(m.id, range))
        add(h.billingMonth, m.id, m.name, h.unitsImport);
    } else {
      for (const h of await getSimpleHistory(m.id, range))
        add(h.billingMonth, m.id, m.name, h.unitsConsumed);
    }
  }
  return [...byMonth.values()].sort((a, b) =>
    a.billingMonth.localeCompare(b.billingMonth),
  );
}

export type ExportRow = {
  meterName: string;
  meterType: "green" | "simple";
  billingMonth: string;
  readingDate: string;
  importPeak: string;
  importOffPeak: string;
  exportPeak: string;
  exportOffPeak: string;
  currentReading: string;
  notes: string;
};

export async function getReadingsForExport(): Promise<ExportRow[]> {
  const { userId } = await requireUser();
  const list = await db.select().from(meters).where(eq(meters.userId, userId));
  const rows: ExportRow[] = [];

  for (const m of list) {
    if (m.type === "green") {
      const gr = await db
        .select()
        .from(greenMeterReadings)
        .where(eq(greenMeterReadings.meterId, m.id))
        .orderBy(asc(greenMeterReadings.billingMonth));
      for (const r of gr)
        rows.push({
          meterName: m.name,
          meterType: "green",
          billingMonth: r.billingMonth,
          readingDate: r.readingDate,
          importPeak: r.importPeak,
          importOffPeak: r.importOffPeak,
          exportPeak: r.exportPeak,
          exportOffPeak: r.exportOffPeak,
          currentReading: "",
          notes: r.notes ?? "",
        });
    } else {
      const sr = await db
        .select()
        .from(simpleMeterReadings)
        .where(eq(simpleMeterReadings.meterId, m.id))
        .orderBy(asc(simpleMeterReadings.billingMonth));
      for (const r of sr)
        rows.push({
          meterName: m.name,
          meterType: "simple",
          billingMonth: r.billingMonth,
          readingDate: r.readingDate,
          importPeak: "",
          importOffPeak: "",
          exportPeak: "",
          exportOffPeak: "",
          currentReading: r.currentReading,
          notes: r.notes ?? "",
        });
    }
  }
  return rows;
}
