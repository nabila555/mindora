# CLAUDE.md

Guidance for Claude Code (and other AI agents) working in this repository.

@AGENTS.md

## Project

**Second Brain** — a personal knowledge management app (notes, quick capture, bookmarks,
tags, collections, knowledge graph, journal, search). Read `docs/ARCHITECTURE.md` and
`docs/DATABASE_SCHEMA.md` before changing structure or data access.

## Phase control (mandatory)

Development follows the phases in `docs/DEVELOPMENT_PLAN.md`. Work on **one phase at a
time** and do not start the next phase without explicit approval from the project owner.
Do not build features that belong to a later phase.

## Stack

Next.js 16 App Router · React 19 · TypeScript strict · Tailwind CSS 4 · shadcn/ui (Radix,
Nova preset) · lucide-react · Supabase (Postgres, Auth, RLS) · Zod 4 · Vitest + RTL ·
Playwright · npm.

Next.js 16 differs from older versions (e.g. `proxy.ts` replaces `middleware.ts`,
`cacheComponents` is on). Check `node_modules/next/dist/docs/` before using an API.

## Commands

```bash
npm run dev          # dev server
npm run lint         # ESLint
npm run typecheck    # next typegen && tsc --noEmit
npm run format       # Prettier
npm test             # Vitest: unit + database (PGlite) tests, no services needed
npm run test:e2e     # Playwright; needs `npm run db:start` (Docker) and env, see docs/TESTING.md
npm run db:types     # regenerate src/types/database.ts from the local stack
npm run build        # production build
npm run check        # all of the above in CI order
```

## Code rules

- TypeScript strict; never use `any` (lint error). Prefer `unknown` + narrowing.
- Keep components small. UI in `features/<name>/components`, mutations in
  `features/<name>/actions.ts` (`"use server"`), logic in `service.ts`, Zod in `schemas.ts`.
- Server Components by default; add `"use client"` only for interactivity.
- Validate every server action input with Zod on the server and resolve the user from the
  session. Never trust a client-supplied `user_id`.
- Never use the Supabase service-role / secret key in application code. RLS must protect
  every table.
- No fake functionality: every button must do something real. No `localStorage` in place of
  the database.
- Every data view needs loading, empty and error states.
- Accessibility: semantic HTML, labelled controls, visible focus, keyboard support.
- Add shadcn components with `npx shadcn@latest add <name>`; do not hand-copy them. The
  generated Sonner wrapper imports `next-themes`. Point it at
  `@/components/theme/theme-provider` instead, because this project has its own theme system.
- Use `cn()` from `@/lib/utils` for conditional classes.
- Navigation lives in `src/config/navigation.ts`. Add routes there, not in components.
- Use `EmptyState`, `ErrorState`, `ConfirmDialog` and the skeletons from
  `src/components/shared` rather than building one-off versions.
- Never import a constant from a `"use client"` module into server code: on the server it
  is a client reference, not the value. Put shared constants in a plain module (see
  `src/lib/sidebar.ts`).
- With `cacheComponents`, runtime APIs (`cookies()`, `headers()`, `new Date()`) must sit
  inside a `<Suspense>` boundary or a dynamic component.
- Get the user with `getCurrentUser()` / `requireUser()` from `@/features/auth/session`
  (JWT-verified via `getClaims()`). Protected route prefixes live in `src/config/routes.ts`;
  pass every `next` redirect through `safeRedirectPath()`.
- Server actions return `ActionResult` (`@/lib/action-result`) and never throw for expected
  failures. Forms use `useActionState` and the components in `src/components/forms`.
- After a mutation call `revalidateApp()` (`@/lib/revalidate`). Autosave deliberately
  doesn't. Map Postgres errors with `pgCode()` / `PG` from `@/lib/supabase/errors`.
- Note documents are validated on the server with `parseEditorDoc()` against the editor's
  own extensions (`features/notes/content.ts`). Add editor extensions there, not in the
  component.
- Never `fetch()` a user-supplied URL on the server directly; use the bookmark fetcher
  (`features/bookmarks/metadata.ts`), which blocks private addresses.
- React Flow is v13: change handlers receive a changeset (`changes.applyTo(nodes)`), and
  the CSS import is `@xyflow/react/style.css`. Keep every prop passed to `<ReactFlow>`
  referentially stable (module constants or `useCallback`). Theme it through the `--xy-*`
  variables in `globals.css`, not its own colour mode.
- Notes are never hard-deleted from the UI except from the trash: use `trashNote()` /
  `restoreNote()`, and `deleteNoteForever()` only matches notes already trashed. Lists
  go through `listNotes()` with a `status`, so archived and trashed notes stay out.
- Search snippets carry U+0001 / U+0002 match markers. Render them with
  `HighlightedText` (`features/search`), never as HTML.
- Open the palette, quick capture or the shortcut help from anywhere with
  `emitAppEvent()` (`@/lib/app-events`); don't lift that state into layouts. New
  single-key shortcuts go through `resolveKey()` in `features/shortcuts/shortcuts.ts`.
- Schema changes go in a new file in `supabase/migrations/`, with RLS for any new table,
  tests in `tests/db/`, and updated `src/types/database.ts` (`npm run db:types`).
- Use only the design tokens in `globals.css` (e.g. `bg-brand-subtle`, `text-muted-foreground`).
  Don't add raw hex colours.

## Security

- Never commit `.env*` files except `.env.example`. Never hardcode credentials.
- Only `NEXT_PUBLIC_*` variables may reach the browser; never put secrets in them.

## Git workflow

- Conventional commits: `feat:`, `fix:`, `docs:`, `refactor:`, `test:`, `chore:`.
- Before each phase commit: lint, typecheck, tests, build, update README / CHANGELOG / docs,
  review the diff, scan for secrets, stage only intended files.
- Never force push. Verify that a push succeeded before reporting it.
