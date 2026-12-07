-- Phase 5: full-text search.
--
-- search_notes() ranks the signed-in user's notes against a query and returns a
-- highlighted snippet. It runs with the caller's rights (security invoker), so
-- RLS on notes applies exactly as for a plain select.

-- Turns free text into a prefix tsquery: "deep wor" -> 'deep':* & 'wor':*.
-- Only letters and digits survive, so user input can never inject tsquery syntax.
create function public.search_query(raw text)
returns tsquery
language sql
immutable
parallel safe
set search_path = ''
as $$
  select case
    when count(*) = 0 then null
    else to_tsquery('english', string_agg(word || ':*', ' & '))
  end
  from (
    select word
    from regexp_split_to_table(lower(left(coalesce(raw, ''), 200)), '[^[:alnum:]]+') as word
    where word <> ''
    limit 8
  ) as words;
$$;

-- Matches are wrapped in U+0001 / U+0002 so the app can highlight them without
-- ever rendering HTML from the database.
create function public.search_notes(query text, result_limit integer default 20)
returns table (
  id uuid,
  kind public.note_kind,
  title text,
  url text,
  url_meta jsonb,
  journal_date date,
  is_archived boolean,
  updated_at timestamptz,
  snippet text,
  rank real
)
language sql
stable
security invoker
set search_path = ''
as $$
  with q as (
    select public.search_query(query) as tsq
  ),
  ranked as (
    select
      n.id, n.kind, n.title, n.url, n.url_meta, n.journal_date,
      n.archived_at is not null as is_archived,
      n.updated_at, n.content_text,
      ts_rank(n.search_vector, q.tsq) as rank
    from public.notes n, q
    where q.tsq is not null
      and n.deleted_at is null
      and n.search_vector @@ q.tsq
    -- Archived notes are still found, always after active ones.
    order by n.archived_at is not null, rank desc, n.updated_at desc
    limit least(greatest(coalesce(result_limit, 20), 1), 50)
  )
  select
    r.id, r.kind, r.title, r.url, r.url_meta, r.journal_date, r.is_archived, r.updated_at,
    case
      when r.content_text = '' then ''
      else ts_headline(
        'english', left(r.content_text, 20000), q.tsq,
        'StartSel=' || chr(1) || ', StopSel=' || chr(2)
          || ', MaxWords=28, MinWords=12, MaxFragments=1, ShortWord=2'
      )
    end as snippet,
    r.rank
  from ranked r, q
  order by r.is_archived, r.rank desc, r.updated_at desc;
$$;

revoke all on function public.search_query(text) from public, anon;
revoke all on function public.search_notes(text, integer) from public, anon;
grant execute on function public.search_query(text) to authenticated;
grant execute on function public.search_notes(text, integer) to authenticated;

-- Trash and archive listings sort by these timestamps.
create index notes_user_deleted_idx on public.notes (user_id, deleted_at desc)
  where deleted_at is not null;
create index notes_user_archived_idx on public.notes (user_id, archived_at desc)
  where archived_at is not null and deleted_at is null;
