# Second Brain

> _Your mind is for having ideas, not remembering everything._

Second Brain is a personal knowledge management app. Capture thoughts in seconds, write
and organise notes, save useful links, keep a daily journal and explore how your ideas
connect through an interactive knowledge graph. Everything you save is private to you.

> **Project status:** Phase 1 (UI foundation) is complete. The app shell, design system,
> theming and dashboard layout are in place; data features arrive in later phases. Sections
> that aren't built yet say so plainly. See [docs/DEVELOPMENT_PLAN.md](docs/DEVELOPMENT_PLAN.md).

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

| Feature                                          | Status            |
| ------------------------------------------------ | ----------------- |
| Light / dark / system theme without flashing     | ✅ Phase 1        |
| Responsive, collapsible sidebar + mobile nav     | ✅ Phase 1        |
| Dashboard layout, empty / loading / error states | ✅ Phase 1        |
| Email + password accounts                        | Planned — Phase 2 |
| Notes with rich text and autosave                | Planned — Phase 3 |
| Tags, collections, bookmarks                     | Planned — Phase 3 |
| Quick capture                                    | Planned — Phase 3 |
| Interactive knowledge graph                      | Planned — Phase 4 |
| Full-text search and tag filtering               | Planned — Phase 5 |
| Daily journal, archive, trash                    | Planned — Phase 5 |
| Recently viewed, keyboard shortcuts              | Planned — Phase 5 |

## Technology stack

| Area       | Technology                                      |
| ---------- | ----------------------------------------------- |
| Framework  | Next.js 16 (App Router), React 19               |
| Language   | TypeScript (strict)                             |
| UI         | Tailwind CSS 4, shadcn/ui (Radix), lucide-react |
| Backend    | Supabase (PostgreSQL, Auth, Row Level Security) |
| Graph      | React Flow (`@xyflow/react`) — Phase 4          |
| Editor     | Tiptap — Phase 3                                |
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
- A Supabase project (required from Phase 2): either a hosted project at
  [supabase.com](https://supabase.com), or the local stack via the Supabase CLI (needs Docker)

### Installation

```bash
git clone https://github.com/nabila555/second-brain.git
cd second-brain
npm install
cp .env.example .env.local
npm run dev
```

The app runs at <http://localhost:3000>.

### Environment variables

Copy `.env.example` to `.env.local` and fill in the values. `.env.local` is git-ignored.

| Variable                               | Required     | Description                                                     |
| -------------------------------------- | ------------ | --------------------------------------------------------------- |
| `NEXT_PUBLIC_SITE_URL`                 | No           | Public app URL; defaults to `http://localhost:3000`             |
| `NEXT_PUBLIC_SUPABASE_URL`             | From Phase 2 | Supabase project URL                                            |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | From Phase 2 | Supabase publishable (anon) key — safe for the browser with RLS |

Never put the Supabase secret / service-role key in a `NEXT_PUBLIC_` variable or commit it.

## Development commands

| Command             | Description                                 |
| ------------------- | ------------------------------------------- |
| `npm run dev`       | Start the development server                |
| `npm run build`     | Production build                            |
| `npm run start`     | Serve the production build                  |
| `npm run lint`      | ESLint                                      |
| `npm run typecheck` | Generate route types and run `tsc --noEmit` |
| `npm run format`    | Format with Prettier                        |
| `npm test`          | Unit and integration tests (Vitest)         |
| `npm run test:e2e`  | End-to-end tests (Playwright)               |
| `npm run check`     | Everything CI runs, in order                |

## Testing

```bash
npm test                                       # unit tests (Vitest)
npx playwright install --with-deps chromium   # first time only
npm run test:e2e                               # E2E on desktop and mobile viewports
```

CI runs both suites on every push and pull request.

See [docs/TESTING.md](docs/TESTING.md).

## Database setup

The schema is designed in [docs/DATABASE_SCHEMA.md](docs/DATABASE_SCHEMA.md) and will be
delivered as SQL migrations in `supabase/migrations/` in Phase 2, together with
step-by-step setup instructions.

## Deployment

Planned target: **Vercel** (app) + **Supabase** (database and auth). Full deployment
instructions will be added in Phase 6. In short: import the repository in Vercel, set the
environment variables above, and apply the migrations to the production Supabase project.

## Project structure

```
src/
  app/
    (marketing)/       landing page
    (app)/             app shell layout + dashboard, settings and section routes
  components/
    ui/                shadcn/ui primitives
    layout/            sidebar, header, brand, page header
    shared/            empty / error / loading states, confirm dialog
    theme/             theme provider, toggle and picker
    dashboard/         dashboard sections
  config/              site and navigation configuration
  features/            feature modules (components, actions, services, schemas)
  hooks/               shared hooks
  lib/                 env validation, theme logic, utilities
  types/               shared types
tests/                 unit, integration and e2e tests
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
