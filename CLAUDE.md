@AGENTS.md

## Active Technologies
- TypeScript 5.x, Next.js 16.2.10, React 19.2.4 (already installed) + Drizzle ORM + drizzle-kit, `@neondatabase/serverless`, Zod, shadcn/ui, Tailwind CSS v4 (installed), Recharts. Testing: Vitest. (001-meter-reading-management)
- Neon (serverless Postgres). Three tables: `meters`, `green_meter_readings`, `simple_meter_readings`. Unique constraint on `(meter_id, billing_month)` in both reading tables. (001-meter-reading-management)
- TypeScript 5.x, Next.js 16.2.10, React 19.2.4 (installed) + Drizzle ORM + drizzle-kit, `@neondatabase/serverless`, **Auth.js (`next-auth` v5) + `@auth/drizzle-adapter`**, `@node-rs/argon2` (password hashing), Zod (installed), shadcn/ui, Tailwind v4 (installed), Recharts. Testing: Vitest. (001-meter-reading-management)
- Neon (serverless Postgres). App tables: `users`, `meters`, `green_meter_readings`, `simple_meter_readings`; plus Auth.js adapter tables (`accounts`, `sessions`, `verification_tokens`). Unique `(meter_id, billing_month)` on both reading tables; `meters.user_id` FK + index. (001-meter-reading-management)

## Recent Changes
- 001-meter-reading-management: Added TypeScript 5.x, Next.js 16.2.10, React 19.2.4 (already installed) + Drizzle ORM + drizzle-kit, `@neondatabase/serverless`, Zod, shadcn/ui, Tailwind CSS v4 (installed), Recharts. Testing: Vitest.
