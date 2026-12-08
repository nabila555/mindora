# API Documentation

Mindora has no public REST API. The application talks to its backend through:

1. **Server Actions** for all mutations (create, update, delete).
2. **Server Components** reading data directly through the Supabase server client.
3. **Route Handlers** only where an HTTP endpoint is unavoidable.

This document describes those internal contracts. It is updated as each phase adds them.

## Conventions

### Server action result type

Server actions never throw for expected failures. They return:

```ts
type ActionResult<T> =
  | { ok: true; data: T }
  | {
      ok: false;
      error: { code: ActionErrorCode; message: string; fieldErrors?: Record<string, string[]> };
    };

type ActionErrorCode = "UNAUTHENTICATED" | "VALIDATION" | "NOT_FOUND" | "CONFLICT" | "INTERNAL";
```

### Every server action

1. Resolves the current user from the session; returns `UNAUTHENTICATED` if there is none.
2. Parses its input with the feature's Zod schema; returns `VALIDATION` with field errors.
3. Calls the feature service. RLS guarantees the user can only touch their own rows.
4. Revalidates the app layout (`revalidateApp()` in `src/lib/revalidate.ts`) so lists, counts
   and the dashboard are fresh. Autosave is the exception: it does not revalidate on every
   keystroke.

Auth actions are the exception to step 1: they run before there is a session.

## Route protection

`src/proxy.ts` runs before every page request (static assets excluded). It refreshes the
Supabase session cookie, verifies the JWT with `auth.getClaims()` and applies
`decideRoute()` from `src/config/routes.ts`:

| Request                                            | Result                                  |
| -------------------------------------------------- | --------------------------------------- |
| Signed out, protected path (app pages, profile)    | `307` to `/login?next=<path and query>` |
| Signed in, `/login`, `/signup`, `/forgot-password` | `307` to `/dashboard`                   |
| Anything else                                      | continues, with refreshed auth cookies  |

Pages check again on the server (`requireUser()` / `getCurrentProfile()`), so the proxy is
not the only line of defence. Every `next` value passes through `safeRedirectPath()`,
which only accepts same-site relative paths.

## Route handlers

### `GET /auth/confirm`

Landing point for links in auth emails. File: `src/app/auth/confirm/route.ts`.

| Query parameter | Meaning                                                                |
| --------------- | ---------------------------------------------------------------------- |
| `token_hash`    | One-time token from our email templates (verified with `verifyOtp`)    |
| `type`          | `email`, `signup`, `recovery`, `invite`, `magiclink` or `email_change` |
| `code`          | PKCE code from Supabase's default templates (`exchangeCodeForSession`) |
| `next`          | Where to go afterwards; same-site paths only, default `/dashboard`     |

On success the user is signed in and redirected to `next`. On failure (expired, reused or
malformed link) the user is sent to `/login?error=link_invalid`, which explains what
happened. Responses carry `Cache-Control: private, no-store`.

## Server actions

All return `ActionResult` and are used with `useActionState`.

### Auth — `src/features/auth/actions.ts`

| Action                 | Input (form fields)                             | Result                                                                                                                    |
| ---------------------- | ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `signIn`               | `email`, `password`, `next?`                    | Redirects to the safe `next` path; `EMAIL_NOT_CONFIRMED` if the email isn't confirmed, otherwise `UNAUTHENTICATED`        |
| `signUp`               | `displayName`, `email`, `password`, `timezone?` | `{ needsEmailConfirmation, email }`; redirects to `/dashboard` if confirmation is off; `CONFLICT` for an existing account |
| `signOut`              | —                                               | Ends the session and redirects to `/login`                                                                                |
| `requestPasswordReset` | `email`                                         | Always `ok` unless rate-limited, so it never reveals whether an account exists                                            |
| `resendConfirmation`   | `email`                                         | Sends a new sign-up confirmation link. Always `ok` unless rate-limited, like `requestPasswordReset`                       |
| `updatePassword`       | `password`, `confirmPassword`                   | `ok`; field error for a reused or weak password. Needs the session from the reset link                                    |

Passwords need 8+ characters (at most 72 bytes) with letters and digits, matching the
Supabase Auth policy in `supabase/config.jsonc`. Supabase error codes are mapped to
messages in `src/features/auth/errors.ts`; raw server messages are never shown.

Email links are built from `siteUrl()` (`src/lib/site-url.ts`): `NEXT_PUBLIC_SITE_URL`, or
on Vercel the production / preview domain when that is unset or localhost. It never uses
the request's Host header, which a client could forge.

### Profile — `src/features/profile/actions.ts`

| Action                | Input                     | Result                                                                                                   |
| --------------------- | ------------------------- | -------------------------------------------------------------------------------------------------------- |
| `updateProfileAction` | `displayName`, `timezone` | `ok` and revalidates the app layout; `VALIDATION` (incl. unsupported time zone), `NOT_FOUND`, `INTERNAL` |

The user comes from the session; any `user_id` in the form is ignored.

### Notes — `src/features/notes/actions.ts`

| Action                    | Input                                            | Result                                                                                        |
| ------------------------- | ------------------------------------------------ | --------------------------------------------------------------------------------------------- |
| `createNoteAction`        | form: `kind?` (`note` / `idea`), `collectionId?` | Creates an empty note and redirects to `/notes/[id]`                                          |
| `saveNoteAction`          | `{ id, title, content }` (editor JSON)           | `{ updatedAt }`. Used by autosave; `VALIDATION` if the document doesn't fit the editor schema |
| `updateNoteAction`        | `{ id, kind?, isPinned?, collectionId? }`        | `ok`; `NOT_FOUND` for a missing note or collection. Only notes and ideas can change type      |
| `addTagToNoteAction`      | `{ noteId, tagId }`                              | `ok`, also when the tag was already there                                                     |
| `removeTagFromNoteAction` | `{ noteId, tagId }`                              | `ok`                                                                                          |
| `addTagByNameAction`      | `{ noteId, name }`                               | The tag (found or created, case-insensitive) after adding it to the note                      |
| `quickCaptureAction`      | form: `text` (≤ 10 000 characters)               | `{ id }` of a new idea whose title is the first line                                          |

#### Lifecycle and recently viewed

| Action                    | Input              | Result                                                                                         |
| ------------------------- | ------------------ | ---------------------------------------------------------------------------------------------- |
| `trashNoteAction`         | `id`               | `ok`; sets `deleted_at` and unpins. `NOT_FOUND` if the note is missing or already in the trash |
| `restoreNoteAction`       | `id`               | `ok`; `CONFLICT` when a journal page for the same day exists outside the trash                 |
| `deleteNoteForeverAction` | `id`               | `ok`; only deletes a note that is in the trash. Tags, links, views and positions go with it    |
| `emptyTrashAction`        | —                  | `{ count }` of notes deleted for good                                                          |
| `setArchivedAction`       | `{ id, archived }` | `ok`; archiving sets `archived_at` and unpins                                                  |
| `recordViewAction`        | `id`               | `ok`; upserts `note_views`. Called from the note page after it renders; not revalidated        |
| `listRecentNotesAction`   | —                  | Up to 5 recently viewed, non-trashed notes as `{ id, kind, title }`, for the command palette   |

Documents are parsed with the editor's own ProseMirror schema on the server
(`src/features/notes/content.ts`): unknown nodes and links other than http(s) and mailto
are rejected, documents are capped at 1 MB, and the plain-text projection used for
previews and search is derived on the server, never taken from the client.

### Tags — `src/features/tags/actions.ts`

| Action            | Input          | Result                                                             |
| ----------------- | -------------- | ------------------------------------------------------------------ |
| `createTagAction` | form: `name`   | `{ id, name }`; `CONFLICT` with a field error for a duplicate name |
| `renameTagAction` | `{ id, name }` | `ok`; `CONFLICT`, `NOT_FOUND`                                      |
| `deleteTagAction` | `{ id }`       | `ok`; removes the tag from every note                              |

Names are trimmed, lose leading `#`, collapse spaces and are at most 50 characters.

### Collections — `src/features/collections/actions.ts`

| Action                   | Input                              | Result                                     |
| ------------------------ | ---------------------------------- | ------------------------------------------ |
| `createCollectionAction` | form: `name`, `description?`       | `{ id }`; `CONFLICT` for a duplicate name  |
| `updateCollectionAction` | form: `id`, `name`, `description?` | `ok`; `CONFLICT`, `NOT_FOUND`              |
| `deleteCollectionAction` | `{ id }`                           | `ok`; its notes stay, without a collection |

### Bookmarks — `src/features/bookmarks/actions.ts`

| Action                  | Input          | Result                                                                      |
| ----------------------- | -------------- | --------------------------------------------------------------------------- |
| `createBookmarkAction`  | form: `url`    | `{ id, detailsFound }`. The link is saved even if its page can't be read    |
| `refreshBookmarkAction` | `{ id, url? }` | `{ detailsFound }`; changes the address if one is given, re-fetches details |

Addresses are normalised (`example.com` → `https://example.com/`) and must be http(s) on the
default port with no user name or password. Page details (title, description, site name,
icon) are fetched on the server by `src/features/bookmarks/metadata.ts`, which:

- resolves the host itself and refuses loopback, private, link-local, CGNAT, multicast and
  other non-public IPv4/IPv6 ranges **at connection time**, so DNS rebinding can't slip
  through;
- follows at most 4 redirects, checking each target the same way;
- gives up after 6 seconds, reads at most 512 KB, and only parses HTML;
- sends no cookies or credentials, and stores only short, cleaned text and an http(s)
  icon URL.

The originally planned `POST /api/bookmarks/metadata` route was not needed: the actions call
the fetcher directly, so there is no public endpoint that could be abused as a proxy.

### Graph and links — `src/features/graph/actions.ts`

| Action                     | Input                                                   | Result                                                                                                                               |
| -------------------------- | ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `linkNotesAction`          | `{ sourceId, targetId }`                                | `{ id }` of the link; an existing link in either direction is returned. `VALIDATION` for a self-link, `NOT_FOUND` for a missing note |
| `unlinkNotesAction`        | `{ sourceId, targetId }`                                | `ok`; removes the link whichever way it was made (already gone counts as success)                                                    |
| `searchLinkTargetsAction`  | `{ noteId, query }`                                     | Up to 8 active notes whose title contains `query` (matched literally), excluding the note itself                                     |
| `saveGraphPositionsAction` | `[{ noteId, x, y }]` (1–500, finite, within ±1 000 000) | `ok`; upserts one row per note (the last position wins). Not revalidated                                                             |
| `resetGraphLayoutAction`   | —                                                       | `ok`; forgets every saved position                                                                                                   |

Note ids are validated as UUIDs before they are used in the PostgREST `or()` filters that
find a link in either direction.

### Search — `src/features/search/actions.ts`

| Action              | Input                                       | Result                                                                                                                                             |
| ------------------- | ------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `searchNotesAction` | `{ query, limit? }` (limit 1–50, default 8) | Results of `search_notes()`: id, kind, title, url, page details, journal date, archived flag, updated time and a snippet. Empty for an empty query |

The query is trimmed and cut to 200 characters. The `/search?q=` page calls the same
service with a limit of 50.

### Journal — `src/features/journal/actions.ts`

| Action                    | Input                                  | Result                                                                                  |
| ------------------------- | -------------------------------------- | --------------------------------------------------------------------------------------- |
| `startJournalEntryAction` | form: `date` (`YYYY-MM-DD`, 1900–2100) | Creates the day's page, or reuses the existing one, then redirects to `/journal/[date]` |

### `search_notes(query text, result_limit integer default 20)`

A SQL function, callable by `authenticated` only. It runs as the caller, so RLS on
`notes` applies. `search_query()` turns the text into a prefix tsquery from at most 8
words of letters and digits. Results exclude trashed notes, rank archived notes last, and
carry a `ts_headline` snippet with matches between U+0001 and U+0002.

## Client-side persistence

Only UI preferences are kept outside the database: the theme and whether single-key
shortcuts are on (`localStorage`), and the sidebar state (a cookie). The Supabase session lives in HTTP cookies managed by
`@supabase/ssr`. No user content is stored outside the database.

## Planned

Phase 6 adds no new API surface; it covers quality assurance and release.
