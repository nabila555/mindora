-- Phase 3: support for note lists, tags and collections.
--
-- * notes.excerpt: a short preview, so list views never download full note text.
-- * tags_with_counts / collections_with_counts: each row with the number of notes
--   using it (notes in the trash are not counted). Both views are
--   security_invoker, so they run with the caller's privileges and the RLS
--   policies of the underlying tables still apply.

alter table public.notes
  add column excerpt text generated always as (left(content_text, 240)) stored;

create view public.tags_with_counts
with (security_invoker = true) as
select
  t.id,
  t.user_id,
  t.name,
  t.color,
  t.created_at,
  (
    select count(*)::integer
    from public.note_tags nt
    join public.notes n on n.id = nt.note_id
    where nt.tag_id = t.id and n.deleted_at is null
  ) as note_count
from public.tags t;

create view public.collections_with_counts
with (security_invoker = true) as
select
  c.id,
  c.user_id,
  c.name,
  c.description,
  c.icon,
  c.color,
  c.position,
  c.created_at,
  c.updated_at,
  (
    select count(*)::integer
    from public.notes n
    where n.collection_id = c.id and n.deleted_at is null
  ) as note_count
from public.collections c;

revoke all on public.tags_with_counts, public.collections_with_counts from anon, authenticated;
grant select on public.tags_with_counts, public.collections_with_counts to authenticated;
