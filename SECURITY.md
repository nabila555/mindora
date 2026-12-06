# Security Policy

## Supported versions

Second Brain is pre-release. Security fixes are applied to the `main` branch.

## Reporting a vulnerability

Please **do not** open a public issue for security problems.

Report vulnerabilities privately through GitHub:
**Security → Advisories → Report a vulnerability** on this repository.

Include steps to reproduce, the impact you observed, and any suggested fix. You will receive
an acknowledgement, and fixes will be coordinated with you before public disclosure.

## Security model

- **Authentication:** Supabase Auth with cookie-based sessions (`@supabase/ssr`).
- **Authorisation:** PostgreSQL Row Level Security on every table; users can only read and
  write their own rows. Relationship tables also verify ownership of referenced rows.
- **Keys:** only the Supabase publishable key reaches the browser. The secret /
  service-role key is never used by application code and must never be committed.
- **Input validation:** all server actions validate input with Zod.
- **Secrets:** `.env*` files are git-ignored (except `.env.example`, which holds no real values).
