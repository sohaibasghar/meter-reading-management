# Quickstart: Electricity Meter Reading Management (v2.0 — multi-user + auth)

**Date**: 2026-07-03
How to set up, run, and manually verify the feature.

## Prerequisites

- Node (as required by Next 16), a Neon project + connection string.
- `.env.local` with:
  - `DATABASE_URL=postgres://...` (Neon pooled connection)
  - `AUTH_SECRET=...` (generate: `openssl rand -base64 32`)

## Setup

```bash
# 1. Install new dependencies (Next/React/Tailwind/Zod already present)
npm install drizzle-orm @neondatabase/serverless next-auth @auth/drizzle-adapter @node-rs/argon2 recharts
npm install -D drizzle-kit vitest

# 2. Add shadcn/ui primitives
npx shadcn@latest init
npx shadcn@latest add button card input form select table badge dialog label

# 3. Generate & apply schema (users + Auth.js adapter + meters + reading tables)
npx drizzle-kit generate
npx drizzle-kit migrate

# 4. Run  (NO seed step — every account starts empty by design)
npm run dev            # http://localhost:3000
npm test               # Vitest: consumption + validation + scoping
```

> Reminder (AGENTS.md): Next.js 16 — read the relevant guide under `node_modules/next/dist/docs/` before coding. Gotchas: `params`/`searchParams`/`cookies()` are Promises (await them); `fetch`/DB queries uncached by default; mutations via Server Actions + `revalidatePath`; **middleware is now `proxy.ts`**; do authoritative auth checks in the DAL (`requireUser()`), not in layouts or proxy.

## Manual verification (maps to spec success criteria)

### US1 — Register, sign in, isolation (P1)
1. Visit `/` while signed out → redirected to `/login`. *(FR-004)*
2. Register account **A** with a valid email + policy-compliant password → land on an **empty dashboard** ("Add your first meter") in under a minute. *(FR-001, FR-031, SC-001)*
3. Try registering the same email again → generic refusal, no enumeration. *(FR-005)*
4. Try a weak password (e.g. "abc") → rejected with policy guidance. *(FR-001)*
5. As **A**, add a meter + a reading. Sign out → `/login`. *(FR-003)*
6. Register account **B** → empty dashboard; **A's** meter is absent. Attempt to open/edit A's meter by id → not-found. *(FR-006–FR-009, SC-002)*

### US2 — Log readings & consumption (P1)
7. As a signed-in user with a green + a simple meter, enter **June 2026** baseline for each → saved as baseline, no consumption. *(FR-026, SC-004)*
8. Enter **July 2026** green values (all ≥ June) → import, export, net = July − June; net may be negative. *(FR-024)*
9. Simple meter July form shows previous month read-only. *(FR-017)*
10. Second July reading for same meter → offers edit, not duplicate. *(FR-018)*
11. Value below prior → blocked; enable **override** → accepted. *(FR-019)*
12. **May 2026** → rejected. *(FR-022)*

### US3 — Dashboard (P2)
13. `/` shows one card per owned meter for the current month; green shows Import/Export/Net, simple shows units. *(FR-027)*
14. **Total Import** = user's simple consumptions + green import. *(FR-028)*
15. Green **Import vs Export** chart renders. *(FR-029)*
16. Month labeled **In Progress** / **Complete** per reading date vs month end. *(FR-021, FR-030)*

### US4 — Meters (P2)
17. `/meters` lists only the user's meters with type, status, last reading date. *(FR-011)*
18. Add a simple meter → appears, selectable for readings. *(FR-010)*
19. Edit its name; deactivate → excluded from new readings, history still viewable. *(FR-012, FR-013)*

### US5 — Stats (P3)
20. `/stats`, select green meter → month-by-month table + trend chart with per-category + net breakdown. *(FR-032, FR-033, FR-035)*
21. Apply meter/date-range filter → view updates. *(FR-034)*
22. Compare the user's meters for a range side by side. *(FR-036)*

### US6 — Export (P3)
23. Signed in, trigger export → `GET /api/export` downloads CSV with only this user's readings. *(FR-037, SC-007)*
24. Signed out, `GET /api/export` → 401. *(FR-004)*

## Done when

- All checks pass, `npm test` is green, dashboard/stats render in <1s on a realistic dataset (SC-005), and no path exposes another user's data (SC-002).
