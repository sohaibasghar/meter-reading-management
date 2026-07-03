# Phase 0 Research: Electricity Meter Reading Management (v2.0 — multi-user + auth)

**Date**: 2026-07-03
**Input**: plan.md Technical Context

The PRD v2.0 fixes most of the stack. Research below (a) confirms Next.js 16 conventions against the installed docs — including the breaking `middleware`→`proxy` rename and the auth guide — and (b) resolves the auth-architecture and data-isolation decisions the multi-user shift introduces.

## R1. Next.js 16 App Router conventions (breaking vs. older training data)

**Decision**: Server Components for reads; Server Actions (`'use server'`) for writes; revalidate with `revalidatePath`/`refresh` from `next/cache`; `params`/`searchParams`/`cookies()`/`headers()` are async and must be awaited; `fetch`/DB queries are uncached (dynamic) by default.

**Rationale**: `AGENTS.md` warns this Next.js (16.2.10) differs from training data. Verified against `node_modules/next/dist/docs/01-app/` (`06-fetching-data.md`, `07-mutating-data.md`). Server Components query the DB directly via Drizzle; Server Actions handle mutations with `useActionState` for pending/errors.

**Alternatives considered**: Route Handlers for all CRUD — rejected as needless indirection; kept only for the Auth.js handler and the CSV file download.

## R2. Middleware is now `proxy.ts`

**Decision**: Put optimistic route protection in a root **`proxy.ts`** (default export `proxy`, `matcher` config), NOT `middleware.ts`.

**Rationale**: In Next 16 the middleware file convention was renamed to **proxy** — `node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/` contains `proxy.md` and no `middleware.md`. The auth guide's protection example is written as `proxy.ts`. Proxy now runs on the Node.js runtime. Per the guide, proxy does **cookie-only optimistic** redirects (unauthenticated → `/login`, authenticated on a public route → `/`) and must **not** be the sole security check.

**Alternatives considered**: Skipping proxy and relying only on per-page checks — workable, but proxy centralizes the redirect UX for unauthenticated visitors. Using the old `middleware.ts` name — invalid in Next 16.

## R3. Auth architecture: Auth.js Credentials + a Data Access Layer

**Decision**: Use **Auth.js (`next-auth` v5)** with the **Credentials provider** and the **`@auth/drizzle-adapter`** over Neon (per PRD §8). Hash/verify passwords with **argon2** (`@node-rs/argon2`) inside the Credentials `authorize` callback. Layer a small **Data Access Layer** (`lib/auth/dal.ts`) exposing a cached `requireUser()` that resolves the session and returns the user id (or redirects). Every query and action calls it.

**Rationale**: The PRD names Auth.js; the Credentials provider fits email+password with no social/verification/reset. The Next 16 auth guide's key security lesson — *do authoritative checks close to the data source, via a DAL wrapped in React `cache`, not in layouts or proxy* — is applied on top of Auth.js so isolation (FR-007–FR-009, SC-002) is enforced uniformly. `cache()` memoizes the session lookup per render pass.

**Alternatives considered**:
- **Hand-rolled Jose JWT sessions** (as the guide also documents) — fewer dependencies, but re-implements what Auth.js provides and diverges from the PRD; rejected.
- **Auth.js database sessions vs JWT sessions** — either works; JWT session strategy avoids a DB round-trip per request and is simpler for this scale. Chosen default: JWT session strategy carrying the user id; the DAL still re-reads it per request. (Adapter tables remain for account/user storage.)
- **Lucia** — the PRD's alternative; viable but Auth.js is the named primary.

## R4. Data isolation / ownership enforcement

**Decision**: `meters.user_id` (FK → `users.id`) is the sole ownership anchor; readings inherit ownership via their meter. Every read in `lib/queries.ts` filters `WHERE meters.user_id = :sessionUser`; every write in `lib/actions/*` loads the target meter and asserts `meter.user_id === sessionUser` before mutating, returning not-found otherwise. The session user id always comes from `requireUser()`, never from form/client input.

**Rationale**: Directly implements FR-006–FR-009 and SC-002. Centralizing the check in the DAL + query/action layer (rather than sprinkling it) makes "no cross-user path" auditable. An index on `meters.user_id` keeps per-user reads fast.

**Alternatives considered**: Postgres Row-Level Security — strong, but heavier to wire with a serverless driver and app-managed sessions; the app-layer scoping is sufficient and testable at this scale. Trusting a client-provided user id — rejected (insecure).

## R5. Password policy & registration behavior

**Decision**: Zod policy — email valid + normalized to lowercase; password ≥ 8 chars with at least one letter and one number (mirrors the Next 16 auth guide example, minus the special-char requirement to keep it friendly). Registration rejects a duplicate email with a generic "could not create account" style message to limit enumeration (FR-005). No email verification, no password reset (per decisions). Open self-registration.

**Rationale**: Matches spec assumptions and FR-001/FR-002/FR-005/FR-007. Argon2id hashing; plaintext never stored or logged (FR-002).

**Alternatives considered**: Stricter policy (special chars, breached-password check) — deferred; not required and adds friction for a small app.

## R6. Storing vs. computing consumption

**Decision**: Do not store consumption. Compute at read time via `LAG(value) OVER (PARTITION BY meter_id ORDER BY billing_month)`, scoped to the session user's meters.

**Rationale**: FR-023 and edit/delete recalculation. `LAG` handles gap months (previous *recorded* row) and yields NULL for baseline (FR-026). Trivial cost at this volume. The pure `consumption.ts` turns a (curr, prev) pair into import/export/net and is unit-tested.

**Alternatives considered**: Stored consumption — drifts on edits; rejected.

## R7. Validation strategy

**Decision**: Zod schemas validate all action input (auth + readings); DB `UNIQUE (meter_id, billing_month)` backstops no-duplicate-month; `billing_month >= 2026-06-01` via Zod refinement; non-decreasing cumulative values checked in the action against the prior row with an override flag.

**Rationale**: FR-018/FR-019/FR-022. Server Actions are POST-reachable (per docs security warning) so validation and the ownership check are server-side.

## R8. Testing scope

**Decision**: Vitest unit tests for `lib/consumption.ts` (import/export/net, baseline→none, negative net, rollover override), Zod schemas (password policy, billing-month floor, green/simple shapes), and the ownership-scoping helper logic. No E2E in this version.

**Rationale**: Consumption math and isolation are the two places a bug is most damaging (SC-002, SC-004); both are pure/near-pure and cheap to test. E2E is disproportionate for this version.

## R9. Peak/off-peak seasonal windows & billing month

**Decision**: Do not model time-of-use windows (out of scope). Store `billing_month` as a Postgres `date` pinned to `YYYY-MM-01`; "Complete"/"In Progress" is a computed label (compare current month + whether `reading_date` is at/after month end).

**Rationale**: Consumption per category is `curr − prev` regardless of clock hours; windows only matter for tariff/cost (out of scope). A real `date` enables `ORDER BY`/`LAG` and per-month uniqueness. FR-021.

## R10. No seed data

**Decision**: Ship **no** seed script and no pre-created rows. Every account (including the owner's) starts empty; the dashboard shows an empty state prompting the first meter (FR-014, FR-031).

**Rationale**: Explicit v2.0 decision. Removes the earlier `scripts/seed.ts`. Onboarding is: register → empty dashboard → add meter → add reading.

## Summary of resolved unknowns

| # | Topic | Resolution |
|---|-------|-----------|
| R1 | Next 16 conventions | Server Components (read) + Server Actions (write); async params; uncached by default |
| R2 | Middleware rename | Use `proxy.ts` (Node runtime), optimistic cookie-only redirects |
| R3 | Auth architecture | Auth.js Credentials + Drizzle adapter + argon2; DAL `requireUser()` (JWT sessions) |
| R4 | Isolation | `meters.user_id` anchor; DAL-scoped reads + ownership-checked writes; no client user id |
| R5 | Password policy / registration | ≥8 chars w/ letter+number; generic errors; no verify/reset; open signup |
| R6 | Consumption storage | Computed via `LAG`, never stored |
| R7 | Validation | Zod in actions + DB constraints |
| R8 | Testing | Vitest on consumption + validation + scoping; no E2E |
| R9 | Windows / billing month | No TOU windows; `date` at `YYYY-MM-01`; status computed |
| R10 | Seed | None — every account starts empty |

No unresolved `NEEDS CLARIFICATION` remain. Proceed to Phase 1.
