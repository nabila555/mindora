-- Second Brain: initial schema
-- ---------------------------------------------------------------------------
-- Every user-owned table carries user_id and has Row Level Security enabled.
-- Relationships between user-owned rows use composite foreign keys on
-- (id, user_id), so rows can only ever reference rows of the same owner.
-- ---------------------------------------------------------------------------

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------

create type public.note_kind as enum ('note', 'idea', 'bookmark', 'journal');

create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create function public.is_valid_timezone(tz text)
returns boolean
language sql
stable
set search_path = ''
as $$
  select exists (select 1 from pg_catalog.pg_timezone_names where name = tz);
$$;

-- ---------------------------------------------------------------------------
-- profiles
-- ---------------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(trim(display_name)) between 1 and 80),
  avatar_url text check (avatar_url is null or (avatar_url ~* '^https://' and char_length(avatar_url) <= 2048)),
  timezone text not null default 'UTC' check (public.is_valid_timezone(timezone)),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.profiles is 'Public profile data for each auth user. One row per user, created by trigger.';

create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

-- Create a profile whenever a user signs up. Display name and timezone come from
-- sign-up metadata when present and valid.
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  requested_name text := nullif(trim(new.raw_user_meta_data ->> 'display_name'), '');
  requested_tz text := new.raw_user_meta_data ->> 'timezone';
begin
  insert into public.profiles (id, display_name, timezone)
  values (
    new.id,
    left(coalesce(requested_name, nullif(split_part(new.email, '@', 1), ''), 'Thinker'), 80),
    case when requested_tz is not null and public.is_valid_timezone(requested_tz) then requested_tz else 'UTC' end
  );
  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- collections
-- ---------------------------------------------------------------------------

create table public.collections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 80),
  description text check (description is null or char_length(description) <= 500),
  icon text check (icon is null or char_length(icon) <= 40),
  color text check (color is null or color in ('gray', 'red', 'orange', 'amber', 'green', 'teal', 'blue', 'indigo', 'violet', 'pink')),
  position integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id)
);

create unique index collections_user_name_key on public.collections (user_id, lower(name));

create trigger collections_set_updated_at
before update on public.collections
for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- tags
-- ---------------------------------------------------------------------------

create table public.tags (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 50),
  color text check (color is null or color in ('gray', 'red', 'orange', 'amber', 'green', 'teal', 'blue', 'indigo', 'violet', 'pink')),
  created_at timestamptz not null default now(),
  unique (id, user_id)
);

create unique index tags_user_name_key on public.tags (user_id, lower(name));

-- ---------------------------------------------------------------------------
-- notes (notes, quick-capture ideas, bookmarks and journal entries)
-- ---------------------------------------------------------------------------

create table public.notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind public.note_kind not null default 'note',
  title text not null default '' check (char_length(title) <= 300),
  content jsonb not null default '{"type": "doc", "content": []}'::jsonb,
  content_text text not null default '' check (char_length(content_text) <= 500000),
  url text check (url is null or (url ~* '^https?://' and char_length(url) <= 2048)),
  url_meta jsonb,
  journal_date date,
  collection_id uuid,
  is_pinned boolean not null default false,
  archived_at timestamptz,
  deleted_at timestamptz,
  search_vector tsvector generated always as (
    setweight(to_tsvector('english'::regconfig, coalesce(title, '')), 'A')
    || setweight(to_tsvector('english'::regconfig, coalesce(content_text, '')), 'B')
    || setweight(to_tsvector('simple'::regconfig, coalesce(url, '')), 'C')
  ) stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id),
  constraint notes_bookmark_has_url check (kind <> 'bookmark' or url is not null),
  constraint notes_journal_date_matches_kind check ((kind = 'journal') = (journal_date is not null)),
  constraint notes_collection_same_owner foreign key (collection_id, user_id)
    references public.collections (id, user_id) on delete set null (collection_id)
);

create unique index notes_one_journal_per_day on public.notes (user_id, journal_date)
  where kind = 'journal' and deleted_at is null;
create index notes_user_recent_idx on public.notes (user_id, updated_at desc)
  where deleted_at is null;
create index notes_collection_idx on public.notes (collection_id) where collection_id is not null;
create index notes_search_idx on public.notes using gin (search_vector);

create trigger notes_set_updated_at
before update on public.notes
for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- note_tags
-- ---------------------------------------------------------------------------

create table public.note_tags (
  note_id uuid not null,
  tag_id uuid not null,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (note_id, tag_id),
  foreign key (note_id, user_id) references public.notes (id, user_id) on delete cascade,
  foreign key (tag_id, user_id) references public.tags (id, user_id) on delete cascade
);

create index note_tags_tag_idx on public.note_tags (tag_id);

-- ---------------------------------------------------------------------------
-- note_links (directed: source → target)
-- ---------------------------------------------------------------------------

create table public.note_links (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  source_note_id uuid not null,
  target_note_id uuid not null,
  label text check (label is null or char_length(label) <= 80),
  created_at timestamptz not null default now(),
  unique (source_note_id, target_note_id),
  constraint note_links_not_self check (source_note_id <> target_note_id),
  foreign key (source_note_id, user_id) references public.notes (id, user_id) on delete cascade,
  foreign key (target_note_id, user_id) references public.notes (id, user_id) on delete cascade
);

create index note_links_target_idx on public.note_links (target_note_id);

-- ---------------------------------------------------------------------------
-- note_views (recently viewed; one row per user and note)
-- ---------------------------------------------------------------------------

create table public.note_views (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  note_id uuid not null,
  viewed_at timestamptz not null default now(),
  primary key (user_id, note_id),
  foreign key (note_id, user_id) references public.notes (id, user_id) on delete cascade
);

create index note_views_recent_idx on public.note_views (user_id, viewed_at desc);

-- ---------------------------------------------------------------------------
-- graph_positions (saved node layout)
-- ---------------------------------------------------------------------------

create table public.graph_positions (
  note_id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  x double precision not null check (x between -1000000 and 1000000),
  y double precision not null check (y between -1000000 and 1000000),
  updated_at timestamptz not null default now(),
  foreign key (note_id, user_id) references public.notes (id, user_id) on delete cascade
);

create trigger graph_positions_set_updated_at
before update on public.graph_positions
for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
-- Signed-out visitors (anon) get no table access at all. Signed-in users can
-- only see and change rows they own.

alter table public.profiles enable row level security;
alter table public.collections enable row level security;
alter table public.tags enable row level security;
alter table public.notes enable row level security;
alter table public.note_tags enable row level security;
alter table public.note_links enable row level security;
alter table public.note_views enable row level security;
alter table public.graph_positions enable row level security;

revoke all on public.profiles, public.collections, public.tags, public.notes, public.note_tags,
  public.note_links, public.note_views, public.graph_positions from anon;

-- profiles: read and update your own row. Rows are created by trigger and
-- removed with the auth user, so no insert or delete for clients.
revoke insert, delete on public.profiles from authenticated;

create policy "profiles: select own" on public.profiles
  for select to authenticated using ((select auth.uid()) = id);
create policy "profiles: update own" on public.profiles
  for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- Owner-only CRUD for every other table.
do $$
declare
  t text;
begin
  foreach t in array array[
    'collections', 'tags', 'notes', 'note_tags', 'note_links', 'note_views', 'graph_positions'
  ]
  loop
    execute format(
      'create policy "%1$s: select own" on public.%1$I for select to authenticated using ((select auth.uid()) = user_id)', t);
    execute format(
      'create policy "%1$s: insert own" on public.%1$I for insert to authenticated with check ((select auth.uid()) = user_id)', t);
    execute format(
      'create policy "%1$s: update own" on public.%1$I for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t);
    execute format(
      'create policy "%1$s: delete own" on public.%1$I for delete to authenticated using ((select auth.uid()) = user_id)', t);
  end loop;
end;
$$;
