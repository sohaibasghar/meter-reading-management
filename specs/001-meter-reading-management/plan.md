# Implementation Plan: Electricity Meter Reading Management

**Branch**: `001-meter-reading-management` | **Date**: 2026-07-03 (PRD v2.0 — multi-user + auth) | **Spec**: [spec.md](./spec.md)
**Input**: Feature specification from `/specs/001-meter-reading-management/spec.md`

## Summary

A multi-user, responsive web app where anyone can register (email + password), sign in, and track **their own** electricity meters — one green (net/solar) meter and any number of simple meters — recording monthly readings, deriving consumption at read time (current − previous month), and viewing a per-user dashboard plus historical stats/trends. Every account starts empty (no seed). Technical approach: Next.js 16 App Router with Server Components for reads and Server Actions for writes; Auth.js (NextAuth) Credentials provider + Drizzle adapter over Neon Postgres for auth; a cached Data Access Layer (`requireUser()`) that every query/action calls so all data is scoped to the session user; `proxy.ts` (Next 16's renamed middleware) for optimistic route protection; Zod validation; shadcn/ui + Tailwind v4; Recharts. Consumption is never stored — computed via SQL `LAG` over `billing_month`.

## Technical Context

**Language/Version**: TypeScript 5.x, Next.js 16.2.10, React 19.2.4 (installed)
**Primary Dependencies**: Drizzle ORM + drizzle-kit, `@neondatabase/serverless`, **Auth.js (`next-auth` v5) + `@auth/drizzle-adapter`**, `@node-rs/argon2` (password hashing), Zod (installed), shadcn/ui, Tailwind v4 (installed), Recharts. Testing: Vitest.
**Storage**: Neon (serverless Postgres). App tables: `users`, `meters`, `green_meter_readings`, `simple_meter_readings`; plus Auth.js adapter tables (`accounts`, `sessions`, `verification_tokens`). Unique `(meter_id, billing_month)` on both reading tables; `meters.user_id` FK + index.
**Testing**: Vitest for the consumption-calculation logic, Zod schemas (incl. password policy), and the ownership-scoping helper. No E2E in this version.
**Target Platform**: Responsive web (desktop + mobile browser); Vercel + Neon.
**Project Type**: Web application (Next.js full-stack, single project — App Router pages + server actions + auth + db layer).
**Performance Goals**: Dashboard/stats render <1s for expected volume (a few meters, ~12–36 rows/meter/year per user). SC-005.
**Constraints**: Email+password only (no social, no magic link); no email verification; no password reset; open self-registration; flat per-user ownership (no sharing/roles); no seed; manual entry only; kWh only, no billing math; earliest billing month June 2026. All data access scoped server-side to the session user (SC-002).
**Scale/Scope**: Small user base, each with ~3–5 meters and tens of rows/year. Routes: sign-in, register, dashboard, meters, readings, stats + CSV export handler. Auth layer + DAL + one db schema module.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

The project constitution (`.specify/memory/constitution.md`) is an unratified template with placeholder principles — no concrete gates are defined, so there are **no constitutional constraints to violate**.

Applied engineering defaults:

- **Simplicity / YAGNI**: Single Next.js project; a lean auth surface (Credentials only — no social/verification/reset); no repository layer over Drizzle. PASS.
- **Security by default**: Ownership enforced in a single DAL (`requireUser()`) that every query and action calls; `proxy.ts` is only an optimistic pre-filter, authoritative checks sit next to the data (per Next 16 auth guide). Passwords hashed (argon2), never logged. PASS.
- **Table-per-type**: Two fixed-shape reading tables (per PRD §8.2). PASS.
- **Testable core**: Consumption math + validation + ownership scoping isolated and unit-tested. PASS.

**Result**: PASS (no violations; Complexity Tracking not required).

## Project Structure

### Documentation (this feature)

```text
specs/001-meter-reading-management/
├── plan.md              # This file
├── research.md          # Phase 0 output
├── data-model.md        # Phase 1 output
├── quickstart.md        # Phase 1 output
├── contracts/           # Phase 1 output
│   ├── auth.md          # register / sign-in / sign-out + session/DAL contract
│   ├── server-actions.md# meter + reading write actions (ownership-scoped)
│   └── queries.md       # read side (user-scoped) + CSV export
├── checklists/
│   └── requirements.md  # From /speckit.specify
└── tasks.md             # Phase 2 output (/speckit.tasks — NOT created here)
```

### Source Code (repository root)

Existing: `app/layout.tsx`, `app/page.tsx`, `app/globals.css`. New/modified paths:

```text
proxy.ts                       # Next 16 middleware rename — optimistic auth redirects (matcher-based)
app/
├── layout.tsx                 # (exists) app shell + nav + sign-out
├── page.tsx                   # Dashboard (US3), empty-state when no meters — requires session
├── globals.css                # (exists) Tailwind v4 + shadcn tokens
├── (auth)/
│   ├── login/page.tsx         # Sign-in form (US1)
│   └── register/page.tsx      # Registration form (US1)
├── meters/page.tsx            # Meter list + add/edit/deactivate (US4)
├── readings/page.tsx          # Reading entry per owned meter (US2)
├── stats/page.tsx             # Historical stats/trends, filters (US5)
└── api/
    ├── auth/[...nextauth]/route.ts   # Auth.js route handler
    └── export/route.ts               # CSV export (session-scoped) (US6)

lib/
├── db/
│   ├── index.ts               # Neon + Drizzle client
│   └── schema.ts              # users, meters, green/simple readings, Auth.js adapter tables
├── auth/
│   ├── config.ts              # Auth.js config (Credentials provider + Drizzle adapter, argon2 verify)
│   └── dal.ts                 # requireUser() / getCurrentUser() — cached session check (authoritative)
├── validation/
│   ├── auth.ts                # Zod: register (email + password policy), login
│   └── readings.ts            # Zod: green/simple reading, meter
├── consumption.ts             # Pure consumption math (import/export/net, simple)
├── queries.ts                 # Read side: user-scoped dashboard + stats (LAG window)
└── actions/
    ├── auth.ts                # 'use server' — register, signIn, signOut wrappers
    ├── meters.ts              # 'use server' — create/update/deactivate (ownership-checked)
    └── readings.ts            # 'use server' — create/update/delete (ownership-checked)

components/
├── ui/                        # shadcn/ui primitives (generated)
├── auth-forms.tsx             # login/register client forms (useActionState)
├── meter-card.tsx             # Dashboard per-meter summary
├── reading-form.tsx           # Type-aware form (4 fields green / 1 field simple)
├── consumption-chart.tsx      # Recharts trend/comparison
├── empty-state.tsx            # "Add your first meter"
└── month-status-badge.tsx     # Complete / In Progress

lib/__tests__/
├── consumption.test.ts        # Vitest — consumption math
└── validation.test.ts         # Vitest — password policy + reading schemas

drizzle/                       # drizzle-kit migrations
drizzle.config.ts
```

**Structure Decision**: Single Next.js full-stack project. Authentication uses Auth.js (Credentials + Drizzle adapter), but the authoritative authorization boundary is a small Data Access Layer (`lib/auth/dal.ts`): every read in `lib/queries.ts` and every write in `lib/actions/*` calls `requireUser()` and filters/verifies by that user id — never trusting client-supplied ids (spec FR-006–FR-009, Next 16 auth guide's "checks close to the data source"). `proxy.ts` (the Next 16 rename of `middleware.ts`) does optimistic cookie-only redirects for unauthenticated visitors but is explicitly *not* the security boundary. Reads run in Server Components; writes are Server Actions that validate with Zod then `revalidatePath`. Consumption stays computed (`LAG`). Per `AGENTS.md`, Next 16 conventions were verified against `node_modules/next/dist/docs/` (async `params`, `use server`, `next/cache`, `fetch` uncached, **`middleware`→`proxy`**, DAL/session guide) — see research.md.

## Complexity Tracking

No constitutional violations. Section intentionally empty.
