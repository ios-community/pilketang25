# Contributing to Pilketang25

We welcome contributions! To keep the monorepo healthy and reviewable, please follow these guidelines.

## How to Contribute

1. Fork the repository.
2. Create a branch for your change following the naming policy:
   - `feat/<module-scope>` — new functionality (e.g. `feat/qr-refresh`)
   - `fix/<issue-id>` — bug fixes
   - `perf/<target>` — performance work
   - `chore/<maintenance>` — maintenance, tooling, docs
3. Make your changes. Keep related documentation in sync: update `README.md` (scripts, env, routes), `ARCHITECTURE.md` (modules, schema, flows) and `CHANGELOG.md` (under "Unreleased") when behaviour or structure changes.
4. Ensure the full validation sequence passes (below).
5. Submit a Pull Request with a clear description of what changed and why.

## Required Validation Sequence

Run every step before submitting a PR:

```powershell
bunx tsc --noEmit               # in apps/api, apps/web, apps/scanner
bunx biome check apps packages
bun test                        # in apps/api
bun --filter web build
bun --filter scanner build
```

See [TESTING.md](TESTING.md) for detailed explanations and gotchas.

### PR Acceptance Criteria

- The full validation sequence passes.
- New or changed services include unit tests using the existing `createMockDb` pattern; the suite must stay green (currently 116 tests).
- API query changes must respect the MySQL dialect constraints documented in [TESTING.md](TESTING.md) (no `.returning()`, no `$onConflictDoUpdate`, `$returningId()` returns PK only).
- Security-sensitive changes (auth, JWT, scanner guard, token blacklisting) must not weaken existing checks and should add/update coverage.
- No secrets, `.env`, or generated build artifacts may be committed.

## Code Style

We enforce a single style with **Biome 2** (`biome.json`):

```bash
bunx biome check apps packages           # lint + format + import organization
bunx biome check --write apps packages   # apply fixes
```

Conventions:

- TypeScript only; strict mode; prefer `import type` for type-only imports.
- Single quotes, 2-space indentation, 100-column width, semicolons.
- No `any`; annotate error types (`unknown` + narrowing) in catch blocks.
- Components: functional components; `'use client'` at the top of files that use hooks, motion, or context.
- Wireframe/`div`-with-`onClick` are not allowed — use real `<button>` elements (enforced by Biome a11y rules).
- Run `bunx biome check --write` before pushing so formatting stays consistent.

## Documentation

Keep the workspace documentation set in sync with API changes:

- `README.md` — getting started, scripts, API route table
- `ARCHITECTURE.md` — monorepo structure, module responsibilities, schema, flows
- `TESTING.md` — validation commands and gotchas
- `CHANGELOG.md` — add user-facing changes under `[Unreleased]`
- `SECURITY.md` — update only when the supported-version policy or reporting channels change

## Code of Conduct

All contributions are governed by our [Code of Conduct](CODE_OF_CONDUCT.md). Please read it before participating.
