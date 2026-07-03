# Meter Readings

Multi-user web app to track electricity meter readings (one green/net solar meter + simple meters), monthly consumption, a dashboard, and historical stats. Built with Next.js 16 (App Router), Drizzle ORM + Neon Postgres, Auth.js (email + password), Tailwind v4, and Recharts.

See the spec in `specs/001-meter-reading-management/`.

## Setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Create `.env.local` (see `.env.example`):

   ```bash
   DATABASE_URL="postgresql://…@…neon.tech/db?sslmode=require"   # Neon pooled connection
   AUTH_SECRET="…"                                               # openssl rand -base64 32
   ```

3. Create the database schema:

   ```bash
   npx drizzle-kit generate
   npx drizzle-kit migrate
   ```

4. Run:

   ```bash
   npm run dev        # http://localhost:3000
   ```

## How it works

- **Auth**: email + password (Auth.js Credentials, JWT sessions, argon2 hashing). No email verification, no password reset, open self-registration.
- **Data isolation**: every meter is owned by a user (`meters.user_id`); every read is scoped and every write ownership-checked in the server layer via `requireUser()` (`lib/auth/dal.ts`). `proxy.ts` does optimistic redirects only.
- **No seed data**: every account (including the owner's) starts empty and adds its own meters.
- **Consumption** is computed from the previous month's reading, never stored, so editing history stays consistent.
- **Onboarding**: register → empty dashboard → add a meter → log a reading (June 2026 baseline first) → see consumption from the next month.

## Verification

There are no automated tests (skipped by request). Verify manually with `specs/001-meter-reading-management/quickstart.md`.
