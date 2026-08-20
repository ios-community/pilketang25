# Architecture & Design: Pilketang25

This document describes the high-level architecture and the key design decisions behind Pilketang25 (PEMIKET 2025).

## Module Overview

The project is a **Bun workspaces monorepo** with a strict dependency direction. `@pilketang/db` owns the schema and database client and is consumed by the API; `@pilketang/ui` is a shared component library consumed by the two Next.js applications.

```text
+----------------------------------------------------------------------------+
|                        Workspace Root (package.json / turbo.json)          |
+----------------------------------------+-----------------------------------+
                                         |
             +---------------------------+-------------------------+
             v                           v                         v
+------------+-----------+  +------------+----------+  +-----------+-----------+
|      apps/api          |  |       apps/web        |  |    apps/scanner       |
|  Elysia modular API    |  |  Next.js 16 (voter)   |  |  Next.js 16 (kiosk)   |
|  port 3001             |  |  port 3000            |  |  port 3002            |
|  - Auth (Google OAuth) |  |  - Landing / login    |  |  - QR camera scanner  |
|  - QR tickets + SSE    |  |  - QR generate (SSE)  |  |  - Vote submit        |
|  - Kiosk (scanner)     |  |  - Results page       |  |  - Kiosk lock screen  |
|  - Candidates/Sessions |  |  - Feedback form      |  |  - Proxy (middleware) |
|  - Users / Feedback    |  |  - Proxy route        |  |                       |
+------------+-----------+  +-----------+-----------+  +-----------+-----------+
             |                          |                          |
             |            +-------------+-------------+            |
             |            v                           v            |
             |  +---------+---------------------------+------------+------+
             |  |        @pilketang/ui (shared React components)          |
             |  +---------------------------------------------------------+
             |
             v
+------------+----------------------------------------------------------------+
|                       @pilketang/db (Drizzle ORM, MySQL)                    |
|  src/schema/  users, candidates, voting_sessions, qr_codes,                 |
|               temporary_voting_sessions, attendance_records,                |
|               vote_records, token_blacklists, audit_logs, feedbacks         |
|  drizzle/     SQL migration files                                           |
|  src/seed.ts  session + candidate seeding                                   |
+-----------------------------------------------------------------------------+
```

## Backend (`apps/api`)

An **Elysia modular monolith**. Each business capability is a self-contained module (controller + service), mounted under `/api` in `apps/api/src/index.ts`, sharing middleware and error handling.

### Middleware

- **`errorMiddleware`** — converts domain errors (`NotFoundError`, `ValidationError`, `ConflictError`, `AuthenticationError`, `AuthorizationError`) into uniform `{ code, message, errors? }` JSON responses with correct HTTP status codes.
- **`authGuard`** — verifies the `Bearer` access token (HS256 JWT) and attaches `user` to the context.
- **`authorize([...roles])`** — role check layered on top of `authGuard` (e.g. `COMMITTEE` for candidate writes and publishing, `ADMIN` for user management).
- **`scannerGuard`** — authenticates the kiosk via the `X-Scanner-Secret` header against `SCANNER_SECRET`.
- **Rate limiting** — `elysia-rate-limit`, 100 requests/minute/IP globally (`429` with a JSON body).

### Modules

| Module | Responsibility |
| --- | --- |
| `auth` | Google OAuth exchange, JWT sign/refresh/revoke, `/me` profile |
| `qr` | Generate 30s tickets / 2min voting tokens, QR status, SSE event stream |
| `kiosk` | Validate QR, submit anonymous vote (scanner-secret protected) |
| `candidate` | Candidate CRUD (write restricted to `COMMITTEE`) |
| `voting-session` | Publish results, read results (public only after publish; committee always) |
| `user` | List/get users, update role (`ADMIN`), delete (`ADMIN`) |
| `feedback` | Persist public feedback form submissions |

### REST API

The complete route table is in [README.md](README.md#api-overview). The web and scanner consume the API typed end-to-end via **Eden Treaty** (`@elysiajs/eden`) against the exported `App` type.

## Frontend (`apps/web`)

Next.js 16 App Router application for voters.

- **Login** — builds the Google OAuth consent URL client-side using `NEXT_PUBLIC_GOOGLE_CLIENT_ID` and redirects to `/auth/google/callback`.
- **Proxy route** (`app/api/[...path]/route.ts`) — forwards `/api/*` calls from the browser (axios) to the Elysia API, keeping cookies same-origin.
- **QR page** (`/qr_generate`) — requests a ticket via `POST /api/qr/generate`, renders the QR (`qrcode.react`), and subscribes to the SSE stream `GET /api/qr/stream/:token` for real-time scan status.
- **Results** (`/results`) — countdown gate (`NEXT_PUBLIC_RESULTS_UNLOCK`), reveal animation, then fetches `GET /api/sessions/:id/results`.
- **Dashboard** (`/dashboard`) — voter status and committee-only publish controls.
- **`AuthProvider`** — client context (mounted in the root layout) exposing `user`, `isAuthenticated`, `logout`, `refetchUser`.

## Frontend (`apps/scanner`)

Next.js 16 App Router application for the voting booth.

- **Proxy (middleware)** — Next 16 uses `proxy.ts` (the successor of `middleware.ts`); the scanner proxies `/api/*` to the API and injects the `X-Scanner-Secret` header so browser code never stores the secret.
- **Voting page** — `@yudiel/react-qr-scanner` reads the voter's QR, calls `POST /api/kiosk/validate-qr`, then submits the anonymous vote via `POST /api/kiosk/submit-vote`.
- **Kiosk lock** — `/kiosk-locked` state when the session is closed.

## Database Schema

Drizzle ORM over MySQL (see `packages/db/src/schema/index.ts`). Notable columns:

- `users` — Google OAuth identity (`googleId`), `nim`, `role`, `hasVoted`, `isScanned`
- `candidates` — `nim`, `photoUrl`, `vision`, `mission`
- `voting_sessions` — `isActive`, `isPublished`, `startTime`, `endTime`
- `qr_codes` — `token`, `votingToken`, `expiresAt`, FKs to user + session
- `temporary_voting_sessions` — active per-user voting window
- `attendance_records` — per-session attendance + `hasVoted` flag (upserted via `onDuplicateKeyUpdate`)
- `vote_records` — one anonymous vote per session (candidate FK + session FK)
- `token_blacklists` — revoked JWT `jti`s
- `audit_logs` — publish actions etc.
- `feedbacks` — name, email, message, `createdAt`

## Key Design Decisions

### Voting token model

A user receives a short-lived **QR ticket** (30 seconds) that the scanner validates. Validation returns a **voting token** (2 minutes) that is exchanged once for an anonymous vote. A QR ticket is deleted once consumed, preventing replay; `attendance_records.hasVoted` guards against double voting, and the scanner only ever sees the ephemeral tokens.

### Real-time scan feedback

The scanner and the voter page are different applications on different ports. Scan status is pushed to the voter over **SSE** (`/api/qr/stream/:token`) with a 15-second heartbeat. The QR module keeps an in-process `qrEventEmitter` keyed by token; the kiosk publishes the event when a scan is validated.

### Auth: Google OAuth + JWT

- The API exchanges the Google authorization code via `google-auth-library`.
- Access token (30 min) is returned to the client; refresh token (7 days) is set as an HTTP-only cookie.
- `/refresh` rotates the access token; `/logout` blacklists both token `jti`s in `token_blacklists` and clears the cookie. Blacklisted ids are rejected on every verify.

### MySQL vs. PostgreSQL query capabilities

Drizzle's relational query builder and some helpers differ per dialect. This codebase targets **MySQL**, so it deliberately avoids `returning()`, `$returningId()` for full-row reads, and `$onConflictDoUpdate` — it uses `select`-after-insert, `onDuplicateKeyUpdate`, and explicit `select().groupBy()`/`count()` aggregation instead. See [TESTING.md](TESTING.md) for the related validation notes.

### Tooling

- **Biome 2** replaces ESLint/Prettier entirely: formatting, linting, and import organization are all handled by `biome.json` (single quotes, 2-space indent, 100-col width, `recommended` ruleset).
- **Type checking** is a hard gate per package (`tsc --noEmit`), and both Next.js apps must produce a successful production build.
- API tests run under `bun test` and are intentionally excluded from the API `tsconfig` type-check program (they exercise mocks, not the server program); see [TESTING.md](TESTING.md).
