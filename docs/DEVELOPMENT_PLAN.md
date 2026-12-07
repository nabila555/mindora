# Development Plan

Work proceeds one phase at a time. A phase is complete only when lint, typecheck, tests
and the production build pass, documentation is updated, and the commit is pushed and
verified on GitHub. The next phase starts only after explicit approval.

| Phase | Name                          | Status         |
| ----- | ----------------------------- | -------------- |
| 0     | Planning and repository setup | ✅ Complete    |
| 1     | UI foundation and dashboard   | ✅ Complete    |
| 2     | Authentication and database   | ✅ Complete    |
| 3     | Notes and quick capture       | ✅ Complete    |
| 4     | Knowledge graph               | ✅ Complete    |
| 5     | Search and productivity       | ⏳ Not started |
| 6     | Quality assurance and release | ⏳ Not started |

## Phase 0 — Planning and repository setup

- [x] Analyse requirements and the development environment
- [x] Architecture, folder structure and database design
- [x] Next.js 16 (App Router, `src/`), TypeScript strict
- [x] Tailwind CSS 4 + shadcn/ui initialised (Radix base, Nova preset)
- [x] ESLint (Next.js + TypeScript rules, no `any`) and Prettier (+ Tailwind class sorting)
- [x] Vitest + React Testing Library with smoke tests; Playwright configured
- [x] Zod-validated environment module and `.env.example`
- [x] Documentation, CLAUDE.md, GitHub templates and CI workflow
- [x] Git initialised, GitHub repository created and pushed

## Phase 1 — UI foundation and dashboard

- [x] Design tokens: colour, typography, radius, shadow; light and dark themes
- [x] Theme switching (system / light / dark) without a flash on load
- [x] App shell: collapsible sidebar (remembered), header, mobile navigation (sheet)
- [x] Shared components: empty state, skeletons, confirm dialog, error state, toasts
- [x] Landing page, dashboard layout, settings (appearance), not-found and error pages
- [x] Responsive behaviour and accessibility of the shell (landmarks, labels, focus,
      reduced motion)
- [x] Unit and E2E tests; E2E added to CI

Data-backed screens show honest empty states until their data layer exists. Sections that
aren't built yet say "Not available yet" and offer no actions.

## Phase 2 — Authentication and database

- [x] Supabase CLI project: auth settings, email templates, migrations
- [x] `@supabase/ssr` clients (server, proxy) and session refresh in `proxy.ts`
- [x] Sign up with email confirmation, log in, log out, forgot / reset password
- [x] Protected routes (proxy + server-side checks) with safe `?next=` redirects
- [x] Full schema from [DATABASE_SCHEMA.md](./DATABASE_SCHEMA.md) with RLS policies and
      same-owner foreign keys
- [x] Database types in the generated format, checked against the migrations in CI
- [x] Profile page (name, time zone) and user menu
- [x] Database tests (PGlite), unit tests for actions and routing, E2E auth flows against
      a local Supabase stack in CI

A browser Supabase client was not needed yet and is deferred until a feature uses one.

## Phase 3 — Notes and quick capture

- [x] Notes and ideas: create, edit, pin, change type, delete
- [x] Tiptap editor (headings, lists, quotes, code, links) with a keyboard-accessible
      toolbar; documents validated against the editor schema on the server
- [x] Autosave (debounced, ordered, retried on demand) with a save-state indicator,
      `Ctrl/⌘+S`, and a warning before leaving with unsaved changes
- [x] Tags (add/create from a note, rename, delete) and collections (create, edit, delete,
      assign, collection page)
- [x] Bookmarks with page metadata fetched on the server, protected against SSRF
- [x] Quick capture dialog in the header (first line becomes the title)
- [x] Dashboard: recent notes, ideas inbox and pinned notes from real data
- [x] Unit tests (actions, editor content, autosave, metadata fetcher), database tests for
      the listing views, E2E journeys

Phase 5 replaced permanent deletion with the trash and added tag filtering.

## Phase 4 — Knowledge graph

- [x] React Flow graph of notes, ideas and bookmarks with their links; drag, zoom, pan,
      minimap, themed with the design tokens
- [x] Connect notes by dragging between them; disconnect by deleting a link (with undo)
- [x] Positions saved after dragging; automatic, deterministic layout for new notes; reset
- [x] Open a note by double-clicking it, or find it and use "Open note"
- [x] "Linked notes" on every note page: search, link, unlink, without the graph
- [x] Unit, component, database and E2E tests

The graph shows the 500 most recently edited notes.

## Phase 5 — Search and productivity

- [x] Full-text search (`search_notes()`, prefix and stem matching, highlighted snippets)
      on a `/search` page and in a `Ctrl/⌘+K` command palette
- [x] Tag filtering on the notes list
- [x] Daily journal: one page per day, day-to-day navigation, dashboard card
- [x] Archive and trash: archive / unarchive, move to trash with undo, restore, delete for
      good, empty trash
- [x] Recently viewed notes on the dashboard and in the palette
- [x] Keyboard shortcuts with a help dialog and a setting to turn single keys off
- [x] Unit, component, database and E2E tests

Search returns at most 50 results and reads the first 8 words of a query.

## Phase 6 — Quality assurance and release

- Unit, integration (including RLS) and E2E tests
- Accessibility and security reviews, performance optimisation
- Production deployment on Vercel + Supabase
