# Contract: Authentication & Data Access Layer

**Date**: 2026-07-03
Auth.js (Credentials + Drizzle adapter, argon2) provides sign-in/out; a small DAL enforces the authoritative session/ownership boundary. Shared result shape:

```ts
type ActionResult<T = void> =
  | { ok: true; data?: T }
  | { ok: false; error: string; fieldErrors?: Record<string, string[]> }
```

## Data Access Layer — `lib/auth/dal.ts`

### `requireUser(): Promise<{ userId: string }>`
- Resolves the current session (via Auth.js) and returns the signed-in user's id.
- If there is no valid session, **redirects to `/login`** (never returns for unauthenticated callers).
- Wrapped in React `cache()` so repeated calls in one render pass hit the session once.
- **Every** query in `lib/queries.ts` and **every** action in `lib/actions/*` calls this first (FR-004, FR-007, SC-002).

### `getCurrentUser(): Promise<User | null>`
- Returns the session user's safe fields (`id`, `email`, `name`) or `null`. Used for nav/display. Never returns `password_hash`.

## Route protection — `proxy.ts` (Next 16 middleware rename)

- Optimistic, cookie-only: unauthenticated request to a protected path → redirect `/login`; authenticated request to `/login` or `/register` → redirect `/`.
- `matcher` excludes `api`, `_next/static`, `_next/image`, static assets.
- **Not** the security boundary — authoritative checks live in the DAL/actions (per Next 16 auth guide).

## Auth actions — `lib/actions/auth.ts` (`'use server'`)

### `register(_prev, formData): ActionResult`
- Input (Zod `registerSchema`): `email` (valid, lowercased), `password` (≥8, ≥1 letter, ≥1 number), `name?`.
- Effect: reject if email exists (generic message, no enumeration — FR-005); else argon2-hash the password, insert into `users`, sign the user in, `redirect('/')`.
- Errors: `fieldErrors` for invalid input; generic `error` for duplicate/failure.

### `login(_prev, formData): ActionResult`
- Input (Zod `loginSchema`): `email`, `password`.
- Effect: Auth.js `signIn('credentials', ...)`; `authorize` looks up the user and argon2-verifies the password. Success → `redirect('/')`; failure → generic "Invalid email or password" (FR-005).

### `logout(): void`
- Auth.js `signOut()`, `redirect('/login')` (FR-003).

## Auth.js config — `lib/auth/config.ts`
- Credentials provider with an `authorize` that validates via `loginSchema`, loads the user by email, and argon2-verifies `password_hash`. Returns the minimal user (`id`, `email`, `name`) — never the hash.
- Drizzle adapter over the `users` + adapter tables. JWT session strategy carrying `userId`. Cookies HTTP-only + secure + `sameSite=lax`.

## Security invariants

| Invariant | Enforced by |
|-----------|-------------|
| No page/action/handler serves data without a session | `requireUser()` in every query/action; `verifySession` in the export handler |
| User id is server-derived, never from client input | `requireUser()` return value used for all scoping |
| Passwords never leave the server / never logged | argon2 in `authorize`/`register`; DTO excludes `password_hash` |
| Cross-user access impossible | reads filter `meters.user_id`; writes assert ownership (see server-actions.md, queries.md) |
