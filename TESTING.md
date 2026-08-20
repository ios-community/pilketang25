# Testing & Validation Guide

This document explains how to validate the Pilketang25 monorepo: type checking, unit tests, linting/formatting, and production builds.

## Prerequisites

- Bun `>= 1.3`
- Node.js `>= 20`
- The `.env` file populated (tests run against mocked services and do not require a database, but a valid `.env` avoids startup warnings)

## Required Validation Sequence (All Must Pass)

Run these steps in order before every commit and pull request:

```powershell
# 1. Type checking (each package)
bunx tsc --noEmit            # in apps/api
bunx tsc --noEmit            # in apps/web
bunx tsc --noEmit            # in apps/scanner

# 2. Lint + format + import organization
bunx biome check apps packages

# 3. Unit & integration tests
bun test                     # in apps/api

# 4. Production builds
bun --filter web build       # next build
bun --filter scanner build   # next build
```

From the workspace root you can also run `bun run lint`, `bun run test`, and `bun run build`, which orchestrate the per-package scripts through Turbo.

### 1. Type Checking

`tsc --noEmit` validates the entire type program of the package, including the server/client source that `bun` and Turbopack execute at runtime. The API's own `tsconfig` excludes `src/**/*.test.ts` — tests are type-run by `bun test`, not by `tsc`, so mock files intentionally do not have to satisfy the server's strict program.

### 2. Lint, Format, Import Organization (Biome)

```bash
bunx biome check apps packages
```

Biome 2 is the single lint/format tool (see `biome.json`):

- `recommended` ruleset plus `useConst` and `noParameterAssign`
- single quotes, 2-space indentation, 100-column width, semicolons
- automatic import organization (`assist.actions.source.organizeImports`)

### 3. Unit & Integration Tests

```bash
bun test   # in apps/api
```

The API test suite is service-level with mocked Drizzle clients, covering auth (Google callback, refresh, logout, me), QR ticket generation and status, kiosk validation/voting, candidate CRUD, session publishing/results, user management, and feedback.

- Current baseline: **116 tests / 202 assertions / 10 files**, all passing.
- Coverage: `bun test --coverage` (or `bun --filter api test:coverage`) generates a coverage report.

**Gotchas:**

- MySQL dialect differences matter when editing services: there is no `.returning()`, no `$onConflictDoUpdate`, and `$returningId()` returns only the primary key. Prefer `select`-after-insert, `onDuplicateKeyUpdate`, and `select().groupBy()`/`count()` aggregation. The tests mock these exact query chains.
- When the service query shape changes (e.g. a `groupBy` migration), update the mock chain in the corresponding `*.test.ts` file — the mocks mirror the Drizzle call tree.
- The QR and session services build timestamps with `Date` arithmetic; tests assert with `expect.any(...)` / `Date` instances, never hard-coded epoch values.

### 4. Production Builds

```bash
bun --filter web build       # next build (Turbopack)
bun --filter scanner build   # next build (Turbopack)
```

The Next.js builds catch issues that type-checking alone does not, for example:

- **`useSearchParams()` without a Suspense boundary** (Next 16) — the Google callback page wraps its component in `<Suspense>`.
- **Client components using `framer-motion`/context** — pages that use motion or `useAuth()` must be `'use client'` or be children of a client provider (the root layout mounts `AuthProvider`).
- **API route proxying** — Next 16 renames `middleware.ts` to `proxy.ts`; the scanner depends on it to attach the scanner secret.

## Verification of Environment Variables

The API reads configuration at startup. Missing secrets degrade security silently in dev, so a minimal smoke test is recommended after changing env:

```powershell
bun --filter api dev
# then
Invoke-RestMethod http://localhost:3001/api/health   # -> { status: "ok", ... }
```

## Benchmarking / Performance Notes

There is no dedicated benchmark harness in this project. Performance-sensitive areas (SSE heartbeat cadence, QR expiry handling, kiosk vote submission) are covered by the unit tests; tune them via the env-derived constants (`qr.service.ts` 30s/2min windows).

## Coverage Guidance

Keep the following focused:

- **Auth flows** (callback, refresh, logout revocation) — security critical
- **Kiosk validation** (token expiry, replay, double-vote) — correctness critical
- **Session publishing** (aggregation + audit trail) — data integrity

If coverage of a changed module drops, add service-level tests with the existing `createMockDb` pattern rather than weakening assertions.
