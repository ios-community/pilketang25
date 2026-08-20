# Security Policy

## Supported Versions

We actively maintain and patch security vulnerabilities for the following versions of this project:

| Version | Supported          |
| ------- | ------------------ |
| 2.0.x   | :white_check_mark: |

## Reporting a Vulnerability

We take the security of our users and their data seriously. If you discover a security vulnerability in this project, please report it to us privately.

**Do not open a public GitHub issue for security vulnerabilities.**

Instead, please report vulnerabilities by emailing **dzulkiflianwar2@gmail.com**.

### What to Include in Your Report

To help us address the issue quickly, please include:

- A detailed description of the vulnerability.
- Steps to reproduce the issue (including a minimal working example or proof-of-concept code if possible).
- The potential impact of the vulnerability (e.g., identity compromise, vote integrity, or denial of service).

### Areas of Interest

Given the voting system's design, we are especially interested in reports involving:

- **Authentication & session management** \
Google OAuth exchange, JWT signing/verification, refresh-token rotation, cookie handling, or token blacklist bypass.
- **Vote integrity** \
QR ticket replay, voting-token reuse, double voting via `attendance_records`, or tampering with `vote_records`/`candidates`.
- **Scanner (kiosk) security** \
the `X-Scanner-Secret` guard, QR validation logic, or unauthorized access to kiosk endpoints.
- **API abuse** \
rate-limit bypass, brute-force of refresh tokens, or excessive SSE connections.
- **Data protection** \
exposure of PII (NIM, email, profile pictures) via API responses, logs, or CORS misconfiguration.
- **Injection & deserialization** \
SQL injection through Drizzle query construction, or payload validation gaps in Elysia schemas.

### Our Process

1. **Acknowledgement** \
   We will acknowledge receipt of your report within 48 hours.
2. **Investigation** \
   We will investigate the issue and determine its severity.
3. **Fix** \
   We will develop a patch to address the vulnerability.
4. **Disclosure** \
   We will coordinate a public disclosure date with you to ensure users have time to update before details are made public.

## Operational Security Notes (for maintainers)

- All secrets (`JWT_SECRET`, `REFRESH_TOKEN_SECRET`, `GOOGLE_CLIENT_SECRET`, `SCANNER_SECRET`) come from environment variables — never commit `.env` or hard-coded credentials.
- The scanner secret is only attached server-side (Next.js `proxy.ts`); browser code never receives it.
- JWT secrets should be generated with `openssl rand -base64 64` and rotated regularly.
