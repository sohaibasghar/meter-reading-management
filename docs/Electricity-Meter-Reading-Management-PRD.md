# Product Requirements Document (PRD)
## Electricity Meter Reading Management System (Pakistan)

**Version:** 2.0
**Date:** July 2026
**Owner:** Sohaib Asghar
**Status:** Draft

> **v2.0 change:** Introduces user authentication and multi-user support. The app is no longer single-user — any user can register, sign in, and track their **own** meters and readings in full isolation from other users. Auth is email + password (Auth.js). See §4, §5.3, §6.0, §7, §8.

---

## 1. Overview

A **multi-user** web application to track electricity meter readings and monthly unit consumption. Each user registers an account, signs in, and manages their **own** set of meters — typically a mix of one **Net/Green Meter** (with solar installed, on a peak/off-peak export-import tariff) and one or more **Simple Meters**. Every user logs readings month by month, views historical consumption trends, and sees a dashboard summarizing usage for the current billing month, including solar export vs. import for their green meter(s). A user only ever sees and edits their own meters and readings.

The account owner (Sohaib) tracks a household of three meters (1 Green + 2 Simple); the same product now serves any other user tracking their own meters. Every account — including the owner's — starts empty and the user adds their own meters; there is no pre-seeded data.

Data tracking begins from **June 2026**.

---

## 2. Background & Context

The user has solar panels installed and is billed under Pakistan's **Net Metering** scheme, where a smart/"Green" meter records four separate readings:

- **Import Peak** — grid units consumed during peak hours
- **Import Off-Peak** — grid units consumed during off-peak hours
- **Export Peak** — solar units sent back to the grid during peak hours
- **Export Off-Peak** — solar units sent back to the grid during off-peak hours

The two other connections use **simple (non-net) meters**, which only require a single cumulative reading per month (previous vs. current reading to derive units consumed).

Currently, this data is likely tracked manually (e.g., on paper or in scattered notes/photos of the meter/bill). This product digitizes and centralizes that process.

---

## 3. Goals & Objectives

1. Let any user **register an account and sign in** (email + password), and access only their own data.
2. Allow each user to register and manage multiple electricity meters of their own (Green and/or Simple — extensible to more).
3. Allow monthly reading entry per meter, with the correct fields depending on meter type.
4. Automatically calculate unit consumption (current − previous) per meter, per category, per month.
5. Provide a per-user dashboard summarizing:
   - Current month's usage across that user's meters.
   - Green meter Import vs. Export breakdown (Peak + Off-Peak).
6. Provide historical stats/trends across months (bar/line charts, tables) per meter.
7. Support data starting from **June 2026** onward.
8. **Isolate every user's data** — no user can see, edit, or export another user's meters or readings.

### Non-Goals (Out of Scope for this version)
- Integration with WAPDA/DISCO (LESCO/IESCO/K-Electric etc.) APIs or bill scraping — no such public API exists.
- Automatic bill amount calculation/tariff slabs (may be a future phase).
- **Shared households / teams** — a meter belongs to exactly one user; multiple users sharing/co-editing the same meter is out of scope (see §11).
- Social / third-party sign-in (Google, magic link, etc.) — **email + password only** for this version.
- Roles/permissions beyond "owner of one's own data" (no admin console, no user management UI).
- Mobile app (native) — web-responsive is sufficient.
- Real-time IoT/smart meter data ingestion (manual entry only).

---

## 4. Users

| User | Description |
|---|---|
| Registered User | Any person who registers an account. Manages their own meters, enters readings monthly, and views their own dashboard/stats. Sees only their own data. |
| Account Owner (Sohaib) | The original homeowner. Functionally an ordinary Registered User who adds their own household meters (typically 1 Green + 2 Simple). No elevated privileges over other users' data, and no pre-seeded meters. |

**Multi-user application.** There is a single, flat role — every user is the owner of their own data. There is no admin role and no cross-user visibility. New users self-register; there is no invite/approval gate for this version.

Each user's meters and readings are **owned by that user** (via a `user_id`) and are strictly isolated: all reads, writes, and exports are scoped to the signed-in user. Unauthenticated visitors can only reach the sign-in / register pages.

---

## 5. Meter Types & Data Model

### 5.1 Meter Types

| Type | Description | Fields Tracked per Reading |
|---|---|---|
| **Green Meter (Net Meter)** | Solar-connected net meter | Import Peak, Import Off-Peak, Export Peak, Export Off-Peak |
| **Simple Meter** | Standard non-solar meter | Single cumulative reading (current) |

### 5.2 Entities

**User** (new in v2.0)
| Field | Type | Notes |
|---|---|---|
| id | UUID | Primary key |
| email | string (unique) | Login identifier; case-insensitive unique |
| password_hash | string | Argon2/bcrypt hash — plaintext passwords are never stored |
| name | string (optional) | Display name |
| email_verified | timestamp (optional) | Reserved for optional email verification (see §11) |
| created_at | timestamp | |

> Session/account persistence tables required by the auth library (e.g. `sessions`, and Auth.js `accounts`/`verification_tokens` if used) are provided by the Auth.js Drizzle adapter and are not enumerated here.

**Meter**
| Field | Type | Notes |
|---|---|---|
| id | UUID | Primary key |
| user_id | UUID (FK → users.id) | **Owner.** Every meter belongs to exactly one user. All queries filter by this. (new in v2.0) |
| name | string | e.g., "Home Green Meter", "Shop Meter", "Guest Meter" |
| type | enum | `green` \| `simple` |
| meter_number | string (optional) | Reference number printed on the physical meter/bill |
| installation_date | date (optional) | For context |
| is_active | boolean | Soft-disable a meter without deleting history |
| created_at | timestamp | |

> Readings (`GreenMeterReading`, `SimpleMeterReading`) inherit ownership through their `meter_id` → `meters.user_id`. Reading queries join/filter on the owning meter's `user_id` so a user can never read or write another user's readings. `(user_id, billing_month)` uniqueness is still scoped per meter via the existing `(meter_id, billing_month)` constraint, which is inherently per-user because a meter has one owner.

**GreenMeterReading** (one row per meter per month)
| Field | Type | Notes |
|---|---|---|
| id | UUID | |
| meter_id | UUID (FK) | |
| billing_month | date (YYYY-MM-01) | The month this reading represents |
| import_peak | decimal | Cumulative meter reading (kWh) |
| import_off_peak | decimal | Cumulative meter reading (kWh) |
| export_peak | decimal | Cumulative meter reading (kWh) |
| export_off_peak | decimal | Cumulative meter reading (kWh) |
| reading_date | date | Actual date reading was taken/entered |
| notes | string (optional) | |
| created_at | timestamp | |

> Consumption per category for a given month = `current_month.value − previous_month.value` for that same category. The **first entered month (June 2026)** has no "previous," so no consumption is computed for it — it establishes the baseline.

**SimpleMeterReading** (one row per meter per month)
| Field | Type | Notes |
|---|---|---|
| id | UUID | |
| meter_id | UUID (FK) | |
| billing_month | date (YYYY-MM-01) | |
| current_reading | decimal | Cumulative meter reading (kWh) |
| reading_date | date | |
| notes | string (optional) | |
| created_at | timestamp | |

> "Previous reading" is not stored redundantly — it is derived from the prior month's `current_reading` for the same meter, to avoid data entry errors/duplication. Units consumed = `this_month.current_reading − previous_month.current_reading`.

**Derived / Computed values (not stored, calculated on read):**
- `units_consumed_import` (Green) = `(import_peak_this − import_peak_prev) + (import_off_peak_this − import_off_peak_prev)`
- `units_consumed_export` (Green) = `(export_peak_this − export_peak_prev) + (export_off_peak_this − export_off_peak_prev)`
- `net_units` (Green) = `units_consumed_import − units_consumed_export`
- `units_consumed` (Simple) = `current_reading_this − current_reading_prev`

### 5.3 Data Isolation & Ownership (new in v2.0)

- Every `Meter` row carries a `user_id` foreign key to `users`. This is the single ownership anchor; readings derive ownership through their meter.
- **All** read queries (meter lists, dashboard aggregates, stats, comparison, CSV export) MUST filter by the signed-in user's id. There is no query path that returns cross-user rows.
- **All** write actions (create/edit/delete meter, create/edit/delete reading) MUST verify that the target meter's `user_id` equals the signed-in user's id before mutating; otherwise the request is rejected (treated as not-found).
- Ownership is assigned at creation time from the session and is immutable — a meter cannot be transferred between users in this version.
- Enforcement lives on the server (session-derived user id), never trusting a client-supplied user id.

---

## 6. Functional Requirements

### 6.0 Authentication & Accounts (new in v2.0)

- **FR-A1:** A visitor can **register** an account with email + password. Email must be unique (case-insensitive); password must meet a minimum strength policy (see §7). Passwords are stored only as a secure hash.
- **FR-A2:** A registered user can **sign in** with email + password and **sign out**.
- **FR-A3:** All application pages (dashboard, meters, readings, stats, export) require an authenticated session; unauthenticated requests are redirected to sign-in.
- **FR-A4:** Every meter and reading is **owned by the creating user**; all listing, dashboard, stats, and export views show only the signed-in user's data (see §5.3).
- **FR-A5:** A user cannot access, edit, delete, or export another user's meters or readings — such attempts are rejected/return not-found.
- **FR-A6:** On registration **every** user — including the owner — starts with **no meters** (empty state) and is guided to add their first meter. There is no pre-seeded data for any account.
- **FR-A7:** Invalid credentials, duplicate-email registration, and weak passwords produce clear, non-leaking error messages (no indication of whether an email already exists beyond what registration requires).

### 6.1 Meter Management
- **FR-1:** User can add a new meter **to their own account**, selecting type (Green / Simple) and entering a name and optional meter number.
- **FR-2:** User can view a list of **their own** meters with type, status, and last reading date.
- **FR-3:** User can edit their own meter's details (name, meter number, active status).
- **FR-4:** User can deactivate (soft-delete) their own meter without losing historical readings.
- **FR-5 (no seed):** No meters are pre-seeded for any account. Every user — including the owner — creates all of their meters via the "Add Meter" flow (FR-1), which is always available.

### 6.2 Reading Entry
- **FR-6:** User can add a monthly reading for any active meter.
- **FR-7:** For a **Green Meter**, the entry form must show 4 fields: Import Peak, Import Off-Peak, Export Peak, Export Off-Peak.
- **FR-8:** For a **Simple Meter**, the entry form must show 1 field: Current Reading. The system should display the previous month's reading (read-only, for reference) alongside it.
- **FR-9:** The system must prevent duplicate readings for the same meter + same billing month (allow edit instead of duplicate create).
- **FR-10:** The system must validate that a new reading's value(s) are ≥ the previous month's value(s) (cumulative meters should not decrease), with an override option in case of meter replacement/rollover.
- **FR-11:** User can edit or delete a previously entered reading (with recalculation of dependent stats).
- **FR-12:** Readings can be entered for the current ongoing (in-progress) month before the month closes, allowing "mid-month" tracking. The system should clearly label whether a month's data is "Complete" (reading taken at/after month end) or "In Progress" (partial/estimated).
- **FR-13:** The earliest allowed billing month is **June 2026**; the system should not allow entries prior to this.

### 6.3 Dashboard (Home View)
- **FR-14:** Dashboard displays a summary card per **owned** meter for the **current month**, showing:
  - Simple meters: current month units consumed (so far).
  - Green meter: Import total (Peak + Off-Peak), Export total (Peak + Off-Peak), and Net units.
- **FR-15:** Dashboard displays a combined "Total Import" stat (sum of the user's simple meters + their green meter import) for the current month.
- **FR-16:** Dashboard shows a Green Meter Import vs. Export comparison (e.g., bar or donut chart) for the current month, and ideally a running trend across months.
- **FR-17:** Dashboard highlights whether the current month's data is complete or still in progress (partial reading).

### 6.4 Historical Stats / Reports
- **FR-18:** A "Stats" or "History" view showing, per meter, a month-by-month table/chart of units consumed since June 2026.
- **FR-19:** For the Green Meter, breakdown by Import Peak / Import Off-Peak / Export Peak / Export Off-Peak per month, plus Net units per month.
- **FR-20:** Ability to filter stats by meter and by date range.
- **FR-21:** Visual trend chart (line or bar) comparing consumption across months for each meter.
- **FR-22:** Ability to compare all of the user's meters' consumption side-by-side for a selected month or range.

---

## 7. Non-Functional Requirements

| Category | Requirement |
|---|---|
| Platform | Responsive web app (desktop + mobile browser) |
| Performance | Dashboard and stats should load in <1s for expected data volume (a handful of meters, ~12–36 monthly rows/year) per user |
| Data Integrity | Prevent duplicate/negative consumption entries; validate cumulative readings |
| **Authentication** | Email + password. Passwords hashed with a modern algorithm (Argon2id or bcrypt); never stored or logged in plaintext. Sessions via secure, HTTP-only cookies. |
| **Authorization / Isolation** | Every data access is scoped to the signed-in user server-side (§5.3). No endpoint returns or mutates another user's data. User id is always taken from the session, never from client input. |
| **Password policy** | Minimum length (e.g. ≥ 8 chars); reject common/breached passwords where feasible. Generic error messages that avoid user enumeration. |
| Currency/Units | Units in kWh; no currency/billing calculation in this version |
| Localization | Dates should support a clear month/year format familiar to Pakistani billing cycles (calendar month) |
| Backup | Each user can export **their own** readings (CSV) for backup/peace of mind |
| Hosting | Lightweight — Neon (serverless Postgres) backend + Next.js frontend, matching user's existing stack |

---

## 8. Tech Stack

- **Frontend:** Next.js (App Router) + TypeScript
- **UI Components:** shadcn/ui + Tailwind CSS
- **Database:** Neon (Serverless Postgres)
- **ORM:** Drizzle ORM + drizzle-kit (migrations) — schema for `meters`, `green_meter_readings`, `simple_meter_readings` tables
- **Charts:** Recharts (pairs well with shadcn's chart components) for consumption trend visualizations
- **Auth:** **Auth.js (NextAuth)** with the **Credentials provider** (email + password) and the **Drizzle adapter** over Neon. Password hashing via Argon2id (`@node-rs/argon2`) or bcrypt. Session strategy: JWT or database sessions (either is acceptable); cookies HTTP-only + secure. Route protection via middleware + a server-side session check in every server action / route handler.
- **Validation:** Zod for form + API input validation (pairs naturally with Drizzle schema types and shadcn forms), including registration/login schemas and the password policy
- **Hosting:** Vercel (frontend + API routes) + Neon (DB, serverless — scales to zero, good fit for a low-traffic personal app)

### 8.1 Drizzle Schema Sketch

```ts
// db/schema.ts
import { pgTable, uuid, varchar, boolean, date, numeric, timestamp, pgEnum } from "drizzle-orm/pg-core";

export const meterTypeEnum = pgEnum("meter_type", ["green", "simple"]);

// New in v2.0 — owner accounts. (Auth.js adapter adds its own
// sessions / accounts / verification_tokens tables alongside this.)
export const users = pgTable("users", {
  id: uuid("id").defaultRandom().primaryKey(),
  email: varchar("email", { length: 255 }).notNull().unique(),
  passwordHash: varchar("password_hash", { length: 255 }).notNull(),
  name: varchar("name", { length: 255 }),
  emailVerified: timestamp("email_verified"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const meters = pgTable("meters", {
  id: uuid("id").defaultRandom().primaryKey(),
  // New in v2.0 — ownership anchor; all queries filter by this.
  userId: uuid("user_id").notNull().references(() => users.id),
  name: varchar("name", { length: 255 }).notNull(),
  type: meterTypeEnum("type").notNull(),
  meterNumber: varchar("meter_number", { length: 100 }),
  installationDate: date("installation_date"),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const greenMeterReadings = pgTable("green_meter_readings", {
  id: uuid("id").defaultRandom().primaryKey(),
  meterId: uuid("meter_id").notNull().references(() => meters.id),
  billingMonth: date("billing_month").notNull(),
  importPeak: numeric("import_peak", { precision: 12, scale: 2 }).notNull(),
  importOffPeak: numeric("import_off_peak", { precision: 12, scale: 2 }).notNull(),
  exportPeak: numeric("export_peak", { precision: 12, scale: 2 }).notNull(),
  exportOffPeak: numeric("export_off_peak", { precision: 12, scale: 2 }).notNull(),
  readingDate: date("reading_date").notNull(),
  notes: varchar("notes", { length: 500 }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const simpleMeterReadings = pgTable("simple_meter_readings", {
  id: uuid("id").defaultRandom().primaryKey(),
  meterId: uuid("meter_id").notNull().references(() => meters.id),
  billingMonth: date("billing_month").notNull(),
  currentReading: numeric("current_reading", { precision: 12, scale: 2 }).notNull(),
  readingDate: date("reading_date").notNull(),
  notes: varchar("notes", { length: 500 }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});
```

- Recommend a **unique constraint** on `(meter_id, billing_month)` in both reading tables to enforce FR-9 (no duplicate monthly readings) at the DB level. Because each meter has one owner, this is inherently per-user.
- Recommend an **index on `meters.user_id`** (and joining readings through the meter) so per-user listing/dashboard/stats stay fast.
- Consumption values (see §5.2) stay **computed at query time** (via a window function / `LAG()` over `billing_month`, or app-level calculation) rather than stored, to avoid drift if a past reading is edited.
- **Every query filters by the session user's id** (directly on `meters.user_id`, and on readings via their owning meter). Ownership checks run server-side before any mutation (§5.3).

### 8.2 Design Rationale: Two Reading Tables vs. One Generic Table

This schema deliberately uses **table-per-type** (a distinct table per meter type: `green_meter_readings`, `simple_meter_readings`) rather than a single generic table like `readings(meter_id, billing_month, category, value)`.

The generic version is an **EAV (Entity-Attribute-Value)** pattern, which is a recognized anti-pattern in relational design *when the set of attributes is fixed and known in advance* — which is the case here (a green meter always has exactly 4 named readings; a simple meter always has exactly 1). EAV is appropriate when a schema must support truly dynamic, user-defined attributes at runtime (e.g., a CMS with custom fields); that flexibility isn't needed for this app's two well-defined meter types.

Table-per-type is the standard best practice for "few known variants, fixed shape each," and gives:
- Real `NOT NULL` / type constraints enforced by Postgres, not application code
- Direct Drizzle-generated TypeScript types per meter type (no nullable fields to guard against)
- Simple aggregation queries (`SUM(export_peak + export_off_peak)`) instead of pivoting rows into columns
- A natural place to add type-specific constraints later (e.g., a `CHECK` that Export never exceeds Import for a green meter)

**If a future requirement introduces meter types with variable/unknown field sets** (e.g., letting the user define arbitrary custom readings per meter), that would be the point to revisit this and consider a more flexible (EAV-style or JSONB-column) schema. For the current, fixed 2-shape domain, table-per-type is the recommended approach.

---

## 9. Key User Flows

### Flow 0 — Register & Sign In (new in v2.0)
1. Visitor opens the app → redirected to sign-in.
2. New visitor chooses "Register," enters email + password (validated against the password policy) → account created → signed in.
3. Returning user signs in with email + password.
4. Every new user — including the owner — lands on an **empty dashboard** prompting "Add your first meter."
5. User can sign out at any time; all pages require a valid session.

### Flow A — Add a Meter
1. User clicks "Add Meter."
2. Selects type: Green or Simple.
3. Enters name, optional meter number.
4. Saves → meter appears in meter list and becomes available for reading entry.

### Flow B — Add a Monthly Reading
1. User selects a meter (or is prompted "Add reading for [Meter] — [Month]" from a dashboard reminder).
2. If Green Meter → form shows 4 fields (Import Peak, Import Off-Peak, Export Peak, Export Off-Peak).
3. If Simple Meter → form shows 1 field (Current Reading), previous month shown for reference.
4. User submits → system validates (no duplicate month, value ≥ previous) → saves → recalculates consumption stats.

### Flow C — View Dashboard
1. User opens app → lands on Dashboard.
2. Sees 3 meter cards for the current month (units consumed / import / export).
3. Sees Green Meter Import vs. Export visual.
4. Can click through to a meter's full history.

### Flow D — View Historical Stats
1. User navigates to "Stats."
2. Selects a meter (or "All").
3. Views month-by-month table and trend chart from June 2026 to present.

---

## 10. Milestones / Phasing

| Phase | Scope |
|---|---|
| **Phase 0 (Auth foundation)** | Registration, sign-in/out, session management, route protection, `users` table + `user_id` ownership on meters, per-user data isolation (§5.3, §6.0) |
| **Phase 1 (MVP)** | Meter CRUD (per user), reading entry (both types), basic dashboard (current month cards), basic history table |
| **Phase 2** | Charts/trend visualizations, Green Meter import vs. export comparison chart, per-user CSV export |
| **Phase 3 (Future)** | Bill/cost estimation using tariff slabs, reminders/notifications to add monthly reading, **shared households/teams**, optional social sign-in and email verification |

---

## 11. Open Questions

1. Should the app send a reminder (e.g., email/notification) near month-end to prompt reading entry?
2. Should cost/billing amount estimation (based on WAPDA/DISCO tariff slabs and net-metering buy-back rates) be included in a later phase?
3. Should readings support photo attachment (e.g., a picture of the physical meter as proof/backup)?
4. Is peak/off-peak time-of-use split fixed, or does it vary seasonally (Pakistan often changes peak hours between summer/winter) — should this be configurable metadata?
5. Should registration be **open to anyone**, or gated (invite/allowlist) to keep it a small trusted group? (Currently: open self-registration.)

> **Decided for this version:** Email verification is **not required** (accounts are usable immediately). Password reset / forgot-password is **not included** (deferred to a future phase).

---

## 12. Appendix — Illustrative Data (Not Seeded)

The table below is only an **illustration** of the owner's own first manual entries. It is **not** auto-seeded — the owner creates these meters and enters these readings by hand like any other user (FR-5, FR-A6).

| Meter | Type | June 2026 Reading (baseline) |
|---|---|---|
| Green Meter | Green | Import Peak: _____, Import Off-Peak: _____, Export Peak: _____, Export Off-Peak: _____ |
| Meter 2 | Simple | Current Reading: _____ |
| Meter 3 | Simple | Current Reading: _____ |

*(To be filled in when the owner enters their actual June 2026 readings — first month has no consumption calculated, only baseline.)*
