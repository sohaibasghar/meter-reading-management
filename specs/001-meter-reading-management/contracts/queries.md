# Contract: Read Queries (`lib/queries.ts`)

**Date**: 2026-07-03
Read functions called from Server Components. **Every function calls `requireUser()` and filters by that `userId`** — there is no query path that can return another user's rows (FR-007, FR-009, SC-002). Consumption derived with `LAG` window functions (research R6).

## Shared shapes

```ts
type MonthStatus = 'complete' | 'in_progress'

type GreenMonth = {
  billingMonth: string        // YYYY-MM-01
  importPeak: number; importOffPeak: number
  exportPeak: number; exportOffPeak: number
  unitsImport: number | null  // null on baseline
  unitsExport: number | null
  netUnits: number | null
  status: MonthStatus
  isBaseline: boolean
}

type SimpleMonth = {
  billingMonth: string
  currentReading: number
  unitsConsumed: number | null // null on baseline
  status: MonthStatus
  isBaseline: boolean
}
```

## Functions (all implicitly scoped to `requireUser().userId`)

### `getMeters(opts?: { activeOnly?: boolean }): Meter[]`
- The signed-in user's meters with `type`, `is_active`, `lastReadingDate` (max `reading_date`). `WHERE meters.user_id = :userId` (FR-011). Returns `[]` for a new account → drives the empty state (FR-031).

### `getGreenHistory(meterId: string, range?): GreenMonth[]`
- Ownership-checked (`meterId` must belong to `userId`, else empty/not-found). Per-month rows ordered by `billing_month`, derived import/export/net via:

```sql
LAG(import_peak) OVER (PARTITION BY meter_id ORDER BY billing_month) AS prev_import_peak
-- (+ the other three), then (curr - prev)
```

- Baseline (no prior) → derived fields `null`, `isBaseline = true` (FR-026). Supports FR-027…FR-033. `range` filters `billing_month` (FR-034).

### `getSimpleHistory(meterId: string, range?): SimpleMonth[]`
- Same pattern for `current_reading` → `unitsConsumed` (FR-032). Baseline → null.

### `getDashboard(month?: string): DashboardData`
- Defaults `month` to current calendar month. All figures from the user's meters only.

```ts
type DashboardData = {
  month: string
  hasMeters: boolean                    // false → empty state (FR-031)
  meters: Array<
    | { kind: 'simple'; meterId: string; name: string; unitsConsumed: number | null; status: MonthStatus }
    | { kind: 'green'; meterId: string; name: string; unitsImport: number | null; unitsExport: number | null; netUnits: number | null; status: MonthStatus }
  >
  totalImport: number | null            // Σ simple.unitsConsumed + green.unitsImport (FR-028)
  greenImportVsExport: { import: number | null; export: number | null }  // FR-029
  overallStatus: MonthStatus            // FR-030
}
```

- Feeds FR-027…FR-031. `null` figures render as "baseline / no data yet".

### `getComparison(range): ComparisonRow[]`
- Per month, the user's meters side by side for a range (FR-036). Simple → `unitsConsumed`; green → `unitsImport` (+ optionally `netUnits`).

### `getReadingsForExport(): ExportRow[]`
- Flat rows across both reading tables for the **signed-in user's** meters only (FR-037).

## CSV export — Route Handler `app/api/export/route.ts`

- `GET /api/export` → first `verifySession()`/`requireUser()`; if unauthenticated return 401.
- Streams `text/csv`, `Content-Disposition: attachment; filename="meter-readings.csv"`, containing only the signed-in user's readings (FR-037, SC-007).
- Columns: `meter_name, meter_type, billing_month, reading_date, import_peak, import_off_peak, export_peak, export_off_peak, current_reading, notes`. Simple rows leave green columns blank and vice-versa.
- Route Handler (not action) because it streams a file download.

## Notes

- No tariff/cost fields (out of scope).
- kWh, two decimals (numeric(12,2)).
- Ordering always `billing_month` ASC; `LAG` picks the previous *recorded* month, correctly skipping gap months.
- No cross-user path exists: a `meterId` that isn't owned resolves to not-found, never another user's data.
