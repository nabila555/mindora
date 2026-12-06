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
  │                        (auth callback, bookmark metadata fetch)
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
| Rich text        | Tiptap (ProseMirror) — Phase 3                       | Mature, headless, stores JSON.                                       |
| Graph            | @xyflow/react — Phase 4                              | Pan, zoom, drag and custom nodes out of the box.                     |
| Testing          | Vitest + RTL (unit/integration), Playwright (E2E)    | Fast unit loop; real-browser E2E.                                    |
| Package manager  | npm                                                  | Available everywhere; lockfile committed.                            |

## Layering

```
app/ (routes, layouts)                 ← composes features, no business logic
  └─ features/<name>/components        ← UI, receives data via props
       └─ features/<name>/actions.ts   ("use server") auth check + Zod parse + call service
            └─ features/<name>/service.ts   business logic, typed queries
                 └─ lib/supabase/*          client factories (server / browser / proxy)
```

Rules:

- Components never call Supabase directly to write data.
- Every server action re-validates input with Zod and resolves the user from the session.
- A `user_id` is never trusted from the client; it comes from `auth.uid()` / the session.
- The Supabase **secret / service-role key is not used by application code**. All queries
  run as the signed-in user, so RLS always applies.
- Database types are generated from the schema into `src/types/database.ts`.

## Folder structure

```
src/
  app/
    (marketing)/        public landing                        – Phase 1
    (auth)/             login, signup, auth callback          – Phase 2
    (app)/              protected application routes          – Phase 1+
    layout.tsx, page.tsx, globals.css
  components/
    ui/                 shadcn/ui primitives (generated, owned)
    layout/             sidebar, mobile nav, header, theme toggle
    shared/             empty states, skeletons, confirm dialog, error UI
  config/               site metadata and static configuration
  features/<feature>/   components/, actions.ts, service.ts, schemas.ts, types.ts
  hooks/                shared React hooks
  lib/                  env validation, utilities, Supabase clients
  types/                shared and generated types
supabase/
  migrations/           SQL migrations (source of truth for the schema)  – Phase 2
  seed.sql              local development seed data                      – Phase 2
tests/
  unit/ integration/    Vitest
  e2e/                  Playwright
docs/                   project documentation
```

Co-located unit tests (`*.test.ts(x)` next to the source file) are also allowed.

## Rendering and caching

`cacheComponents` is enabled (Next.js 16). Pages are static by default; user-specific
pages read cookies and therefore render dynamically per request. Mutations revalidate the
affected paths or cache tags after writing.

## Environment configuration

Validated at runtime by `src/lib/env.ts` (Zod). See `.env.example`. Only `NEXT_PUBLIC_*`
values reach the browser. The Supabase publishable key is designed to be public and is safe
only because RLS is enforced on every table.

## Error handling

- Server actions return a typed result (`{ ok: true, data } | { ok: false, error }`) for
  expected failures (validation, not found) instead of throwing.
- Unexpected errors are caught by route-level `error.tsx` boundaries.
- User-facing errors appear as toasts or inline messages; details are logged server-side.
