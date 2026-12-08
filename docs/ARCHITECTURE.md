# Architecture

## Overview

```
Browser
  │
  ▼
Next.js 16 App Router (deployed on Vercel)
  ├─ Server Components   – read data with the per-request Supabase server client
  ├─ Server Actions      – all mutations: Zod validation → service layer → Supabase
  ├─ Route Handlers      – only where an HTTP endpoint is required
  │                        (auth email links, bookmark metadata fetch)
  ├─ Proxy (proxy.ts)    – refreshes the auth session cookie, guards protected routes
  └─ Client Components   – interactive islands: editor, graph, command palette, theme
  │
  ▼
Supabase
  ├─ Auth                – email/password sessions (cookies via @supabase/ssr)
  └─ PostgreSQL          – data, full-text search, Row Level Security
```

## Key decisions

| Decision         | Choice                                               | Rationale                                                            |
| ---------------- | ---------------------------------------------------- | -------------------------------------------------------------------- |
| Framework        | Next.js 16 App Router, React 19                      | Server Components and Server Actions keep data access on the server. |
| Language         | TypeScript strict (+ `noUncheckedIndexedAccess`)     | Catch errors at compile time.                                        |
| Styling          | Tailwind CSS 4 + shadcn/ui (Radix base, Nova preset) | Owned, accessible components; CSS-variable theming.                  |
| Icons            | lucide-react                                         | Consistent, tree-shakeable.                                          |
| Backend          | Supabase (Postgres + Auth)                           | Managed Postgres with RLS as the security boundary.                  |
| Auth integration | `@supabase/ssr`                                      | Cookie sessions usable in Server Components, Actions and Proxy.      |
| Validation       | Zod 4                                                | One schema shared by forms and server actions.                       |
| Rich text        | Tiptap 3 (ProseMirror)                               | Mature, headless, stores JSON.                                       |
| Graph            | @xyflow/react 13                                     | Pan, zoom, drag and custom nodes out of the box.                     |
| Testing          | Vitest + RTL (unit/integration), Playwright (E2E)    | Fast unit loop; real-browser E2E.                                    |
| Package manager  | npm                                                  | Available everywhere; lockfile committed.                            |

## Layering

```
app/ (routes, layouts)                 ← composes features, no business logic
  └─ features/<name>/components        ← UI, receives data via props
       └─ features/<name>/actions.ts   ("use server") auth check + Zod parse + call service
            └─ features/<name>/service.ts   business logic, typed queries
                 └─ lib/supabase/*          client factories (server, proxy)
```

Rules:

- Components never call Supabase directly to write data.
- Every server action re-validates input with Zod and resolves the user from the session.
- A `user_id` is never trusted from the client; it comes from `auth.uid()` / the session.
- The Supabase **secret / service-role key is not used by application code**. All queries
  run as the signed-in user, so RLS always applies.
- Database types live in `src/types/database.ts` in the `supabase gen types` format;
  `npm run db:types` regenerates them and CI checks them against the migrations.
- There is no browser Supabase client yet: nothing in the browser talks to Supabase
  directly. One will be added when a feature needs it, using the publishable key only.

## Folder structure

```
src/
  app/
    (marketing)/        public landing page
    (auth)/             login, signup, forgot / reset password
    auth/confirm/       route handler for links in auth emails
    (app)/              app shell layout and application routes
    layout.tsx          root: fonts, theme script, providers, toaster
    not-found.tsx, global-error.tsx, globals.css
  components/
    ui/                 shadcn/ui primitives (generated, owned)
    layout/             app sidebar, header, brand, page header/container
    shared/             empty / error states, skeletons, confirm dialog
    theme/              theme provider, toggle, settings picker
    dashboard/          dashboard sections
  config/               site metadata and navigation
  features/<feature>/   components/, actions.ts, service.ts, schemas.ts, types.ts
  hooks/                shared React hooks
  lib/                  env validation, utilities, Supabase clients
  types/                shared and generated types
supabase/
  config.jsonc          local stack and auth settings (password policy, redirect URLs)
  migrations/           SQL migrations (source of truth for the schema)
  templates/            auth email templates
  seed.sql              local development seed data
tests/
  unit/ integration/    Vitest (jsdom)
  db/                   Vitest + PGlite: migrations and RLS
  e2e/                  Playwright (+ local Supabase)
docs/                   project documentation
```

Co-located unit tests (`*.test.ts(x)` next to the source file) are also allowed.

## Rendering and caching

`cacheComponents` is enabled (Next.js 16). Pages are static by default; user-specific
pages read cookies and therefore render dynamically per request. Mutations revalidate the
affected paths or cache tags after writing.

The `(app)` layout reads the sidebar cookie inside a `<Suspense>` boundary. The routes are
therefore partially prerendered: a static skeleton of the shell is served instantly and the
real shell streams in. The same boundary loads the signed-in user's profile for the user
menu, and redirects to login if there is no session.

## Notes and the editor

- **Editor:** Tiptap 3 (`src/features/notes/components/note-editor.tsx`). The extension list
  lives in `src/features/notes/content.ts`, which is shared with the server so documents are
  validated against exactly the schema the editor uses.
- **Autosave:** `useAutosave` (`src/features/notes/hooks/use-autosave.ts`) debounces changes
  (800 ms), sends one save at a time and always the latest value, keeps unsaved changes on
  failure, flushes on `Ctrl/⌘+S` and on unmount, and warns before the page is closed with
  unsaved changes. Last write wins between tabs.
- **Revalidation:** autosave doesn't revalidate (it would re-render every list on every
  keystroke); other mutations call `revalidateApp()`, and lists pick up autosaved edits
  on the next navigation.
- **Optimistic UI:** tags, pinning, type and collection changes use `useOptimistic` with
  `useTransition` and roll back with a toast on failure.
- **Bookmark metadata** is fetched server-side by a hardened fetcher, described in
  [API_DOCUMENTATION.md](./API_DOCUMENTATION.md).

## Knowledge graph

- **Data:** `loadGraph()` (`src/features/graph/service.ts`) reads the 500 most recently
  edited active notes, the links between them and their saved positions. Links are stored
  with a direction but shown and managed as undirected: one edge per pair, and linking two
  notes that are already linked either way returns the existing link.
- **Layout:** notes without a saved position are placed by `layoutGraph()`
  (`src/features/graph/layout.ts`), a small deterministic force layout that never moves
  saved positions. The positions it chooses are saved once, so the graph stays put as notes
  are added. Dragged positions are saved in batches 500 ms after the last drag.
- **Rendering:** `GraphView` is a client component around React Flow with a custom note
  node and a floating edge that meets each card at its border. React Flow's CSS variables
  are mapped to the app's tokens in `globals.css`, so it follows light and dark themes.
  Props passed to `<ReactFlow>` are kept referentially stable (module constants or
  `useCallback`), because React Flow re-syncs props whose identity changes.
- **Keyboard and screen readers:** notes and links are focusable; Enter selects, arrow keys
  move a note, Delete removes a selected link. A "Find a note" list centres any note and a
  panel offers "Open note". The note page's "Linked notes" section does everything without
  the graph.

## Search, journal and lifecycle

- **Search:** `search_notes()` does ranking and snippets in Postgres; `searchNotes()`
  (`src/features/search/service.ts`) calls it with `rpc`. The `/search` page is a plain
  GET form rendered on the server. The command palette (`cmdk`, its own filtering off)
  asks `searchNotesAction` 150 ms after the last keystroke and ignores stale answers.
  Snippets are split on U+0001 / U+0002 by `splitHighlights()` and rendered as `<mark>`
  elements, so no HTML from the database is ever rendered.
- **Lifecycle:** every list shows active notes (`deleted_at` and `archived_at` null)
  unless `listNotes()` is asked for `archived` or `trashed`. The note page loads
  archived notes (with a banner) but not trashed ones. Deleting for good only works on
  notes already in the trash.
- **Journal:** `/journal` renders today in the profile's time zone; `/journal/[date]` any
  valid day. A page is created on demand by `startJournalEntryAction`; the database's
  unique index keeps it to one per day, and a race returns the existing page.
- **Recently viewed:** a tiny client component on the note and journal pages calls
  `recordViewAction` after render (an upsert on `note_views`).
- **App events and shortcuts:** `src/lib/app-events.ts` lets the palette, header and
  shortcuts open the palette, quick capture or the shortcut help without sharing state.
  `KeyboardShortcuts` maps single keys through the pure `resolveKey()` and ignores keys
  typed into fields or pressed while a dialog is open. `Ctrl/⌘+K` belongs to the palette.

## Design system

- **Tokens** live in `src/app/globals.css` as CSS variables, with a `:root` (light) and a
  `.dark` set. The palette is a cool neutral scale plus one brand accent (indigo), used
  sparingly for the logo, focus rings and highlights. `success` and `warning` are reserved
  for status.
- **Components** come from shadcn/ui (Radix + Nova preset), added with the CLI and owned
  in `src/components/ui`. App-level building blocks (`EmptyState`, `ErrorState`,
  `ConfirmDialog`, skeletons, `PageHeader`) live in `src/components/shared` and
  `src/components/layout`.
- **Motion** is limited to state transitions. `prefers-reduced-motion` disables it.

## Theming

A small first-party system in `src/lib/theme.ts` and `src/components/theme/`. It follows
the Next.js "preventing flash before hydration" guide and replaces `next-themes`.

1. An inline script in `<head>` reads `localStorage.theme` (`light` / `dark` / `system`)
   and sets the `.dark` class and `color-scheme` on `<html>` before first paint.
2. `ThemeProvider` reads the same value through `useSyncExternalStore`. It follows OS
   changes through `matchMedia` and other tabs through the `storage` event.
3. `<html suppressHydrationWarning>` accepts the class the script set.

## App shell and navigation

- Navigation is defined once in `src/config/navigation.ts`. The sidebar, the header title,
  the command palette and the page headers all read from it. `utilityNav` holds pages that
  are reached from the header rather than the sidebar (Search).
- The sidebar (shadcn `Sidebar`, `inset` variant, collapsible to icons) stores its state in
  the `sidebar_state` cookie. The server reads that cookie, so a reload renders the right
  state without a jump. Below `md` it becomes a sheet that closes after navigating.
- Constants needed on both server and client (such as the cookie name) live in plain
  modules (`src/lib/sidebar.ts`). A value exported from a `"use client"` module is a
  client reference on the server, not the value itself.

## Authentication

Email and password accounts through Supabase Auth, with sessions in HTTP cookies managed
by `@supabase/ssr`.

- **Clients.** `lib/supabase/server.ts` creates a per-request client for Server
  Components, Server Actions and Route Handlers (`server-only`). `lib/supabase/proxy.ts`
  creates one for the proxy, which is the place that refreshes session cookies.
- **Verifying the user.** Code that needs the user calls `getCurrentUser()` /
  `requireUser()` (`features/auth/session.ts`), which use `auth.getClaims()` to verify
  the JWT. Cookie contents are never trusted on their own.
- **Route protection** happens twice: `src/proxy.ts` redirects signed-out visitors away
  from protected paths (listed in `src/config/routes.ts`) and signed-in users away from
  the sign-in pages; the `(app)` layout and pages check again on the server.
- **Email links** (sign-up confirmation, password reset) point at `/auth/confirm` with a
  `token_hash`, which works even if the link is opened in another browser. The PKCE
  `code` flow is supported as a fallback for Supabase's default templates. The link's
  origin comes from `siteUrl()` (`lib/site-url.ts`), never from the request's Host
  header; Supabase only honours it if it is in the project's Redirect URLs, and otherwise
  falls back to its Site URL.
- **Resending confirmation.** `resendConfirmation` sends a new sign-up link. It is
  offered on the sign-up success screen, on sign-in when the email isn't confirmed, and
  at `/resend-confirmation`. Like password reset it reports only rate limits, so it never
  reveals whether an account exists; the button waits 60 seconds between sends.
- **Sign-up** sends the display name and time zone as user metadata; a database trigger
  creates the profile from it. Email confirmation is required.
- **Open redirects** are prevented: every `next` parameter goes through
  `safeRedirectPath()`.
- **Forms** use `useActionState` with server actions returning `ActionResult`. Field
  values are controlled so they survive React 19's form reset; password fields are not.

## Environment configuration

Validated at runtime by `src/lib/env.ts` (Zod). See `.env.example`. Only `NEXT_PUBLIC_*`
values reach the browser. The Supabase publishable key is designed to be public and is safe
only because RLS is enforced on every table.

## Error handling

- Server actions return a typed result (`{ ok: true, data } | { ok: false, error }`) for
  expected failures (validation, not found) instead of throwing.
- Unexpected errors are caught by route-level `error.tsx` boundaries.
- User-facing errors appear as toasts or inline messages; details are logged server-side.
