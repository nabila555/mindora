# Changelog

All notable changes to this project are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project uses
[Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added — Phase 1: UI foundation and dashboard

- Design tokens: cool neutral palette with a single indigo brand accent, success/warning
  colours, shadows, typography defaults and reduced-motion support, for light and dark.
- Theme system (light / dark / system) with a pre-paint inline script, so there is no
  flash of the wrong theme. Follows OS changes live and syncs across tabs. Built in-house
  instead of adding `next-themes`.
- App shell: collapsible inset sidebar (icon mode, `Ctrl/⌘+B`, state remembered in a
  cookie and rendered on the server), sticky header, mobile navigation sheet.
- Shared components: `EmptyState`, `ErrorState`, `ConfirmDialog` (async-aware, keeps open
  and shows the error on failure), loading skeletons, `PageHeader` / `PageContainer`.
- Toast notifications (Sonner) wired to the theme.
- Landing page, dashboard layout with honest empty states, settings page with a working
  appearance picker.
- Placeholder pages for Notes, Journal, Bookmarks, Graph, Collections, Tags, Archive and
  Trash that state plainly they are not available yet.
- Route-level loading and error boundaries, a global error boundary and a not-found page.
- Unit tests for theme logic, navigation, theme provider, confirm dialog and states; E2E
  tests for navigation, sidebar persistence, mobile navigation and theming.
- E2E job in CI; README screenshots captured from the production build.

### Changed

- `use-mobile` rewritten with `useSyncExternalStore` (shared `useMediaQuery` hook).
- Home page moved into the `(marketing)` route group.

### Added — Phase 0: planning and repository setup

- Next.js 16 App Router project with a `src/` layout and TypeScript strict mode
  (plus `noUncheckedIndexedAccess`, `noImplicitOverride`).
- Tailwind CSS 4 and shadcn/ui (Radix base, Nova preset) with lucide-react icons.
- ESLint (Next.js core web vitals + TypeScript, `no-explicit-any` as an error) and Prettier
  with Tailwind class sorting.
- Vitest + React Testing Library with unit tests for environment validation and the home
  page; Playwright configuration and a home-page smoke test.
- Zod-validated public environment module (`src/lib/env.ts`) and `.env.example`.
- Placeholder home page with the product name and tagline.
- Project documentation: README, CLAUDE.md, CONTRIBUTING, SECURITY, LICENSE (MIT) and
  `docs/` (overview, requirements, architecture, database schema, development plan, API,
  testing).
- GitHub Actions CI (lint, typecheck, format check, tests, build), issue templates and a
  pull request template.
