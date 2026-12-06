# Database Schema

> **Status:** designed in Phase 0, implemented as migrations in **Phase 2**. This document
> is the reference; once they exist, the migrations in `supabase/migrations/` are the
> source of truth.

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

## Tables

### `profiles`

| Column                  | Type        | Notes                                         |
| ----------------------- | ----------- | --------------------------------------------- |
| id                      | uuid PK     | references `auth.users(id)` on delete cascade |
| display_name            | text        | 1–80 chars                                    |
| avatar_url              | text        | nullable                                      |
| timezone                | text        | default `UTC`; used to compute journal dates  |
| created_at / updated_at | timestamptz |                                               |

Created automatically by a trigger on `auth.users` insert.

### `notes`

| Column                  | Type             | Notes                                                    |
| ----------------------- | ---------------- | -------------------------------------------------------- |
| id                      | uuid PK          | `gen_random_uuid()`                                      |
| user_id                 | uuid             | FK `auth.users`, default `auth.uid()`                    |
| kind                    | `note_kind` enum | `note`, `idea`, `bookmark`, `journal`                    |
| title                   | text             | ≤ 300 chars, default empty                               |
| content                 | jsonb            | Tiptap document JSON                                     |
| content_text            | text             | plain-text projection for search and previews            |
| url                     | text             | required when `kind = bookmark`                          |
| url_meta                | jsonb            | site name, description, favicon                          |
| journal_date            | date             | required when `kind = journal`                           |
| collection_id           | uuid             | nullable FK `collections`, on delete set null            |
| is_pinned               | boolean          | default false                                            |
| archived_at             | timestamptz      | null = active                                            |
| deleted_at              | timestamptz      | null = not in trash                                      |
| search_vector           | tsvector         | generated: title (weight A) + content_text (B) + url (C) |
| created_at / updated_at | timestamptz      | `updated_at` maintained by trigger                       |

Constraints and indexes:

- `check (kind <> 'bookmark' or url is not null)`
- `check (kind <> 'journal' or journal_date is not null)`
- unique `(user_id, journal_date)` where `kind = 'journal' and deleted_at is null`
- GIN index on `search_vector`
- btree `(user_id, updated_at desc)` for list views

### `collections`

| Column                  | Type        | Notes                                          |
| ----------------------- | ----------- | ---------------------------------------------- |
| id                      | uuid PK     |                                                |
| user_id                 | uuid        | FK `auth.users`                                |
| name                    | text        | 1–80 chars, unique per user (case-insensitive) |
| description             | text        | nullable                                       |
| icon / color            | text        | constrained to a known palette                 |
| position                | integer     | manual ordering                                |
| created_at / updated_at | timestamptz |                                                |

### `tags`

| Column     | Type        | Notes                                        |
| ---------- | ----------- | -------------------------------------------- |
| id         | uuid PK     |                                              |
| user_id    | uuid        |                                              |
| name       | text        | 1–50 chars, unique per user on `lower(name)` |
| color      | text        | nullable, palette-constrained                |
| created_at | timestamptz |                                              |

### `note_tags`

| Column  | Type              | Notes                        |
| ------- | ----------------- | ---------------------------- |
| note_id | uuid              | FK `notes` on delete cascade |
| tag_id  | uuid              | FK `tags` on delete cascade  |
| user_id | uuid              | denormalised for RLS         |
| PK      | (note_id, tag_id) |                              |

### `note_links`

| Column         | Type        | Notes                        |
| -------------- | ----------- | ---------------------------- |
| id             | uuid PK     |                              |
| user_id        | uuid        |                              |
| source_note_id | uuid        | FK `notes` on delete cascade |
| target_note_id | uuid        | FK `notes` on delete cascade |
| label          | text        | optional, ≤ 80 chars         |
| created_at     | timestamptz |                              |

Unique `(source_note_id, target_note_id)`; `check (source_note_id <> target_note_id)`.

### `note_views`

| Column    | Type               | Notes                               |
| --------- | ------------------ | ----------------------------------- |
| user_id   | uuid               |                                     |
| note_id   | uuid               | FK `notes` on delete cascade        |
| viewed_at | timestamptz        |                                     |
| PK        | (user_id, note_id) | upserted on view — one row per note |

### `graph_positions`

| Column     | Type             | Notes                        |
| ---------- | ---------------- | ---------------------------- |
| note_id    | uuid PK          | FK `notes` on delete cascade |
| user_id    | uuid             |                              |
| x, y       | double precision | saved node layout            |
| updated_at | timestamptz      |                              |

## Row Level Security

RLS is **enabled on every table**. Baseline policies per table:

```sql
-- select / update / delete
using ((select auth.uid()) = user_id)
-- insert / update
with check ((select auth.uid()) = user_id)
```

(`profiles` uses `id` in place of `user_id`.)

Join and relationship tables also verify ownership of the rows they reference, so a user
cannot attach a tag to another user's note or link to a note they do not own, even by
guessing UUIDs:

```sql
with check (
  (select auth.uid()) = user_id
  and exists (select 1 from notes n where n.id = note_id and n.user_id = (select auth.uid()))
  and exists (select 1 from tags  t where t.id = tag_id  and t.user_id = (select auth.uid()))
)
```

`(select auth.uid())` is used instead of a bare `auth.uid()` so Postgres evaluates it once
per statement rather than per row. RLS policies will be covered by integration tests.

## Lifecycle

- **Archive:** sets `archived_at`; hidden from default views, findable through a filter.
- **Trash:** sets `deleted_at` (soft delete); restorable.
- **Permanent delete:** hard `delete` behind a confirmation dialog; cascades to join rows.
