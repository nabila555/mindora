# Testing

## Tooling

| Layer      | Tool                                        | Location                             |
| ---------- | ------------------------------------------- | ------------------------------------ |
| Unit       | Vitest + React Testing Library + jsdom      | `src/**/*.test.ts(x)`, `tests/unit/` |
| Database   | Vitest + PGlite (PostgreSQL in WebAssembly) | `tests/db/`                          |
| End-to-end | Playwright (Chromium desktop + Pixel 7)     | `tests/e2e/`                         |

Vitest runs two projects (`vitest.config.mts`): `unit` (jsdom) and `db` (Node).

## Commands

```bash
npm test               # unit + database tests once; needs no services
npm run test:db        # database tests only
npm run test:watch     # watch mode
npm run test:e2e       # Playwright (builds and starts the app automatically)
npm run check          # lint + typecheck + format check + tests + build
```

## Database tests

`tests/db/harness.ts` starts an in-process PostgreSQL (PGlite), loads
`tests/db/supabase-stub.sql` (Supabase's `anon` / `authenticated` / `service_role` roles,
`auth.users`, `auth.uid()` / `auth.role()` / `auth.jwt()` and Supabase's default grants),
then applies every file in `supabase/migrations/` in order.

- `asUser(id, fn)` runs `fn` as the `authenticated` role with that user's JWT claims, inside
  a transaction that is rolled back. `asUserCommit` keeps the changes. `asAnon` runs as a
  signed-out visitor.
- `schema.test.ts` covers the sign-up trigger, constraints, journal uniqueness, search and
  `updated_at`.
- `rls.test.ts` proves isolation: signed-out visitors are refused on every table, users see
  and change only their own rows, forged `user_id`s are rejected, and relationships cannot
  point at another user's rows.

The stub only reproduces what the migrations depend on. The real Supabase stack is
exercised by the E2E suite.

## End-to-end tests

E2E runs against a production build and a **local** Supabase stack:

```bash
npx playwright install --with-deps chromium   # first time only
npm run db:start                              # Docker must be running
npx supabase status -o env                    # copy the values below
```

Put these in `.env.local` (Next.js reads it), and export the E2E-only ones in the shell
that runs Playwright:

| Variable                               | Value from `supabase status -o env` |
| -------------------------------------- | ----------------------------------- |
| `NEXT_PUBLIC_SUPABASE_URL`             | `API_URL`                           |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | `PUBLISHABLE_KEY`                   |
| `E2E_SUPABASE_SERVICE_ROLE_KEY`        | `SERVICE_ROLE_KEY`                  |
| `E2E_MAILPIT_URL` (optional)           | `MAILPIT_URL`                       |

Then `npm run test:e2e`.

- The `setup` project (`auth.setup.ts`) creates a confirmed user through the Auth admin
  API, signs in through the login form and saves the session to `playwright/.auth/`
  (git-ignored). The `chromium` and `mobile` projects start from that session.
- `tests/e2e/support/supabase.ts` holds the admin and Mailpit helpers. They **refuse any
  non-local URL**, so they can never create users in a hosted project. Every test user
  gets a unique `@example.test` address.
- Auth emails are read from Mailpit, so sign-up confirmation and password reset are tested
  end to end with the real links.

Set `PLAYWRIGHT_BASE_URL` to run against an already-running app.

## Conventions

- Test behaviour through accessible queries (`getByRole`, `getByLabelText`), not class names.
- Async Server Components cannot be rendered by Vitest; cover them with E2E tests.
- Server actions are unit-tested with `@/lib/supabase/server` and `next/navigation`
  mocked; `server-only` is stubbed in `tests/setup.ts`.
- Business logic in `service.ts` and Zod schemas gets unit tests.
- RLS rules get database tests that prove user A cannot read or write user B's rows.
- In E2E, scope `alert` / `status` queries to `main`: Next.js adds its own `role="alert"`
  route announcer.
- Never commit real credentials in fixtures.

### React Flow in jsdom

jsdom has no layout, so `graph-view.test.tsx` gives elements a size and stubs
`ResizeObserver` and `DOMMatrixReadOnly`, as React Flow's testing guide suggests. Without
sizes, the minimap computes NaN rectangles and re-renders forever. Dragging and connecting
are covered by the E2E spec in a real browser.

### The command palette in jsdom

`cmdk` observes its list size and scrolls the selected item into view, so the palette test
stubs `ResizeObserver` and `Element.prototype.scrollIntoView`.

### Mocking Supabase

`tests/utils/supabase-mock.ts` records every builder call. `rpc(fn, args)` is recorded
under the table name `rpc:<fn>`, so queue its result as `{ "rpc:search_notes": … }`.

### Shortcuts and hydration in E2E

Keyboard shortcuts only work once the page has hydrated. E2E tests that press one right
after a navigation wrap the key press and its check in `expect(…).toPass()`.

## Current coverage

### Unit (Vitest)

| Suite                                                           | What it checks                                                                                                                                    |
| --------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/lib/env.test.ts`                                           | Environment validation: valid, defaults, readable errors                                                                                          |
| `src/lib/theme.test.ts`                                         | Preference parsing, resolution, applying, and the pre-paint script                                                                                |
| `src/lib/action-result.test.ts`                                 | Result helpers, Zod field errors, form field reading                                                                                              |
| `src/config/navigation.test.ts`                                 | Unique routes, active-route matching, lookups                                                                                                     |
| `src/config/routes.test.ts`                                     | Open-redirect protection, protected / guest-only routes, proxy decisions                                                                          |
| `src/features/auth/schemas.test.ts`                             | Email normalisation, password policy, friendly auth error messages                                                                                |
| `src/features/auth/actions.test.ts`                             | Sign in / up / out, password reset (no account enumeration), update                                                                               |
| `src/features/auth/components/login-form.test.tsx`              | Labels, field and form errors, accessible descriptions                                                                                            |
| `src/features/profile/actions.test.ts`                          | Signed-out refusal, ignores client `user_id`, validation, DB errors                                                                               |
| `src/features/profile/timezones.test.ts`                        | Time zone validation and options; user-menu initials                                                                                              |
| `src/app/auth/confirm/route.test.ts`                            | Token-hash and PKCE links, invalid links, no off-site redirects                                                                                   |
| `src/components/theme/theme-provider.test.tsx`                  | System default, persistence, `<html>` class, settings picker                                                                                      |
| `src/components/shared/confirm-dialog.test.tsx`                 | Confirm, cancel, pending state, error keeps the dialog open                                                                                       |
| `src/components/shared/states.test.tsx`                         | Empty and error states                                                                                                                            |
| `src/app/(marketing)/page.test.tsx`                             | Landing heading, tagline and link into the app                                                                                                    |
| `src/features/notes/actions.test.ts`                            | Signed-out refusal, validation, saves, updates, tags, quick capture, trash, restore (journal conflict), delete for good, archive, recently viewed |
| `src/features/notes/content.test.ts`                            | Editor schema checks, unsafe links, plain text, titles                                                                                            |
| `src/features/notes/hooks/use-autosave.test.ts`                 | Debounce, ordering, one request at a time, retry, flush on unmount                                                                                |
| `src/features/tags/actions.test.ts`                             | Tag and collection actions: name rules, duplicates, missing rows                                                                                  |
| `src/features/bookmarks/bookmarks.test.ts`                      | URL rules, private-address refusal, HTML metadata parsing, fetch limits                                                                           |
| `src/features/bookmarks/actions.test.ts`                        | Bookmark actions: normalising, saving without details, refusals                                                                                   |
| `src/features/graph/actions.test.ts`                            | Link either way, self-links, unsafe ids, position limits and de-duplication, literal search                                                       |
| `src/features/graph/layout.test.ts`                             | Saved positions never move, determinism, spacing, 500-note performance                                                                            |
| `src/features/graph/geometry.test.ts`                           | Where links meet a note's border                                                                                                                  |
| `src/features/graph/components/graph-view.test.tsx`             | Notes render with their type, auto-placed positions are saved, find, reset                                                                        |
| `src/features/graph/components/note-links.test.tsx`             | Linked notes list, search, link, unlink, errors                                                                                                   |
| `src/lib/dates.test.ts`                                         | Relative "edited" labels, today in a time zone, ISO day validation, adding days, journal dates                                                    |
| `src/features/notes/components/trash-list.test.tsx`             | Restore, journal conflict message, delete for good and empty trash behind confirmations                                                           |
| `src/features/search/actions.test.ts`                           | Signed-out refusal, trimmed and capped queries, no query for empty input, row mapping, errors                                                     |
| `src/features/search/highlight.test.ts`                         | Snippet markers become text segments; markup stays text                                                                                           |
| `src/features/search/components/command-palette.test.tsx`       | Ctrl+K, opening from elsewhere, recent notes, debounced search, full results, page filter, errors                                                 |
| `src/features/journal/actions.test.ts`                          | Creates or reuses the day's page, rejects invalid days                                                                                            |
| `src/features/shortcuts/shortcuts.test.ts`                      | Key resolution, `g` sequences, which targets count as typing                                                                                      |
| `src/features/shortcuts/components/keyboard-shortcuts.test.tsx` | Navigation, new note, capture, ignored while typing or in a dialog, help, turned off                                                              |

### Database (Vitest + PGlite)

| Suite                        | What it checks                                                                                                                                                                       |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `tests/db/schema.test.ts`    | RLS enabled everywhere, profile trigger, constraints, search                                                                                                                         |
| `tests/db/rls.test.ts`       | Anonymous refusal, per-user isolation, same-owner relationships                                                                                                                      |
| `tests/db/graph.test.ts`     | Position upserts, no overwriting another user's layout, reset, cascades on delete                                                                                                    |
| `tests/db/listing.test.ts`   | Note excerpts, tag and collection counts, views respect RLS                                                                                                                          |
| `tests/db/search.test.ts`    | Prefix and stem matches, all words required, archived last, no trashed or other users' notes, control-character highlights, tsquery syntax as text, limits, anon refused             |
| `tests/db/lifecycle.test.ts` | One journal page per day and per user, restore conflicts, trash keeps tags and links until deleted, emptying the trash never touches other users, `note_views` upserts and ownership |

### End-to-end (Playwright, desktop Chromium + Pixel 7)

| Suite                         | What it checks                                                                                                                                                                  |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `tests/e2e/auth.setup.ts`     | Signs in the shared test user                                                                                                                                                   |
| `tests/e2e/auth.spec.ts`      | Redirect to login and back; sign-up with email confirmation; wrong password; sign out; password reset by email; invalid link; profile edit                                      |
| `tests/e2e/home.spec.ts`      | Landing → dashboard; 404 page with a way back                                                                                                                                   |
| `tests/e2e/app-shell.spec.ts` | Sidebar navigation and `aria-current`; `Ctrl+B` collapse persists (desktop); mobile sheet                                                                                       |
| `tests/e2e/notes.spec.ts`     | Autosave and reload; quick capture; tags (add, rename, delete); collections, pinning and moving to the trash; bookmarks without network access (desktop)                        |
| `tests/e2e/graph.spec.ts`     | Fresh user: link from a note page, graph shows notes and links, drag to link, drag to move (saved), remove a link with the keyboard, find and open notes; empty state (desktop) |
| `tests/e2e/lifecycle.spec.ts` | Archive and unarchive; move to trash, undo, restore, delete for good (desktop)                                                                                                  |
| `tests/e2e/search.spec.ts`    | Palette finds a note by a word in its body; search page highlights matches; no matches (desktop)                                                                                |
| `tests/e2e/journal.spec.ts`   | Start and write a page, navigate days, today and the dashboard card, invalid day (desktop)                                                                                      |
| `tests/e2e/discovery.spec.ts` | Tag filter from the tags page; recently viewed; shortcuts, help and the off switch (desktop)                                                                                    |
| `tests/e2e/theme.spec.ts`     | Follows the OS; header menu and settings switch themes; dark applied before hydration                                                                                           |

Desktop-only and mobile-only tests are skipped on the other project on purpose.

## CI

`.github/workflows/ci.yml` runs on every push and pull request to `main`:

1. **quality:** install → lint → typecheck → format check → unit and database tests →
   production build. Needs no services.
2. **e2e** (after quality passes): starts a local Supabase stack with the Supabase CLI
   (auth, REST, gateway and Mailpit only), regenerates `src/types/database.ts` from the
   migrations and typechecks against it (uploaded as the `database-types` artifact; a
   warning appears if it differs from the committed file), then runs Playwright against a
   production build. The HTML report and the auth container logs are kept if it fails.
