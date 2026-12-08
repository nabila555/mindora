# Mindora

> _Your mind is for having ideas, not remembering everything._

Mindora is a personal knowledge management app. Capture thoughts in seconds, write
and organise notes, save useful links, keep a daily journal and explore how your ideas
connect through an interactive knowledge graph. Everything you save is private to you.

> **Project status:** Phase 5 (search and productivity) is complete. You can write notes
> that save as you type, capture ideas from anywhere, save bookmarks, organise everything
> with tags and collections, link notes on an interactive graph, search everything from a
> command palette (`Ctrl/⌘+K`), keep a daily journal, archive notes, and restore them from
> the trash. Phase 6 covers quality assurance and release. See [docs/DEVELOPMENT_PLAN.md](docs/DEVELOPMENT_PLAN.md).

## Screenshots

Captured from the production build at the end of Phase 1. The app has no data layer yet,
so the dashboard shows its empty states.

| Dashboard (light)                                               | Dashboard (dark)                                              |
| --------------------------------------------------------------- | ------------------------------------------------------------- |
| ![Dashboard, light theme](docs/screenshots/dashboard-light.png) | ![Dashboard, dark theme](docs/screenshots/dashboard-dark.png) |

| Landing page                                        | Settings (dark)                                      | Mobile                                                        |
| --------------------------------------------------- | ---------------------------------------------------- | ------------------------------------------------------------- |
| ![Landing page](docs/screenshots/landing-light.png) | ![Settings page](docs/screenshots/settings-dark.png) | ![Dashboard on mobile](docs/screenshots/dashboard-mobile.png) |

## Features

| Feature                                          | Status     |
| ------------------------------------------------ | ---------- |
| Light / dark / system theme without flashing     | ✅ Phase 1 |
| Responsive, collapsible sidebar + mobile nav     | ✅ Phase 1 |
| Dashboard layout, empty / loading / error states | ✅ Phase 1 |
| Email + password accounts, email confirmation    | ✅ Phase 2 |
| Password reset, protected routes, profile page   | ✅ Phase 2 |
| Database schema with Row Level Security          | ✅ Phase 2 |
| Notes with rich text and autosave                | ✅ Phase 3 |
| Tags, collections, bookmarks                     | ✅ Phase 3 |
| Quick capture                                    | ✅ Phase 3 |
| Interactive knowledge graph                      | ✅ Phase 4 |
| Full-text search and tag filtering               | ✅ Phase 5 |
| Daily journal, archive, trash                    | ✅ Phase 5 |
| Recently viewed, keyboard shortcuts              | ✅ Phase 5 |

## Technology stack

| Area       | Technology                                      |
| ---------- | ----------------------------------------------- |
| Framework  | Next.js 16 (App Router), React 19               |
| Language   | TypeScript (strict)                             |
| UI         | Tailwind CSS 4, shadcn/ui (Radix), lucide-react |
| Backend    | Supabase (PostgreSQL, Auth, Row Level Security) |
| Graph      | React Flow 13 (`@xyflow/react`)                 |
| Editor     | Tiptap 3                                        |
| Validation | Zod                                             |
| Testing    | Vitest, React Testing Library, Playwright       |
| Deployment | Vercel + Supabase                               |

## Architecture overview

Server Components read data through a per-request Supabase client; all writes go through
Server Actions that validate input with Zod before calling a feature service layer.
PostgreSQL Row Level Security is the security boundary: every query runs as the signed-in
user, so users can only ever reach their own data. Details are in
[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Getting started

### Prerequisites

- Node.js **24.15+** (see `.nvmrc`)
- npm 10+
- A Supabase backend: either the local stack (needs [Docker](https://docs.docker.com/get-docker/))
  or a hosted project at [supabase.com](https://supabase.com). See [Database setup](#database-setup).

### Installation

```bash
git clone https://github.com/nabila555/mindora.git
cd mindora
npm install
cp .env.example .env.local   # then fill in the Supabase values, see Database setup
npm run dev
```

The app runs at <http://localhost:3000>. Create an account at `/signup`.

### Environment variables

Copy `.env.example` to `.env.local` and fill in the values. `.env.local` is git-ignored.

| Variable                               | Required | Description                                                     |
| -------------------------------------- | -------- | --------------------------------------------------------------- |
| `NEXT_PUBLIC_SITE_URL`                 | Prod     | Public app URL for email links; see [Deployment](#deployment)   |
| `NEXT_PUBLIC_SUPABASE_URL`             | Yes      | Supabase project URL                                            |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Yes      | Supabase publishable (anon) key — safe for the browser with RLS |
| `E2E_SUPABASE_SERVICE_ROLE_KEY`        | E2E only | The **local** stack's service-role key, used by Playwright only |
| `E2E_MAILPIT_URL`                      | E2E only | Local Mailpit URL; defaults to `http://127.0.0.1:54324`         |

The app never uses a secret / service-role key. Never put one in a `NEXT_PUBLIC_` variable
or commit it. The E2E helpers refuse to run against anything but a local stack.

## Development commands

| Command             | Description                                 |
| ------------------- | ------------------------------------------- |
| `npm run dev`       | Start the development server                |
| `npm run build`     | Production build                            |
| `npm run start`     | Serve the production build                  |
| `npm run lint`      | ESLint                                      |
| `npm run typecheck` | Generate route types and run `tsc --noEmit` |
| `npm run format`    | Format with Prettier                        |
| `npm test`          | Unit and database tests (Vitest)            |
| `npm run test:db`   | Database tests only (migrations and RLS)    |
| `npm run test:e2e`  | End-to-end tests (Playwright)               |
| `npm run db:start`  | Start the local Supabase stack (Docker)     |
| `npm run db:stop`   | Stop the local Supabase stack               |
| `npm run db:reset`  | Recreate the local database from migrations |
| `npm run db:types`  | Regenerate `src/types/database.ts`          |
| `npm run check`     | Everything CI runs, in order                |

## Testing

```bash
npm test                                       # unit + database tests, no services needed
npx playwright install --with-deps chromium   # first time only
npm run db:start                               # E2E needs the local Supabase stack
npm run test:e2e                               # E2E on desktop and mobile viewports
```

The database tests apply the real migrations to an in-process PostgreSQL (PGlite) and
prove the Row Level Security rules. CI runs every suite on each push and pull request,
with E2E against a local Supabase stack.

See [docs/TESTING.md](docs/TESTING.md).

## Database setup

The schema lives in `supabase/migrations/` and is described in
[docs/DATABASE_SCHEMA.md](docs/DATABASE_SCHEMA.md). Every table has Row Level Security, so
each user can only reach their own rows.

### Option A: local Supabase (recommended for development)

Needs Docker Desktop running.

```bash
npm run db:start                  # starts Postgres, Auth, the API and Mailpit; applies migrations
npx supabase status -o env        # shows API_URL and PUBLISHABLE_KEY
```

Put `API_URL` and `PUBLISHABLE_KEY` into `.env.local` as `NEXT_PUBLIC_SUPABASE_URL` and
`NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. Confirmation and password-reset emails are not
sent; open Mailpit at <http://127.0.0.1:54324> to read them. Auth settings and email
templates come from `supabase/config.jsonc` and `supabase/templates/`.

### Option B: hosted Supabase project

1. Create a project at [supabase.com](https://supabase.com).
2. Link it and apply the migrations (you sign in to the CLI yourself):

   ```bash
   npx supabase login
   npx supabase link --project-ref <your-project-ref>
   npx supabase db push
   ```

3. In the dashboard, **Authentication → URL Configuration**: set the **Site URL** to your
   app's public URL (not `http://localhost:3000`) and add `<your app URL>/auth/confirm` to
   the **Redirect URLs**. See [Email links](#email-links-sign-up-confirmation-and-password-reset).
4. **Authentication → Email Templates**: paste `supabase/templates/confirmation.html` into
   _Confirm signup_ and `supabase/templates/recovery.html` into _Reset password_. (The
   default templates also work, through the PKCE `code` fallback in `/auth/confirm`.)
5. **Authentication → Providers → Email**: keep _Confirm email_ on; set the minimum
   password length to 8 and require letters and digits, to match the app's validation.
6. **Project Settings → API Keys**: copy the project URL and the **publishable** key into
   `.env.local`.

For real email delivery in production, configure custom SMTP in the Supabase dashboard
(**Project Settings → Authentication → SMTP Settings**). Supabase's built-in sender is for
testing: it sends only a few emails an hour, so sign-ups and "resend" quickly hit its limit.

## Deployment

Planned target: **Vercel** (app) + **Supabase** (database and auth). Full deployment
instructions will be added in Phase 6. In short: import the repository in Vercel, set the
environment variables above, and apply the migrations to the production Supabase project.

### Email links (sign-up confirmation and password reset)

If clicking the link in a confirmation email shows _"This site can't be reached"_, the link
points at `http://localhost:3000`. Two settings decide where the links go, and both must
name your deployed URL (for example `https://mindora.example.com`):

1. **Supabase → Authentication → URL Configuration**
   - **Site URL**: your deployed URL. Supabase uses it whenever a requested redirect isn't
     allowed, and the templates in `supabase/templates/` build their links from it.
   - **Redirect URLs**: add `https://<your domain>/auth/confirm`. For Vercel preview
     deployments you can also add `https://*-<your-team>.vercel.app/auth/confirm`.
2. **Vercel → Settings → Environment Variables**: set `NEXT_PUBLIC_SITE_URL` to the same
   URL for Production, then **redeploy**. `NEXT_PUBLIC_*` values are fixed at build time,
   so changing one has no effect until the next build. If it is missing or still points
   at localhost, the app uses Vercel's production domain (or a preview's own domain) and
   logs a warning.

Links in emails sent before the fix still point at localhost. Users can get a new one
from **Resend confirmation email** on the sign-up screen, the sign-in page or
`/resend-confirmation`. A confirmation link works once and expires after an hour.

## Project structure

```
src/
  app/
    (marketing)/       landing page
    (auth)/            login, sign-up, forgot / reset password
    (app)/             app shell layout + dashboard, profile, settings and section routes
    auth/confirm/      route handler for links in auth emails
  components/
    ui/                shadcn/ui primitives
    forms/             labelled form field, submit button, form message
    layout/            sidebar, header, user menu, brand, page header
    shared/            empty / error / loading states, confirm dialog
    theme/             theme provider, toggle and picker
    dashboard/         dashboard sections
  config/              site, navigation and route-access configuration
  features/            feature modules: auth, profile (components, actions, services, schemas)
  hooks/               shared hooks
  lib/                 env validation, Supabase clients, action results, theme logic
  types/               database types
  proxy.ts             session refresh and route protection
supabase/              config, migrations, email templates
tests/                 database (PGlite) and e2e tests, shared test helpers
docs/                  project documentation and screenshots
```

## Documentation

- [Project overview](docs/PROJECT_OVERVIEW.md)
- [Requirements](docs/REQUIREMENTS.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Database schema](docs/DATABASE_SCHEMA.md)
- [Development plan](docs/DEVELOPMENT_PLAN.md)
- [API documentation](docs/API_DOCUMENTATION.md)
- [Testing](docs/TESTING.md)

## Contributing

Contributions are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) first. Report security
issues privately as described in [SECURITY.md](SECURITY.md).

## License

[MIT](LICENSE)
