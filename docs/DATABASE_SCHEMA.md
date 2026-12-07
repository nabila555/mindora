# Database Schema

> **Status:** implemented in Phase 2 by
> `supabase/migrations/20261207000000_initial_schema.sql`. The migrations are the source of
> truth; this document explains them. Tables that later phases use (notes, tags, …) already
> exist so the security model is designed and tested once.

## Design choice: a single `notes` table

Notes, quick-capture ideas, bookmarks and journal entries share one table with a `kind`
column. Tags, collections, links, search, archive, trash and the graph then work the same
way for every item type, and bookmarks and journal entries can appear in the graph.
Kind-specific columns (`url`, `journal_date`) are nullable and guarded by check constraints.

## Entity relationships

```
auth.users 1─1 profiles
auth.users 1─* notes  *─1 collections
notes      *─* tags   (via note_tags)
notes      *─* notes  (via note_links: source → target)
notes      1─* note_views
notes      1─1 graph_positions
```

Every user-owned table has `user_id uuid not null default auth.uid()` referencing
`auth.users` with `on delete cascade`, so deleting an account removes all of its data.

## Tables

### `profiles`

| Column                  | Type        | Notes                                         |
| ----------------------- | ----------- | --------------------------------------------- |
| id                      | uuid PK     | references `auth.users(id)` on delete cascade |
| display_name            | text        | 1–80 characters after trimming                |
| avatar_url              | text        | nullable; `https://` only, ≤ 2048 characters  |
| timezone                | text        | default `UTC`; must be in `pg_timezone_names` |
| created_at / updated_at | timestamptz | `updated_at` maintained by trigger            |

Created by the `handle_new_user()` trigger on `auth.users` insert. It takes
`display_name` and `timezone` from the sign-up metadata, falling back to the part of the
email before `@` and to `UTC` when they are missing or invalid. The function is
`security definer` with a fixed `search_path`, and no client role may execute it directly.

Clients can read and update their own profile but cannot insert or delete profiles.

### `notes`

| Column                  | Type             | Notes                                                    |
| ----------------------- | ---------------- | -------------------------------------------------------- |
| id                      | uuid PK          | `gen_random_uuid()`                                      |
| user_id                 | uuid             | default `auth.uid()`                                     |
| kind                    | `note_kind` enum | `note`, `idea`, `bookmark`, `journal`                    |
| title                   | text             | ≤ 300 chars, default empty                               |
| content                 | jsonb            | editor document JSON (empty doc by default)              |
| content_text            | text             | plain-text projection for search and previews, ≤ 500 000 |
| url                     | text             | `http(s)://` only, ≤ 2048; required for bookmarks        |
| url_meta                | jsonb            | site name, description, favicon                          |
| journal_date            | date             | set if and only if `kind = 'journal'`                    |
| collection_id           | uuid             | nullable; same-owner FK to `collections`                 |
| is_pinned               | boolean          | default false                                            |
| archived_at             | timestamptz      | null = active                                            |
| deleted_at              | timestamptz      | null = not in trash                                      |
| search_vector           | tsvector         | generated, see below                                     |
| excerpt                 | text             | generated: first 240 characters of content_text          |
| created_at / updated_at | timestamptz      | `updated_at` maintained by trigger                       |

Constraints and indexes:

- `notes_bookmark_has_url`: `kind <> 'bookmark' or url is not null`
- `notes_journal_date_matches_kind`: `(kind = 'journal') = (journal_date is not null)`
- `notes_one_journal_per_day`: unique `(user_id, journal_date)` for journal entries that
  are not in the trash
- `search_vector`: title (English, weight A) + content_text (English, B) + url (`simple`
  configuration, C). GIN index `notes_search_idx`.
- `notes_user_recent_idx` on `(user_id, updated_at desc)` for list views
- Deleting a collection sets `collection_id` to null and keeps the notes
  (`on delete set null (collection_id)`).

### `collections`

| Column                  | Type        | Notes                                          |
| ----------------------- | ----------- | ---------------------------------------------- |
| id                      | uuid PK     |                                                |
| user_id                 | uuid        | default `auth.uid()`                           |
| name                    | text        | 1–80 chars, unique per user (case-insensitive) |
| description             | text        | nullable, ≤ 500                                |
| icon / color            | text        | colour from a fixed palette                    |
| position                | integer     | manual ordering                                |
| created_at / updated_at | timestamptz |                                                |

### `tags`

| Column     | Type        | Notes                                        |
| ---------- | ----------- | -------------------------------------------- |
| id         | uuid PK     |                                              |
| user_id    | uuid        | default `auth.uid()`                         |
| name       | text        | 1–50 chars, unique per user on `lower(name)` |
| color      | text        | nullable, palette-constrained                |
| created_at | timestamptz |                                              |

### `note_tags`

| Column     | Type              | Notes                             |
| ---------- | ----------------- | --------------------------------- |
| note_id    | uuid              | same-owner FK to `notes`, cascade |
| tag_id     | uuid              | same-owner FK to `tags`, cascade  |
| user_id    | uuid              | default `auth.uid()`              |
| created_at | timestamptz       |                                   |
| PK         | (note_id, tag_id) |                                   |

### `note_links`

| Column         | Type        | Notes                             |
| -------------- | ----------- | --------------------------------- |
| id             | uuid PK     |                                   |
| user_id        | uuid        | default `auth.uid()`              |
| source_note_id | uuid        | same-owner FK to `notes`, cascade |
| target_note_id | uuid        | same-owner FK to `notes`, cascade |
| label          | text        | optional, ≤ 80 chars              |
| created_at     | timestamptz |                                   |

Unique `(source_note_id, target_note_id)`; `note_links_not_self` forbids self-links. The
app treats links as undirected: it checks both directions before inserting and removes
both when unlinking.

### `note_views`

| Column    | Type               | Notes                               |
| --------- | ------------------ | ----------------------------------- |
| user_id   | uuid               | default `auth.uid()`                |
| note_id   | uuid               | same-owner FK to `notes`, cascade   |
| viewed_at | timestamptz        |                                     |
| PK        | (user_id, note_id) | upserted on view — one row per note |

### `graph_positions`

| Column     | Type             | Notes                              |
| ---------- | ---------------- | ---------------------------------- |
| note_id    | uuid PK          | same-owner FK to `notes`, cascade  |
| user_id    | uuid             | default `auth.uid()`               |
| x, y       | double precision | saved node layout, bounded to ±10⁶ |
| updated_at | timestamptz      |                                    |

### Views

Both views are `security_invoker = true`, so they run with the caller's rights and RLS on the
underlying tables applies. Only `authenticated` may select from them.

| View                      | Columns                           | Purpose                                     |
| ------------------------- | --------------------------------- | ------------------------------------------- |
| `tags_with_counts`        | tag columns + `note_count`        | Tags page; counts ignore notes in the trash |
| `collections_with_counts` | collection columns + `note_count` | Collections page; same rule                 |

Added in `20261208000000_note_listing.sql`, together with `notes.excerpt`, which lets list
views show a preview without loading every document.

### Functions

Added in `20261209000000_search.sql`. Both are callable by `authenticated` only.

| Function                            | Returns                                                                              | Purpose                                                                                                                                                            |
| ----------------------------------- | ------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `search_query(raw text)`            | `tsquery` or null                                                                    | Prefix query from at most 8 words of letters and digits; anything else in the input is ignored, so it can't inject tsquery syntax                                  |
| `search_notes(query, result_limit)` | id, kind, title, url, url_meta, journal_date, is_archived, updated_at, snippet, rank | `security invoker` full-text search over `search_vector`. No trashed notes; archived notes last; limit clamped to 1–50; snippet marks matches with U+0001 / U+0002 |

The same migration adds partial indexes for the trash (`user_id, deleted_at desc`) and the
archive (`user_id, archived_at desc`).

## Security model

### Row Level Security

RLS is **enabled on every table**, and the `anon` role has no privileges on any of them:
signed-out requests are refused before RLS is even consulted.

Every user-owned table has four policies for the `authenticated` role:

```sql
for select using      ((select auth.uid()) = user_id)
for insert with check ((select auth.uid()) = user_id)
for update using      ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)
for delete using      ((select auth.uid()) = user_id)
```

`profiles` has only select and update policies on `id`. `(select auth.uid())` is used
instead of a bare `auth.uid()` so Postgres evaluates it once per statement, not per row.

### Same-owner relationships

Each user-owned table has `unique (id, user_id)`, and every relationship references that
pair instead of the bare `id`, for example:

```sql
foreign key (note_id, user_id) references public.notes (id, user_id)
```

Because RLS forces `user_id` to be the signed-in user, a row can only point at rows the
same user owns. A user cannot tag another user's note, use their tag, link to their note,
file a note in their collection or record views and positions for it, even with a guessed
UUID. Composite keys enforce this inside Postgres, at no per-row policy cost, unlike
`exists (…)` sub-queries in policies.

### Tests

`tests/db/` applies the migrations to an in-process PostgreSQL (PGlite) with a stub of
Supabase's roles and `auth` functions, then checks the rules as real `anon` and
`authenticated` sessions: isolation for every table, forged `user_id`s, cross-user
relationships, the profile trigger and every constraint. See [TESTING.md](./TESTING.md).

## Types

`src/types/database.ts` follows the format of `supabase gen types typescript`. Regenerate it
from a running local stack with `npm run db:types`. CI regenerates it against the
migrations, typechecks the app against the result and warns if it differs from the
committed file. `src/types/db.ts` has the `Tables<…>` helpers.

## Lifecycle

- **Archive:** sets `archived_at` and unpins; hidden from lists, shown on `/archive`, still
  found by search (ranked last).
- **Trash:** sets `deleted_at` and unpins (soft delete); tags and links are kept, so a
  restore brings everything back. Restoring a journal page fails with a unique violation
  if the day already has a page outside the trash.
- **Permanent delete:** a hard `delete` that only matches notes already in the trash,
  behind a confirmation dialog; cascades to tags, links, views and positions. "Empty
  trash" does the same for every trashed note of the user.
