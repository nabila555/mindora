# Changelog

All notable changes to this project are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project uses
[Semantic Versioning](https://semver.org/).

## [Unreleased]

### Fixed — email links on deployed sites

- Confirmation and password-reset links could point at `http://localhost:3000` on a
  deployed site ("This site can't be reached"). Links now come from `siteUrl()`, which
  uses `NEXT_PUBLIC_SITE_URL` or, on Vercel, the production / preview domain when that is
  unset or localhost, and logs a warning if a production build would still use localhost.
  It never trusts the request's Host header.
- The README now explains the Supabase **Site URL** and **Redirect URLs** settings and
  the redeploy needed after changing `NEXT_PUBLIC_SITE_URL`.

### Added — resend confirmation email

- `resendConfirmation` server action and a **Resend confirmation email** button on the
  sign-up success screen and on sign-in when the email isn't confirmed, plus a
  `/resend-confirmation` page linked from sign-in. Sends wait out a 60-second cooldown;
  only rate limits are reported, so the form never reveals whether an account exists.
- `signIn` returns the `EMAIL_NOT_CONFIRMED` error code for unconfirmed accounts.

### Changed — rename

- The app is now called **Mindora** everywhere: page titles, the sidebar, sign-in pages,
  emails, the package name and the local Supabase project id (`mindora`). Applied
  migrations keep their original comments.

### Added — Phase 5: search and productivity

- Full-text search: migration `20261209000000_search` adds `search_notes()`
  (`security invoker`, so RLS applies) over the existing `search_vector`. Words match by
  prefix and stem, every word is required, archived notes rank last and trashed notes are
  never returned. Input is reduced to letters and digits, so it can't inject tsquery
  syntax. Matches are marked with control characters and highlighted with React, never by
  rendering HTML.
- `/search` page (works without JavaScript) and a command palette on `Ctrl/⌘+K` or the
  header Search button: live note results, recently viewed notes, actions and every page.
- Trash: notes are moved to the trash instead of deleted, with Undo. The trash page
  restores notes, deletes them for good or empties the trash, each behind a confirmation.
- Archive: archive and unarchive from a note's details; archived notes leave every list
  but stay in search and on the archive page.
- Daily journal: one page per day, opening on today in your time zone, with previous / next
  / today navigation, recent days, and a "Today's journal" card on the dashboard.
- Tag filtering: `/notes?tag=…` with tag chips above the notes list; tag names on the tags
  page link to it.
- Recently viewed: opening a note records it; shown on the dashboard and in the palette.
- Keyboard shortcuts: `/` search, `C` capture, `N` new note, `G` then a letter to go to
  a page, `?` for help. Ignored while typing and while a dialog is open; can be turned off
  in Settings (a per-device preference).
- Tests: lifecycle, search, journal and recently-viewed actions; date helpers; snippet
  highlighting; the palette, shortcuts and trash components; database tests for search,
  the journal rule, the trash and `note_views`; E2E journeys for each feature.

### Changed

- "Delete" on a note is now "Move to trash". Deleting for good happens only from the trash.
- Moving a note to the trash or the archive unpins it.
- The placeholder `UpcomingSection` is gone: every page in the navigation is real.

### Added — Phase 4: knowledge graph

- Graph page (React Flow 13): every active note, idea and bookmark as a card, links as
  lines that meet each card at its border, zoom and pan controls, a minimap, a "Find a
  note" list and a panel to open the selected note. Themed with the design tokens.
- Link notes by dragging from a note's dot onto another note; remove a link by selecting it
  and pressing Delete, with Undo. Double-click a note to open it.
- Positions are saved after dragging. New notes are placed by a deterministic force layout
  that never moves saved positions; "Reset layout" starts afresh.
- "Linked notes" on every note page: search notes by title, link and unlink, with the same
  rules as the graph. Links work in both directions.
- Tests: link and position actions, layout, edge geometry, graph and link-list components,
  database tests for positions and cascades, and an E2E journey with a fresh user.

### Changed

- CI uploads the Playwright report on every run, not only on failure.
- Note type icons moved to `src/features/notes/kind-icons.ts`; journal entries get their
  own icon.

### Added — Phase 3: notes and quick capture

- Notes and ideas with a Tiptap 3 editor (headings, bold, italic, strike, code, lists,
  quotes, code blocks, links limited to http(s) and mailto). Documents are checked against
  the editor schema on the server before they are stored, together with their plain text.
- Autosave: debounced, one request at a time, never out of order, keeps unsaved text on
  failure with a Retry button, saves on `Ctrl/⌘+S`, and warns before leaving the page
  with unsaved changes. A status indicator shows Saved / Saving… / Unsaved / Not saved.
- Note details panel: type (note / idea), collection, tags, pin to dashboard, delete.
- Tags page (create, rename, delete, note counts) and a tag picker on every note that finds
  or creates tags.
- Collections page, collection detail page, create / edit / delete dialogs.
- Bookmarks: save a link, fetch its title, description, site name and icon on the server,
  edit the address and refresh the details. The fetcher refuses private, loopback and
  link-local addresses (checked again on every DNS lookup and redirect), non-standard
  ports and credentials in URLs, and limits time, size and redirects.
- Quick capture dialog in the header: the first line becomes the title of a new idea.
- Dashboard shows recent notes, the ideas inbox and pinned notes.
- Migration `20261208000000_note_listing`: a generated `notes.excerpt` column and the
  `tags_with_counts` / `collections_with_counts` views (`security_invoker`, so RLS
  applies).
- Tests: server actions with a mocked Supabase client, editor content, autosave hook,
  dates, bookmark URL rules and HTML metadata parsing, database tests for the new views,
  and E2E journeys for notes, quick capture, tags, collections and bookmarks.

### Changed

- `src/types/database.ts` is now formatted by Prettier, so CI compares it with the
  generated output without false differences.

### Added — Phase 2: authentication and database

- Supabase CLI project (`supabase/config.jsonc`): email confirmation required, password
  policy (8+ characters, letters and digits), redirect URLs and branded email templates.
- Initial migration with the full schema: `profiles`, `notes` (single table for notes,
  ideas, bookmarks and journal entries, with a weighted full-text search vector),
  `collections`, `tags`, `note_tags`, `note_links`, `note_views`, `graph_positions`.
- Row Level Security on every table, no access for signed-out requests, owner-only
  policies, and composite foreign keys so rows can only reference rows of the same user.
- Sign-up trigger that creates the profile from sign-up metadata (name, time zone).
- `@supabase/ssr` server and proxy clients; `proxy.ts` refreshes the session and protects
  routes, with server-side checks in the app layout and pages as a second line.
- Sign up, email confirmation, sign in, sign out, forgot and reset password, with
  accessible forms, friendly error messages, no account enumeration and safe `?next=`
  redirects. `/auth/confirm` route handler for email links (token hash and PKCE).
- Profile page (name, time zone) and a user menu in the sidebar.
- `ActionResult` helpers for server actions; shared `FormField`, `SubmitButton` and
  `FormMessage` components.
- Database tests that apply the migrations to PGlite and prove the RLS rules (38 tests);
  unit tests for routing, schemas, actions, the confirm route and the login form.
- E2E auth flows (sign-up with the real confirmation email, reset password, sign out,
  profile) against a local Supabase stack; existing E2E specs now run signed in.
- CI starts a local Supabase stack for E2E and checks the database types against the
  migrations. New scripts: `test:db`, `db:start`, `db:stop`, `db:reset`, `db:types`.

### Fixed

- `FormField` no longer points `aria-describedby` at a hint that is hidden by an error.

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
