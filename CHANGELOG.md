# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [2.0.0] - 2026-08-20

### Added
- Monorepo restructure into a Bun workspaces + Turbo workspace with a strict dependency direction: `@pilketang/db` -> `apps/api`, and `@pilketang/ui` consumed by `apps/web` and `apps/scanner`.
- `apps/api` — Elysia modular monolith under `/api`:
  - **Auth module** \
Google OAuth callback, access (`30m`) + refresh (`7d`) JWT pair, refresh endpoint, logout with JWT blacklist revocation, `/me` profile with voting status.
  - **QR module** \
30-second QR tickets, 2-minute voting tokens, QR status endpoint, and a Server-Sent Events stream (`/qr/stream/:token`) with a 15-second heartbeat for real-time scan feedback.
  - **Kiosk module** \
scanner-secret protected `validate-qr` and anonymous `submit-vote`.
  - **Candidate module** \
full CRUD with COMMITTEE-only writes.
  - **Voting-session module** \
publish results and read results (public after publish; committee always).
  - **User module** \
list/get, role update and delete (ADMIN-only).
  - **Feedback module** \
persisted public feedback submissions.
  - **Shared middleware** \
`errorMiddleware`, `authGuard`, `authorize`, `scannerGuard`, and global rate limiting (100 req/min/IP).
- `apps/web` — **Next.js 16 voter frontend** \
Google OAuth login, `/auth/google/callback` with Suspense boundary, QR ticket generation with live SSE scan status, results countdown/reveal, committee dashboard with publish controls, and a client proxy route for `/api/*`.
- `apps/scanner` — **Next.js 16 kiosk application** \
QR camera scanning (`@yudiel/react-qr-scanner`), vote submission, kiosk-locked state, and a Next 16 `proxy.ts` that attaches the scanner secret server-side.
- `packages/db` — **Drizzle ORM schema** (10 tables: users, candidates, voting_sessions, qr_codes, temporary_voting_sessions, attendance_records, vote_records, token_blacklists, audit_logs, feedbacks), SQL migrations, and an idempotent seed script for the voting session and candidates.
- `packages/ui` — **shared React components** (avatar, accordion, candidate card, voting token card, generator card, retro button) with React 19 / Next 16 peer support.
- Upgraded to **Next.js 16.3.1**, **React 19**, **Tailwind CSS 4**, **framer-motion 12**, and **Drizzle ORM 0.44** (MySQL dialect).
- **Biome 2** replaces ESLint and Prettier across the monorepo; `tsc --noEmit` and production builds are hard validation gates.
- **116 API unit tests** (service-level, mocked Drizzle) covering auth, QR, kiosk, candidates, sessions, users, and feedback.

### Changed
- Migrated from the legacy `front_end/` apps to the unified monorepo workspace.
- Replaced `middleware.ts` with `proxy.ts` per Next.js 16 conventions.
- Standardized API responses to `{ code, message, result }` (success) and `{ code, message, errors }` (error) envelopes, with typed responses consumed via Eden Treaty.
- Session aggregation rewritten to MySQL-compatible `select()/count()/groupBy()` queries; upserts use `onDuplicateKeyUpdate`.

### Fixed
- MySQL dialect pitfalls: removed non-existent `.returning()`/`$returningId()`-as-full-row and `$onConflictDoUpdate` usages that would fail at runtime.
- QR expiry timestamps converted from seconds to epoch milliseconds (`getTime()`), aligning server and client arithmetic.
- `next lint` scripts replaced (removed in Next 16) with `biome check`.
- Google OAuth callback and results pages no longer fail during static prerendering (Suspense boundary, client-provider scoping).

### Security
- JWT secrets, Google OAuth credentials, and the scanner secret are supplied exclusively via environment variables; see [SECURITY.md](SECURITY.md).

### Known Limitations
- Google OAuth requires a registered OAuth client (redirect URI `http://localhost:3000/auth/google/callback` in dev).
- SSE events are in-process; horizontal scaling of the API would require a shared event bus.
- No browser end-to-end test harness yet; coverage is service-level.
