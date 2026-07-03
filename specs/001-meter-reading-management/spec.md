# Feature Specification: Electricity Meter Reading Management

**Feature Branch**: `001-meter-reading-management`  
**Created**: 2026-07-03 (updated for PRD v2.0 — multi-user + auth)  
**Status**: Draft  
**Input**: User description: "take PRD (Electricity Meter Reading Management System v2.0) to create specs — now multi-user with email/password auth, per-user data isolation, no seed data"

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Register, sign in, and access only your own data (Priority: P1)

Any visitor can create an account with an email and password, sign in, and sign out. Once signed in they see only their own meters and readings; another user's data is never visible or reachable. Every account — including the owner's — starts empty and is prompted to add its first meter. There is no pre-seeded data.

**Why this priority**: This is the foundation of the multi-user product. Every other capability reads and writes user-owned data, so account creation, authentication, and per-user isolation must exist before anything else is meaningful or safe. Without it there is no way to attribute or protect data.

**Independent Test**: Register two separate accounts. As account A, add a meter and a reading. Sign out, sign in as account B, and confirm B sees an empty dashboard with no trace of A's meter — and that directly attempting to open or edit A's meter is rejected. Confirm sign-out returns to the sign-in screen and protected pages are inaccessible without a session.

**Acceptance Scenarios**:

1. **Given** a visitor with no account, **When** they register with a unique email and a password meeting the minimum policy, **Then** the account is created, they are signed in, and they land on an empty dashboard prompting them to add their first meter.
2. **Given** an email already registered, **When** someone attempts to register with that email, **Then** registration is refused with a clear, non-leaking message.
3. **Given** a password below the minimum policy, **When** the user submits registration, **Then** it is rejected with guidance on the requirement.
4. **Given** a registered user, **When** they sign in with correct credentials, **Then** they reach their own dashboard; with incorrect credentials they are refused with a generic error.
5. **Given** a signed-in user, **When** they sign out, **Then** their session ends and protected pages redirect to sign-in.
6. **Given** an unauthenticated request to any protected page, **When** it is made, **Then** the user is redirected to sign-in.
7. **Given** user A owns a meter, **When** user B tries to view, edit, delete, or export that meter or its readings, **Then** the attempt is rejected (treated as not found).

---

### User Story 2 - Log monthly readings and see consumption (Priority: P1)

A signed-in user reads their physical meters once a month and records the values. For a green (net/solar) meter they enter four cumulative values (Import Peak, Import Off-Peak, Export Peak, Export Off-Peak); for each simple meter they enter one cumulative value. The app derives how many units were consumed (and, for the green meter, exported) that month by comparing against that meter's previous month — the user never re-types the previous value.

**Why this priority**: This is the core reason the product exists — an accurate digital record that computes consumption automatically. Everything else (dashboard, history, export) reads from this data. It is P1 alongside auth because together they form the first usable, valuable slice.

**Independent Test**: As a signed-in user with one green and one simple meter, enter a June 2026 baseline for each, then a July 2026 reading, and confirm the app shows the correct units consumed (July − June) per meter and category, with no consumption for the baseline month.

**Acceptance Scenarios**:

1. **Given** a green meter with no prior reading, **When** the user enters June 2026 values for all four categories, **Then** the reading is saved as the baseline and no consumption is calculated for June.
2. **Given** a green meter with a June 2026 baseline, **When** the user enters July 2026 values, **Then** the app displays units consumed (import), units exported, and net (import − export) for July, each derived from July minus June across the relevant categories.
3. **Given** a simple meter has a prior month reading, **When** the user opens the reading form, **Then** the previous month's reading is shown read-only for reference and units consumed is derived after the current reading is entered.
4. **Given** a reading already exists for a meter and billing month, **When** the user tries to add another for the same meter and month, **Then** the app prevents a duplicate and offers to edit the existing reading instead.
5. **Given** a cumulative reading, **When** the user enters a value lower than the previous month's value, **Then** the app blocks the entry with a validation message and offers an override for meter replacement/rollover.
6. **Given** the earliest supported month is June 2026, **When** the user attempts a reading for any month before June 2026, **Then** the app rejects it.

---

### User Story 3 - View current-month dashboard (Priority: P2)

When a signed-in user opens the app they land on a dashboard summarizing their current billing month at a glance: a card per owned meter, their total imported units, the green meter's import-vs-export breakdown, and whether this month's data is complete or still in progress.

**Why this priority**: The dashboard turns raw readings into the headline "how are we doing this month" insight. It depends on US2's data but delivers the product's most-used view.

**Independent Test**: With readings for the current and previous month on one account, open the dashboard and confirm each meter card shows correct current-month figures, the total import equals the sum of the user's simple meters plus green import, and the green import-vs-export comparison renders — while a second account's dashboard stays empty.

**Acceptance Scenarios**:

1. **Given** readings exist for the current and previous month, **When** the user opens the dashboard, **Then** each simple meter card shows current-month units consumed so far and the green meter card shows Import total, Export total, and Net units.
2. **Given** current-month readings exist, **When** the dashboard loads, **Then** a combined "Total Import" figure is shown equal to the user's simple meters' consumption plus their green meter's import.
3. **Given** current-month green readings exist, **When** the dashboard loads, **Then** an Import vs. Export visual comparison is shown for the current month.
4. **Given** the current month's reading was taken before month end, **When** the dashboard loads, **Then** the month is labeled "In Progress"; if taken at/after month end it is labeled "Complete".
5. **Given** a brand-new account with no meters, **When** the user opens the dashboard, **Then** an empty state prompts them to add their first meter.

---

### User Story 4 - Manage meters (Priority: P2)

A signed-in user can view their own meters, add a new meter of either type, edit its details, and deactivate a meter without losing its history. Every user creates all of their own meters; nothing is pre-seeded.

**Why this priority**: Meters are the foundation readings attach to. Because there is no seed, adding meters is essential — but the very first slices (auth + logging) can be demonstrated as a meter is created inline, so full CRUD sits at P2.

**Independent Test**: As a signed-in user, add a new simple meter, confirm it appears in the meter list and is available for reading entry; edit its name; deactivate it and confirm it no longer accepts new readings but its history is preserved — and that it never appears for any other user.

**Acceptance Scenarios**:

1. **Given** the meter list, **When** the user adds a meter and selects a type (green or simple) with a name and optional meter number, **Then** it is created under their account and becomes available for reading entry.
2. **Given** an existing owned meter, **When** the user edits its name, meter number, or active status, **Then** the changes are saved and reflected in the list.
3. **Given** an owned meter with historical readings, **When** the user deactivates it, **Then** it stops appearing as an option for new readings but all its past readings remain viewable.
4. **Given** the meter list, **When** the user views it, **Then** each of their meters shows its type, active status, and last reading date, and no other user's meters appear.

---

### User Story 5 - Review historical stats and trends (Priority: P3)

A signed-in user can open a stats/history view for their own meters showing month-by-month consumption since June 2026 as a table and trend chart, filter by meter and date range, and compare their meters side by side. For a green meter the breakdown includes each import/export category and net units per month.

**Why this priority**: Trends add long-term value but are only meaningful once several months of data exist, so they follow the core logging and dashboard slices.

**Independent Test**: With several months of readings on one account, open the stats view, select the green meter, and confirm the month-by-month table and trend chart show the per-category breakdown and net units, then apply a date-range filter and confirm the view updates — all scoped to that account.

**Acceptance Scenarios**:

1. **Given** multiple months of readings, **When** the user opens the stats view for a meter, **Then** a month-by-month table and trend chart of units consumed since June 2026 are shown.
2. **Given** a green meter is selected, **When** the user views its stats, **Then** the breakdown by Import Peak, Import Off-Peak, Export Peak, Export Off-Peak, and Net units per month is shown.
3. **Given** the stats view, **When** the user filters by meter and/or date range, **Then** the table and chart update to the selection.
4. **Given** the user has multiple meters, **When** they choose side-by-side comparison for a selected month or range, **Then** their meters' consumption is shown together for comparison.

---

### User Story 6 - Export your data for backup (Priority: P3)

A signed-in user can export their own readings to a CSV file for an offline backup.

**Why this priority**: Peace-of-mind backup is valuable but not required for day-to-day use; it is the last slice.

**Independent Test**: With readings present on an account, trigger the export and confirm a CSV is produced containing every reading for that account (and no other account's data) with its meter, billing month, and values.

**Acceptance Scenarios**:

1. **Given** readings exist for the signed-in user, **When** they request an export, **Then** a CSV file is produced containing all of their readings for all of their meters with billing month, values, and reading date — and nothing belonging to other users.

---

### Edge Cases

- **Cross-user access**: Any attempt (via UI or a crafted request) to read/write/export a meter or reading not owned by the signed-in user must be rejected as not-found; user identity is always taken from the session, never trusted from client input.
- **Duplicate email registration**: Refused without revealing more than necessary about existing accounts (avoid user enumeration).
- **Session expiry / signed-out access**: Protected pages redirect to sign-in; in-flight actions from an expired session are rejected.
- **Empty account**: A new user with no meters sees a helpful empty state, not an error or blank screen.
- **Baseline month**: A meter's first recorded month (June 2026 at the earliest) has no prior month, so no consumption is calculated — it establishes a baseline, not "zero consumption".
- **Meter rollover / replacement**: A cumulative reading can legitimately drop when a meter rolls over or is replaced; the validation block must be overridable and the override recorded.
- **Gap months**: If a month is skipped, consumption for the next recorded month is computed against the most recent prior reading, not an assumed month; stats must not fabricate missing months.
- **Editing/deleting a past reading**: Changing or removing an earlier reading changes the derived consumption of the following month; dependent figures must recalculate consistently.
- **In-progress current month**: A mid-month reading must be labeled partial/in-progress and not mistaken for a final monthly value.
- **Green export exceeding import**: A negative net must display correctly rather than being clamped or treated as an error.
- **Deactivated meter with history**: Retains and displays its history while being excluded from new-reading entry.

## Requirements *(mandatory)*

### Functional Requirements

#### Authentication & Accounts

- **FR-001**: System MUST let a visitor register an account with an email and password; email MUST be unique (case-insensitive) and password MUST meet a minimum strength policy.
- **FR-002**: System MUST store passwords only as a secure hash, never in plaintext, and MUST never expose or log them.
- **FR-003**: Users MUST be able to sign in with email + password and sign out.
- **FR-004**: System MUST require an authenticated session for all application pages and actions (dashboard, meters, readings, stats, export), redirecting unauthenticated requests to sign-in.
- **FR-005**: System MUST reject registration with an already-registered email and invalid sign-in attempts using clear messages that avoid revealing whether an email exists beyond what registration inherently requires.
- **FR-006**: System MUST assign ownership of every meter (and, through it, every reading) to the creating user, derived from the session at creation time; ownership is immutable in this version.

#### Data Isolation

- **FR-007**: System MUST scope every read (meter list, dashboard, stats, comparison, export) to the signed-in user's data only.
- **FR-008**: System MUST verify ownership on every write (create/edit/delete of meter or reading) before mutating, rejecting attempts against data the user does not own as not-found.
- **FR-009**: System MUST NOT expose any path that returns or mutates another user's meters or readings.

#### Meter Management

- **FR-010**: Users MUST be able to add a meter to their own account, choosing type (green or simple) with a name and optional meter reference number.
- **FR-011**: System MUST display a list of the signed-in user's meters showing type, active/inactive status, and last reading date.
- **FR-012**: Users MUST be able to edit their own meter's name, reference number, and active status.
- **FR-013**: System MUST allow a user to deactivate (soft-disable) their own meter so it is excluded from new-reading entry while its historical readings remain viewable.
- **FR-014**: System MUST NOT pre-seed any meters or readings for any account; every account starts empty and all meters are user-created.

#### Reading Entry

- **FR-015**: Users MUST be able to record a monthly reading for any active meter they own, tied to a billing month.
- **FR-016**: For a green meter, the entry MUST capture four cumulative values: Import Peak, Import Off-Peak, Export Peak, Export Off-Peak.
- **FR-017**: For a simple meter, the entry MUST capture a single cumulative current reading and MUST display the previous month's reading read-only for reference.
- **FR-018**: System MUST prevent more than one reading per meter per billing month, offering to edit the existing one instead of creating a duplicate.
- **FR-019**: System MUST validate that each new cumulative value is greater than or equal to the previous month's corresponding value, and MUST provide an override for legitimate meter replacement or rollover.
- **FR-020**: Users MUST be able to edit or delete a previously recorded reading, after which dependent consumption figures recalculate.
- **FR-021**: System MUST allow a reading for the current in-progress month before the month closes, and MUST label each month's data as "Complete" or "In Progress".
- **FR-022**: System MUST reject readings for any billing month earlier than June 2026.

#### Consumption Calculation

- **FR-023**: System MUST derive consumption at read time by comparing a month's reading to that meter's prior recorded month rather than storing consumption values, so edits to past readings stay consistent.
- **FR-024**: For a green meter, System MUST compute units consumed (import) as the sum of peak and off-peak import increases, units exported as the sum of peak and off-peak export increases, and net units as import minus export.
- **FR-025**: For a simple meter, System MUST compute units consumed as the current reading minus the previous recorded month's reading.
- **FR-026**: System MUST NOT calculate consumption for a meter's first (baseline) recorded month, presenting it as a baseline rather than as zero consumption.

#### Dashboard

- **FR-027**: System MUST show, on the dashboard, a per-meter summary card for the current month for the signed-in user's meters — simple meters showing units consumed so far, the green meter showing Import total, Export total, and Net units.
- **FR-028**: System MUST show a combined "Total Import" figure for the current month equal to the user's simple meters' consumption plus their green meter's import.
- **FR-029**: System MUST show a green-meter Import vs. Export comparison for the current month, and a running trend across months where data exists.
- **FR-030**: System MUST indicate on the dashboard whether the current month's data is complete or still in progress.
- **FR-031**: System MUST show a helpful empty state on the dashboard when the signed-in user has no meters yet.

#### Historical Stats

- **FR-032**: System MUST provide a stats/history view showing, per owned meter, a month-by-month record of units consumed from June 2026 onward.
- **FR-033**: For a green meter, the stats view MUST break down each month by Import Peak, Import Off-Peak, Export Peak, Export Off-Peak, plus net units.
- **FR-034**: Users MUST be able to filter stats by meter and by date range.
- **FR-035**: System MUST present consumption trends as a visual chart across months for each meter.
- **FR-036**: Users MUST be able to compare their meters' consumption side by side for a selected month or range.

#### Data & Backup

- **FR-037**: Users MUST be able to export their own readings as a CSV file for backup, containing no other user's data.
- **FR-038**: System MUST use a clear month/year format aligned with a calendar-month billing cycle, and record all quantities in kWh.

### Key Entities *(include if feature involves data)*

- **User**: An account holder. Has a unique email, a securely hashed password, an optional display name, and a creation time. Owns many meters. Users are peers — there is no admin role and no cross-user visibility.
- **Meter**: A physical electricity connection tracked by exactly one user (its owner). Has a name, a type (green net meter or simple meter), an optional reference number, an optional installation date, an active/inactive status, and a creation time. Owns many monthly readings.
- **Green Meter Reading**: One record per green meter per billing month, holding the four cumulative values (Import Peak, Import Off-Peak, Export Peak, Export Off-Peak), the billing month, the actual reading date, and optional notes.
- **Simple Meter Reading**: One record per simple meter per billing month, holding the single cumulative current reading, the billing month, the actual reading date, and optional notes.
- **Derived Consumption** (calculated, not stored): For a given meter and month — import, export, and net units for a green meter; units consumed for a simple meter — each derived from the difference against that meter's prior recorded month.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A visitor can register and reach their empty dashboard in under 1 minute.
- **SC-002**: 100% of data views and actions are scoped to the signed-in user — in testing, no user can retrieve or modify another user's meters or readings through any path.
- **SC-003**: A user can record a full month's reading for their meters in under 3 minutes.
- **SC-004**: For any month after the baseline, the consumption figures shown match a manual subtraction of the entered readings 100% of the time.
- **SC-005**: The dashboard and stats views load in under 1 second for the expected data volume (a handful of meters, ~12–36 monthly rows per year per user).
- **SC-006**: Duplicate readings for the same meter and month, and cumulative values that decrease without an explicit override, are prevented in 100% of attempts.
- **SC-007**: 100% of a user's recorded readings from June 2026 onward are recoverable via their CSV export, and the export contains no other user's data.
- **SC-008**: A first-time user can register and enter their first baseline reading without training or documentation, using only on-screen guidance.

## Assumptions

- **Multi-user with email + password**: Authentication is email + password; there is no social/third-party sign-in and no passwordless sign-in in this version.
- **No email verification**: Accounts are usable immediately after registration; email verification is not required.
- **No password reset in this version**: Forgot-password/reset flows are out of scope (deferred); users are responsible for retaining their password.
- **Open self-registration**: Anyone can register; there is no invite/approval gate (remains an open question for future tightening).
- **Flat ownership, no sharing**: Each meter belongs to exactly one user; shared households/teams and any admin or cross-user roles are out of scope.
- **No seed data**: No meters or readings are pre-created for any account, including the owner's.
- **Manual entry only**: Readings are typed by hand; no automated smart-meter/IoT ingestion or utility (WAPDA/DISCO) API integration.
- **No billing/cost calculation**: Only unit (kWh) consumption is tracked; tariff slabs, bill amounts, and net-metering buy-back rates are out of scope.
- **Responsive web only**: A responsive web app covering desktop and mobile browsers; no native mobile app.
- **Fixed meter shapes**: A green meter always has exactly the four named readings and a simple meter exactly one; no user-defined custom reading fields.
- **Peak/off-peak windows not configured**: The user records the four green-meter values as read; the app does not store seasonal time-of-use hour windows.
- **No photo attachments** and **no reminders/notifications** in this version.
- **Billing month is a calendar month**, identified by year and month, earliest being June 2026.
