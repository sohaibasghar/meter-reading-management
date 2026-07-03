# Tasks: Electricity Meter Reading Management (v2.0 — multi-user + auth)

**Input**: Design documents from `/specs/001-meter-reading-management/`
**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/

**Tests**: OMITTED by request ("skip tests"). No test tasks are generated. Verification is manual via quickstart.md.

**Organization**: Tasks grouped by user story (US1–US6) for independent, incremental delivery.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependency on an incomplete task)
- **[Story]**: US1–US6 (user-story phases only)
- Paths are repo-root relative, per plan.md structure

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Project initialization and tooling

- [x] T001 Install runtime dependencies: `drizzle-orm @neondatabase/serverless next-auth @auth/drizzle-adapter @node-rs/argon2 recharts` (zod already present)
- [x] T002 Install dev dependency `drizzle-kit`
- [x] T003 [P] Initialize shadcn/ui and add primitives (`button card input form select table badge dialog label`) into `components/ui/`
- [x] T004 [P] Create `drizzle.config.ts` (schema path `lib/db/schema.ts`, out `drizzle/`, dialect postgres, `DATABASE_URL`)
- [x] T005 [P] Add `.env.local` keys `DATABASE_URL` and `AUTH_SECRET` (generate secret via `openssl rand -base64 32`) and document them in `README.md`
- [x] T006 [P] Add shadcn/Tailwind v4 design tokens to `app/globals.css`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Shared plumbing every user story depends on — DB schema, DB client, auth mechanism (config, DAL, proxy), validation, consumption math, app shell

**⚠️ CRITICAL**: No user story work can begin until this phase is complete

- [x] T007 Define full schema in `lib/db/schema.ts`: `meterTypeEnum`; `users` (id, email unique/lowercased, password_hash, name?, email_verified?, created_at); `meters` (+ `user_id` FK→users, index; name, type, meter_number?, installation_date?, is_active default true, created_at); `green_meter_readings` and `simple_meter_readings` (meter_id FK, billing_month, values numeric(12,2), reading_date, notes?, created_at) each with `UNIQUE(meter_id, billing_month)`; Auth.js adapter tables (`accounts`, `sessions`, `verification_tokens`)
- [x] T008 [P] Create Neon + Drizzle client in `lib/db/index.ts`
- [ ] T009 Generate and apply migration: `npx drizzle-kit generate` then `npx drizzle-kit migrate` (depends on T007, T008)
- [x] T010 [P] Implement `lib/validation/auth.ts`: Zod `registerSchema` (email valid+lowercased, password ≥8 with ≥1 letter & ≥1 number, name?) and `loginSchema`
- [x] T011 [P] Implement `lib/validation/readings.ts`: Zod `meterSchema`, `greenReadingSchema`, `simpleReadingSchema` (values ≥0, `billingMonth` refined `≥ 2026-06-01` and pinned to `YYYY-MM-01`, optional `allowOverride`)
- [x] T012 [P] Implement pure consumption math in `lib/consumption.ts`: green import/export/net from a (curr, prev) pair, simple units, baseline → null, negative net allowed
- [x] T013 Implement Auth.js config in `lib/auth/config.ts`: Credentials provider with `authorize` (validate via `loginSchema`, load user by email, argon2-verify `password_hash`, return `{id,email,name}` only), Drizzle adapter, JWT session strategy carrying `userId`, HTTP-only + secure + `sameSite=lax` cookies (depends on T007, T008, T010)
- [x] T014 Create Auth.js route handler in `app/api/auth/[...nextauth]/route.ts` (depends on T013)
- [x] T015 Implement DAL in `lib/auth/dal.ts`: cached `requireUser()` (resolve session → `{userId}`, else `redirect('/login')`) and `getCurrentUser()` (safe fields, never `password_hash`) (depends on T013)
- [x] T016 Create `proxy.ts` at repo root: optimistic cookie-only redirects (unauthenticated → `/login`; authenticated on `/login`|`/register` → `/`) with `matcher` excluding `api`, `_next/static`, `_next/image`, assets
- [x] T017 [P] Create shared UI: `components/empty-state.tsx` ("Add your first meter") and `components/month-status-badge.tsx` (Complete / In Progress)
- [x] T018 Update `app/layout.tsx`: app shell + nav; show signed-in user (via `getCurrentUser`) and a sign-out control (depends on T015)

**Checkpoint**: Foundation ready — auth mechanism, DB, validation, and consumption math exist; user stories can begin

---

## Phase 3: User Story 1 - Register, sign in, and access only your own data (Priority: P1) 🎯 MVP

**Goal**: Anyone can register (email+password), sign in/out, and reach a protected page scoped to their own account; cross-user data is unreachable; accounts start empty.

**Independent Test**: Register accounts A and B; A adds data, B sees an empty dashboard and cannot open A's data by id; sign-out returns to `/login` and protected pages redirect when unauthenticated.

- [x] T019 [US1] Implement `lib/actions/auth.ts` (`'use server'`): `register` (validate, reject duplicate email with generic message, argon2-hash, insert user, sign in, redirect `/`), `login` (Auth.js `signIn('credentials')`, generic error), `logout` (`signOut` → redirect `/login`) (depends on T013, T010)
- [x] T020 [P] [US1] Implement `components/auth-forms.tsx`: login and register client forms using `useActionState`, rendering field errors
- [x] T021 [P] [US1] Create `app/(auth)/register/page.tsx` using the register form
- [x] T022 [P] [US1] Create `app/(auth)/login/page.tsx` using the login form
- [x] T023 [US1] Create protected landing `app/page.tsx`: call `requireUser()`, render the empty-state prompt (this page is enriched into the full dashboard in US3) (depends on T015, T017)
- [x] T024 [US1] Wire the sign-out control in `app/layout.tsx` to the `logout` action (depends on T018, T019)

**Checkpoint**: Auth + isolation baseline fully functional and independently testable

---

## Phase 4: User Story 2 - Log monthly readings and see consumption (Priority: P1) 🎯 MVP

**Goal**: A signed-in user creates a meter, records monthly readings (4-field green / 1-field simple), and sees auto-derived consumption; duplicates, decreases (with override), and pre-June-2026 months are handled.

**Independent Test**: With one green and one simple meter, enter June baseline then July readings; confirm July − June consumption per category and no consumption at baseline.

- [x] T025 [P] [US2] Create `lib/actions/meters.ts` with `createMeter` (`'use server'`): `requireUser()` → validate `meterSchema` → insert with `user_id` from session, `is_active=true` → `revalidatePath('/meters','/')`. (update/deactivate added in US4) (depends on T011, T015)
- [x] T026 [US2] Create `lib/queries.ts` with `requireUser()`-scoped `getMeters()` and prior-month lookup + `getGreenHistory(meterId)`/`getSimpleHistory(meterId)` using `LAG(...) OVER (PARTITION BY meter_id ORDER BY billing_month)`, ownership-checked by `meters.user_id`; derive via `lib/consumption.ts` (depends on T012, T015)
- [x] T027 [US2] Implement `lib/actions/readings.ts` (`'use server'`): `saveGreenReading`, `saveSimpleReading`, `deleteReading` — each `requireUser()` + ownership-assert the meter, validate, upsert on `(meter_id, billing_month)` (duplicate→update), block value < prior unless `allowOverride`, reject inactive/wrong-type, `revalidatePath('/readings','/','/stats')` (depends on T011, T015, T026)
- [x] T028 [P] [US2] Implement `components/reading-form.tsx`: type-aware (4 green fields / 1 simple field), previous-month value shown read-only, override toggle, `useActionState` errors
- [x] T029 [US2] Implement `app/readings/page.tsx`: select an owned active meter + billing month, render `reading-form`, and show computed consumption for the saved month (depends on T026, T027, T028)
- [x] T030 [US2] Add an inline "Add meter" entry point (minimal name+type form calling `createMeter`) reachable from `app/readings/page.tsx` so a meter exists to log against (depends on T025, T028)

**Checkpoint**: MVP complete — register → sign in → add meter → log readings → see consumption

---

## Phase 5: User Story 3 - View current-month dashboard (Priority: P2)

**Goal**: Per-user dashboard: card per owned meter for the current month, Total Import, green Import-vs-Export chart, month status, empty state when no meters.

**Independent Test**: With current+previous month readings, dashboard shows correct per-meter figures, Total Import, and the import/export chart; a fresh account shows the empty state.

- [x] T031 [US3] Extend `lib/queries.ts` with `getDashboard(month?)`: user-scoped, current-month figures per meter, `totalImport`, `greenImportVsExport`, `overallStatus`, `hasMeters` (depends on T026)
- [x] T032 [P] [US3] Implement `components/meter-card.tsx` (simple: units; green: import/export/net) using `month-status-badge`
- [x] T033 [P] [US3] Implement `components/consumption-chart.tsx` (Recharts) for green Import vs Export + monthly trend
- [x] T034 [US3] Enrich `app/page.tsx` into the full dashboard: meter cards, Total Import, import/export chart, status, empty-state when `!hasMeters` (depends on T031, T032, T033)

**Checkpoint**: Dashboard functional on top of US1+US2

---

## Phase 6: User Story 4 - Manage meters (Priority: P2)

**Goal**: Full per-user meter CRUD — list with type/status/last-reading-date, add, edit, deactivate (history retained).

**Independent Test**: Add a simple meter, edit its name, deactivate it (excluded from new readings, history kept); it never appears for another user.

- [x] T035 [US4] Extend `lib/actions/meters.ts` with `updateMeter` (ownership check; `type` locked when readings exist) and `deactivateMeter` (ownership check; `is_active=false`) (depends on T025)
- [x] T036 [US4] Extend `getMeters()` in `lib/queries.ts` to include `lastReadingDate` and active status per meter (depends on T026)
- [x] T037 [P] [US4] Implement meter management UI components (list rows + add/edit dialog using shadcn `dialog`/`form`)
- [x] T038 [US4] Implement `app/meters/page.tsx`: list owned meters + add/edit/deactivate wired to the actions (depends on T035, T036, T037)

**Checkpoint**: Meter management functional

---

## Phase 7: User Story 5 - Review historical stats and trends (Priority: P3)

**Goal**: Per-meter month-by-month table + trend chart since June 2026, green per-category+net breakdown, meter/date-range filters, side-by-side comparison.

**Independent Test**: With several months, stats show green per-category+net table+trend; applying filters updates the view; meters compare side by side.

- [x] T039 [US5] Extend `lib/queries.ts` with `getComparison(range)` and date-range filtering on `getGreenHistory`/`getSimpleHistory` (depends on T026)
- [x] T040 [P] [US5] Implement stats table component (green per-category + net columns) and reuse `consumption-chart` for trends/comparison
- [x] T041 [US5] Implement `app/stats/page.tsx`: meter selector + date-range filter, month-by-month table, trend chart, side-by-side comparison (depends on T039, T040)

**Checkpoint**: Stats functional

---

## Phase 8: User Story 6 - Export your data for backup (Priority: P3)

**Goal**: Signed-in user exports only their own readings as CSV; unauthenticated export is refused.

**Independent Test**: Signed in → CSV download contains only this user's readings; signed out → 401.

- [x] T042 [US6] Add `getReadingsForExport()` to `lib/queries.ts`: flat rows across both reading tables for the session user's meters only (depends on T026)
- [x] T043 [US6] Implement `app/api/export/route.ts` (`GET`): `requireUser()`/session check (401 if none), stream `text/csv` with `Content-Disposition: attachment; filename="meter-readings.csv"`, columns per contracts/queries.md (depends on T042)
- [x] T044 [P] [US6] Add an "Export CSV" link (to `/api/export`) in the nav or stats page

**Checkpoint**: Export functional; all stories delivered

---

## Phase 9: Polish & Cross-Cutting Concerns

**Purpose**: Improvements across stories (no automated tests per request — manual validation only)

- [x] T045 [P] Responsive + accessibility pass across dashboard, readings, meters, stats, auth pages
- [x] T046 Security audit: confirm every function in `lib/queries.ts` and every action in `lib/actions/*` calls `requireUser()`; no client-supplied user id is trusted; DTO/`getCurrentUser` never returns `password_hash`
- [x] T047 [P] Update `README.md` with setup, env, run, and the no-seed onboarding flow
- [ ] T048 Run the quickstart.md manual verification checklist end-to-end (all US1–US6 steps)
- [ ] T049 Confirm dashboard and stats render in <1s on a realistic dataset (SC-005)

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: no dependencies
- **Foundational (Phase 2)**: depends on Setup — BLOCKS all user stories
- **User Stories (Phase 3–8)**: all depend on Foundational
  - US1 (P1) → then US2 (P1) build the MVP
  - US2 depends on US1 (needs an authenticated session) and introduces `createMeter` + `lib/queries.ts`
  - US3, US4, US5, US6 depend on US2's `lib/queries.ts`/actions; can proceed in parallel after US2
- **Polish (Phase 9)**: after desired stories complete

### Within Each User Story

- Actions/queries before the pages that consume them; shared components can be built in parallel ([P])
- No test-first step (tests skipped)

### Parallel Opportunities

- Setup: T003, T004, T005, T006 in parallel
- Foundational: T008, T010, T011, T012, T017 in parallel (schema T007 first; auth chain T013→T014/T015 sequential)
- US1: T020, T021, T022 in parallel after T019
- US2: T028 parallel with T025/T026 groundwork
- US3: T032, T033 in parallel before T034
- After US2, different developers can take US3 / US4 / US5 / US6 in parallel

---

## Parallel Example: User Story 1

```bash
# After T019 (auth actions), build the forms/pages together:
Task: "components/auth-forms.tsx — login + register forms (useActionState)"
Task: "app/(auth)/register/page.tsx"
Task: "app/(auth)/login/page.tsx"
```

---

## Implementation Strategy

### MVP First (US1 + US2)

1. Phase 1 Setup → Phase 2 Foundational (CRITICAL, blocks everything)
2. Phase 3 US1 (auth + isolation) → validate independently
3. Phase 4 US2 (add meter + log readings + consumption) → validate independently
4. **This is the MVP**: register → sign in → add meter → log readings → see consumption

### Incremental Delivery

- Add US3 (dashboard) → US4 (meter management) → US5 (stats) → US6 (export), validating each against quickstart.md before moving on.

---

## Notes

- Tests intentionally skipped per user request; rely on quickstart.md manual verification and the T046 security audit.
- `[P]` = different files, no dependency on an incomplete task.
- Security invariant throughout: session-derived user id only; every read scoped and every write ownership-checked (SC-002).
- Consumption is computed (`LAG`), never stored.
- Commit after each task or logical group; stop at any checkpoint to validate a story independently.
