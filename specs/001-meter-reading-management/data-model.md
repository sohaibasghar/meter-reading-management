# Phase 1 Data Model: Electricity Meter Reading Management (v2.0 — multi-user + auth)

**Date**: 2026-07-03
**Source**: spec.md Key Entities + Requirements; PRD v2.0 §5

Table-per-type for readings (PRD §8.2). Consumption is derived, never stored (research R6). Ownership anchored on `meters.user_id`; readings inherit ownership via their meter (research R4).

## Enums

- **meter_type**: `green` | `simple`

## Table: `users` (new in v2.0)

| Column | Type | Constraints | Notes |
|--------|------|-------------|-------|
| id | uuid | PK, default random | |
| email | varchar(255) | NOT NULL, UNIQUE (case-insensitive) | Login identifier; stored lowercased |
| password_hash | varchar(255) | NOT NULL | Argon2id hash — never plaintext (FR-002) |
| name | varchar(255) | nullable | Display name |
| email_verified | timestamp | nullable | Reserved; verification NOT required this version |
| created_at | timestamp | NOT NULL, default now() | |

**Rules**
- Email uniqueness is case-insensitive (enforce via lowercased storage + unique index, or a `lower(email)` unique index).
- A user owns many meters. Deleting a user is out of scope this version.

## Auth.js adapter tables

The `@auth/drizzle-adapter` provides `accounts`, `sessions`, and `verification_tokens`. With the JWT session strategy (research R3) `sessions` may be unused, but the adapter schema is included for compatibility. These are managed by the adapter and not enumerated field-by-field here.

## Table: `meters`

| Column | Type | Constraints | Notes |
|--------|------|-------------|-------|
| id | uuid | PK, default random | |
| user_id | uuid | NOT NULL, FK → users.id, INDEXED | **Owner** (new in v2.0). All queries filter by this. |
| name | varchar(255) | NOT NULL | e.g. "Home Green Meter" |
| type | meter_type | NOT NULL | `green` or `simple` |
| meter_number | varchar(100) | nullable | Reference on physical meter/bill |
| installation_date | date | nullable | Context only |
| is_active | boolean | NOT NULL, default true | Soft-disable (FR-013) |
| created_at | timestamp | NOT NULL, default now() | |

**Rules**
- `user_id` is assigned from the session at creation and is immutable (FR-006). No meter transfer between users.
- Type must not change once readings exist (enforced in the update action).
- Deactivation sets `is_active = false`; readings retained and viewable; excluded from new-reading entry (FR-013, FR-015).

## Table: `green_meter_readings`

One row per green meter per billing month.

| Column | Type | Constraints | Notes |
|--------|------|-------------|-------|
| id | uuid | PK, default random | |
| meter_id | uuid | NOT NULL, FK → meters.id | Ownership inherited via this meter |
| billing_month | date | NOT NULL | Pinned to `YYYY-MM-01` (research R9) |
| import_peak | numeric(12,2) | NOT NULL, ≥ 0 | Cumulative kWh |
| import_off_peak | numeric(12,2) | NOT NULL, ≥ 0 | Cumulative kWh |
| export_peak | numeric(12,2) | NOT NULL, ≥ 0 | Cumulative kWh |
| export_off_peak | numeric(12,2) | NOT NULL, ≥ 0 | Cumulative kWh |
| reading_date | date | NOT NULL | Actual date reading taken |
| notes | varchar(500) | nullable | |
| created_at | timestamp | NOT NULL, default now() | |

**Constraints**
- `UNIQUE (meter_id, billing_month)` (FR-018) — inherently per-user since a meter has one owner.
- Each value ≥ prior month's same value unless override (FR-019), checked in the action against the prior row.
- `billing_month >= 2026-06-01` (FR-022), Zod refinement (optionally a CHECK).

## Table: `simple_meter_readings`

| Column | Type | Constraints | Notes |
|--------|------|-------------|-------|
| id | uuid | PK, default random | |
| meter_id | uuid | NOT NULL, FK → meters.id | |
| billing_month | date | NOT NULL | Pinned to `YYYY-MM-01` |
| current_reading | numeric(12,2) | NOT NULL, ≥ 0 | Cumulative kWh |
| reading_date | date | NOT NULL | |
| notes | varchar(500) | nullable | |
| created_at | timestamp | NOT NULL, default now() | |

**Constraints**: `UNIQUE (meter_id, billing_month)`; `current_reading` ≥ prior unless override; `billing_month >= 2026-06-01`.

## Derived values (computed, NOT stored)

For a meter + billing month, `prev` = most recent recorded row for that meter with an earlier `billing_month` (via `LAG`). No `prev` → **baseline**, no consumption (FR-026).

**Green** (given `curr`, `prev`):
- `units_consumed_import = (curr.import_peak − prev.import_peak) + (curr.import_off_peak − prev.import_off_peak)`
- `units_consumed_export = (curr.export_peak − prev.export_peak) + (curr.export_off_peak − prev.export_off_peak)`
- `net_units = units_consumed_import − units_consumed_export` (may be negative — display as-is)

**Simple**: `units_consumed = curr.current_reading − prev.current_reading`

**Dashboard (current month, per user)**: `total_import = Σ simple.units_consumed + green.units_consumed_import` (FR-028).

**Month status**: `Complete` if `reading_date` ≥ last day of `billing_month`, else `In Progress` (FR-021).

## Relationships

```text
users (1) ──< (N) meters
meters (1) ──< (N) green_meter_readings    [type = green]
meters (1) ──< (N) simple_meter_readings   [type = simple]
```

## Validation & authorization rules (mapped to requirements)

| Rule | Requirement | Layer |
|------|-------------|-------|
| Authenticated session required | FR-004 | proxy (optimistic) + DAL `requireUser()` (authoritative) |
| Reads scoped to session user | FR-007 | queries filter `meters.user_id` |
| Writes verify ownership before mutating | FR-006, FR-008, FR-009 | action loads meter, asserts `user_id === session` |
| Unique email, hashed password, generic errors | FR-001, FR-002, FR-005 | Zod + `users` unique + argon2 |
| Password policy (≥8, letter+number) | FR-001 | Zod (auth) |
| Reading ≥ previous (override allowed) | FR-019 | Action (query prior row) |
| One reading per meter per month | FR-018 | DB `UNIQUE` + action pre-check |
| billing_month ≥ 2026-06-01 | FR-022 | Zod refinement |
| Values ≥ 0; green 4 values / simple 1 | data integrity, FR-016/FR-017 | Zod + numeric type |
| Baseline → no consumption | FR-026 | Query (`LAG` NULL → omit) |
| No seed / empty account | FR-014, FR-031 | No seed script; empty-state UI |
| Inactive meter rejects new readings | FR-013, FR-015 | Action (check `is_active`) |

## State transitions

- **User**: `registered` (no further states this version; no verification/reset/delete).
- **Meter**: `active` ⇄ `inactive` (deactivate FR-013 / reactivate via edit FR-012). No hard delete.
- **Reading**: create → edit → delete (FR-020). Editing/deleting a month changes the *next* month's derived consumption; since consumption is computed on read, no cascade is stored.
