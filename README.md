# Pilketang25 — PEMIKET 2025

**PEMIKET 2025** (Pemilihan Ketua Angkatan) is a digital QR-code based voting system for the NordByte '25 batch. It is implemented as a **Bun workspaces monorepo** orchestrated with Turbo, split into two frontends (web for voters, scanner/kiosk for the voting booth) and one modular Elysia API backed by Drizzle ORM on MySQL.

## Features

- **Google OAuth login** with access (`30m`) + refresh (`7d`) JWT pairs and blacklist revocation on logout
- **QR voting tickets** — a 30-second QR ticket plus a 2-minute voting token per session
- **Real-time scanner status** — Server-Sent Events (SSE) push QR scan state to the voter's page
- **Anonymous voting kiosk** — scanner validates QR with the `X-Scanner-Secret` header, then submits an anonymous vote
- **Role-based authorization** — `PARTICIPANT`, `COMMITTEE`, `ADMIN` (candidate CRUD and result publishing are committee-only)
- **Results dashboard** — publish/results endpoints with vote counts and per-candidate percentages
- **Public feedback form** persisted to the database

## Monorepo Layout

```text
pilketang25/
├── apps/
│   ├── api/          # Elysia modular monolith (REST API, port 3001)
│   ├── web/          # Next.js 16 voter frontend (port 3000)
│   └── scanner/      # Next.js 16 voting-booth scanner (port 3002)
├── packages/
│   ├── db/           # Drizzle schema, migrations, seed, MySQL client
│   └── ui/           # Shared React components (used by web & scanner)
├── biome.json        # Lint / format / import sorting (Biome 2)
├── turbo.json        # Task orchestration
└── package.json      # Root scripts
```

## Tech Stack

| Layer | Technology |
| --- | --- |
| **Monorepo** | Bun 1.3+, Turbo 2.x, Biome 2.1 |
| **Database** | MySQL 8, Drizzle ORM 0.44, drizzle-kit |
| **Backend** | Elysia 1.4, @elysiajs/jwt, @elysiajs/eden, google-auth-library |
| **Frontend** | Next.js 16, React 19, Tailwind CSS 4, framer-motion 12 |
| **Shared UI** | Radix UI (avatar, accordion), qrcode.react, @yudiel/react-qr-scanner |
| **Language** | TypeScript 7.0 (strict), validated with `tsc --noEmit` |

## Prerequisites

- **Bun** `>= 1.3` (`bun --version`)
- **Node.js** `>= 20`
- **MySQL** `>= 8.0` running locally or reachable via TCP

## Getting Started

### 1. Configure environment variables

Copy the template and fill in real values:

```bash
cp .env.example .env
```

Key variables (see `.env.example` for the full list):

| Variable | Description |
| --- | --- |
| `DATABASE_URL` | `mysql://user:pass@host:port/dbname` |
| `JWT_SECRET` / `REFRESH_TOKEN_SECRET` | Generate with `openssl rand -base64 64` |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | Google OAuth app credentials |
| `GOOGLE_CALLBACK_URL` | `http://localhost:3000/auth/google/callback` |
| `SCANNER_SECRET` | Shared secret the scanner sends in `X-Scanner-Secret` |
| `NEXT_PUBLIC_*` | Voter-facing config consumed by the Next.js web app |

### 2. Install dependencies

```bash
bun install
```

### 3. Set up the database

Create the database and user (example):

```sql
CREATE DATABASE pilketang25 CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'pilketang_user'@'localhost' IDENTIFIED BY 'password123';
GRANT ALL PRIVILEGES ON pilketang25.* TO 'pilketang_user'@'localhost';
FLUSH PRIVILEGES;
```

Then from the repo root:

```bash
bun run db:migrate   # apply SQL migrations (packages/db/drizzle)
bun run db:seed      # seed the voting session + candidates (optional, idempotent)
```

Generate a new migration after editing the schema with `bun run db:generate`, or sync without migrations with `bun run db:push`. Browse the database with `bun run db:studio`.

### 4. Run everything (development)

```bash
bun run dev
```

Turbo starts all three apps in parallel:

| App | URL | Package |
| --- | --- | --- |
| API | http://localhost:3001 | `apps/api` |
| Web (voter) | http://localhost:3000 | `apps/web` |
| Scanner (kiosk) | http://localhost:3002 | `apps/scanner` |

You can also run a single app: `bun --filter api dev`, `bun --filter web dev`, `bun --filter scanner dev`.

### 5. Production build

```bash
bun run build
```

Or per app: `bun --filter web build`, `bun --filter scanner build` (`next build`), `bun --filter api build` (`bun build` to `dist/`).

## Scripts (root)

| Script | Description |
| --- | --- |
| `dev` | Run all apps in watch mode (parallel) |
| `build` | Build all apps |
| `db:generate` | Generate Drizzle migration from schema |
| `db:migrate` | Apply pending migrations |
| `db:push` | Push schema directly (no migration file) |
| `db:seed` | Seed voting session + candidates |
| `db:studio` | Open Drizzle Studio |
| `lint` | `biome check src` in every package |
| `lint:fix` | Biome check with fixes |
| `format` | Biome format |
| `check` | Biome check (root) |
| `test` | Run test suites |
| `test:coverage` | Run tests with coverage |

## API Overview

All endpoints are prefixed with `/api` and consumed by the web & scanner apps with full type safety via Eden Treaty (`@elysiajs/eden` against the exported `App` type).

| Module | Routes |
| --- | --- |
| **Auth** | `POST /api/auth/google/callback`, `POST /api/auth/refresh`, `POST /api/auth/logout`, `GET /api/auth/me` |
| **QR** | `POST /api/qr/generate`, `POST /api/qr/generate-qr`, `GET /api/qr/status/:token`, `GET /api/qr/stream/:token` (SSE) |
| **Kiosk** | `POST /api/kiosk/validate-qr`, `POST /api/kiosk/submit-vote` (scanner secret) |
| **Candidates** | `GET/POST /api/candidates`, `PATCH/DELETE /api/candidates/:id` (write = COMMITTEE) |
| **Sessions** | `POST /api/sessions/:id/publish` (COMMITTEE), `GET /api/sessions/:id/results` |
| **Users** | `GET /api/users`, `GET /api/users/:id`, `PATCH /api/users/:id/role` (ADMIN), `DELETE /api/users/:id` (ADMIN) |
| **Feedback** | `POST /api/feedback` |
| **Health** | `GET /api/health` |

## Validation

Every change must pass the full validation sequence — see [TESTING.md](TESTING.md). In short:

```bash
bunx tsc --noEmit            # in apps/api, apps/web, apps/scanner
bunx biome check apps packages
bun test                     # in apps/api (unit tests)
bun --filter web build && bun --filter scanner build   # Next.js builds
```

## Documentation

- [ARCHITECTURE.md](ARCHITECTURE.md) — monorepo structure, module design, database schema, auth & QR voting flows
- [TESTING.md](TESTING.md) — validation sequence, test commands, coverage notes
- [CONTRIBUTING.md](CONTRIBUTING.md) — how to contribute and PR acceptance criteria
- [SECURITY.md](SECURITY.md) — supported versions and how to report vulnerabilities
- [CHANGELOG.md](CHANGELOG.md) — release history
- [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) — community standards
