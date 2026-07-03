# Contract: Meter & Reading Server Actions (write side)

**Date**: 2026-07-03
All actions are `'use server'` in `lib/actions/*`. Each: (1) calls `requireUser()` to get `userId`, (2) validates input with Zod, (3) **verifies ownership** of the target meter, (4) mutates via Drizzle, (5) `revalidatePath(...)`. Result shape and `ActionResult` as in auth.md. Actions are POST-reachable, so all checks are server-side; user id is never taken from client input.

**Ownership helper** (used by every write): load the target meter by id; if it does not exist **or** `meter.user_id !== userId`, return `{ ok:false, error:'Not found' }` (FR-008, FR-009 — no distinction that would leak existence).

## Meter actions — `lib/actions/meters.ts`

### `createMeter(_prev, formData): ActionResult<{ id: string }>`
- Input (Zod `meterSchema`): `name` (1–255), `type` (`green|simple`), `meterNumber?` (≤100), `installationDate?`.
- Effect: insert with `user_id = requireUser().userId` (FR-006, FR-010), `is_active = true`. `revalidatePath('/meters')`, `revalidatePath('/')`.

### `updateMeter(_prev, formData): ActionResult`
- Input: `id` + `name`, `meterNumber?`, `isActive`. `type` not editable when readings exist.
- Effect: ownership check → update. `revalidatePath('/meters')`, `revalidatePath('/')`.

### `deactivateMeter(_prev, formData): ActionResult`
- Input: `id`.
- Effect: ownership check → `is_active = false` (FR-013). History retained. Revalidate `/meters`, `/`.

## Reading actions — `lib/actions/readings.ts`

### `saveGreenReading(_prev, formData): ActionResult`
- Input (Zod `greenReadingSchema`): `meterId`, `billingMonth` (date, `≥ 2026-06-01`, pinned to day 01), `importPeak`, `importOffPeak`, `exportPeak`, `exportOffPeak` (numeric ≥ 0), `readingDate`, `notes?`, `allowOverride?`.
- Preconditions: ownership check on `meterId`; meter `type = green`, `is_active = true` (FR-015).
- Rules: if a row exists for `(meterId, billingMonth)` → **update** (FR-018). Fetch prior month; if any new value `< prior` and `!allowOverride` → reject with per-field error (FR-019); override bypasses (rollover/replacement).
- Effect: upsert. `revalidatePath('/readings')`, `revalidatePath('/')`, `revalidatePath('/stats')`.

### `saveSimpleReading(_prev, formData): ActionResult`
- Input (Zod `simpleReadingSchema`): `meterId`, `billingMonth`, `currentReading` (≥ 0), `readingDate`, `notes?`, `allowOverride?`.
- Same ownership/precondition/rules, `type = simple`, single value. Same revalidations.

### `deleteReading(_prev, formData): ActionResult`
- Input: `meterType` (`green|simple`), `id`.
- Effect: ownership check (via the reading's meter) → delete (FR-020). Next month's derived consumption recomputes on next read. Same revalidations.

## Error semantics

| Condition | Result |
|-----------|--------|
| No session | Redirect to `/login` (via `requireUser`) |
| Not owner / meter missing | `{ ok:false, error:'Not found' }` |
| Zod failure | `{ ok:false, fieldErrors }` |
| Duplicate `(meter, month)` on create | Converted to update (no error) |
| Value < previous, no override | `{ ok:false, error:'Reading below previous month — enable override for meter replacement/rollover', fieldErrors }` |
| billing_month < 2026-06-01 | `{ ok:false, fieldErrors: { billingMonth } }` |
| Meter inactive / wrong type | `{ ok:false, error }` |
