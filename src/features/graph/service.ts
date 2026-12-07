import "server-only";

import { displayTitle, parseUrlMeta, type NoteKind } from "@/features/notes/types";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { PG, pgCode } from "@/lib/supabase/errors";
import type { SupabaseServerClient } from "@/lib/supabase/server";

import type { LinkInput, PositionInput } from "./schemas";
import type { GraphData, GraphEdge, GraphNode, LinkedNote } from "./types";

/** The graph shows at most this many notes, the most recently edited first. */
export const GRAPH_NODE_LIMIT = 500;
const LINK_SEARCH_RESULTS = 8;

const NOTE_COLUMNS = "id, kind, title, url, url_meta" as const;

type NoteRow = {
  id: string;
  kind: NoteKind;
  title: string;
  url: string | null;
  url_meta: unknown;
};

function toLinkedNote(row: NoteRow): LinkedNote {
  return {
    id: row.id,
    kind: row.kind,
    title: displayTitle({
      title: row.title,
      kind: row.kind,
      url: row.url,
      urlMeta: parseUrlMeta(row.url_meta),
    }),
  };
}

/** Active notes, the links between them and their saved positions. */
export async function loadGraph(supabase: SupabaseServerClient): Promise<GraphData> {
  const { data: rows, error } = await supabase
    .from("notes")
    .select(NOTE_COLUMNS)
    .is("deleted_at", null)
    .is("archived_at", null)
    .order("updated_at", { ascending: false })
    .order("id")
    .limit(GRAPH_NODE_LIMIT + 1);
  if (error) throw new Error(`Could not load notes: ${error.message}`);

  const notes = rows.slice(0, GRAPH_NODE_LIMIT);
  const ids = new Set(notes.map((note) => note.id));

  const [links, positions] = await Promise.all([
    supabase.from("note_links").select("id, source_note_id, target_note_id").order("created_at"),
    supabase.from("graph_positions").select("note_id, x, y"),
  ]);
  if (links.error) throw new Error(`Could not load links: ${links.error.message}`);
  if (positions.error) throw new Error(`Could not load positions: ${positions.error.message}`);

  const saved = new Map(positions.data.map((row) => [row.note_id, { x: row.x, y: row.y }]));
  const nodes: GraphNode[] = notes.map((row) => ({
    ...toLinkedNote(row),
    position: saved.get(row.id) ?? null,
  }));

  // Links are undirected in the interface: keep one edge per pair of notes.
  const seen = new Set<string>();
  const edges: GraphEdge[] = [];
  for (const link of links.data) {
    if (!ids.has(link.source_note_id) || !ids.has(link.target_note_id)) continue;
    const key = pairKey(link.source_note_id, link.target_note_id);
    if (seen.has(key)) continue;
    seen.add(key);
    edges.push({ id: link.id, source: link.source_note_id, target: link.target_note_id });
  }

  return { nodes, edges, truncated: rows.length > GRAPH_NODE_LIMIT };
}

export function pairKey(a: string, b: string): string {
  return a < b ? `${a}:${b}` : `${b}:${a}`;
}

/**
 * Connects two notes. Already connected (in either direction) counts as
 * success and returns the existing link.
 */
export async function linkNotes(
  supabase: SupabaseServerClient,
  { sourceId, targetId }: LinkInput,
): Promise<ActionResult<{ id: string }>> {
  const existing = await findLink(supabase, sourceId, targetId);
  if (existing === undefined) return fail("INTERNAL", "The notes couldn't be linked.");
  if (existing) return ok({ id: existing });

  const { data, error } = await supabase
    .from("note_links")
    .insert({ source_note_id: sourceId, target_note_id: targetId })
    .select("id")
    .single();
  if (!error) return ok({ id: data.id });

  const code = pgCode(error);
  if (code === PG.uniqueViolation) {
    // Linked by another tab in the meantime.
    const id = await findLink(supabase, sourceId, targetId);
    if (id) return ok({ id });
  }
  if (code === PG.foreignKeyViolation)
    return fail("NOT_FOUND", "One of these notes no longer exists.");
  if (code === PG.checkViolation) return fail("VALIDATION", "A note can't be linked to itself.");
  return fail("INTERNAL", "The notes couldn't be linked. Please try again.");
}

/** The id of a link between two notes in either direction, null if none, undefined on error. */
async function findLink(
  supabase: SupabaseServerClient,
  a: string,
  b: string,
): Promise<string | null | undefined> {
  const { data, error } = await supabase
    .from("note_links")
    .select("id")
    .or(betweenFilter(a, b))
    .limit(1)
    .maybeSingle();
  if (error) return undefined;
  return data?.id ?? null;
}

/** PostgREST filter for links between a and b in either direction. Ids are validated UUIDs. */
function betweenFilter(a: string, b: string): string {
  return (
    `and(source_note_id.eq.${a},target_note_id.eq.${b}),` +
    `and(source_note_id.eq.${b},target_note_id.eq.${a})`
  );
}

/** Removes the link between two notes, whichever direction it was made in. */
export async function unlinkNotes(
  supabase: SupabaseServerClient,
  { sourceId, targetId }: LinkInput,
): Promise<ActionResult> {
  const { error } = await supabase
    .from("note_links")
    .delete()
    .or(betweenFilter(sourceId, targetId));
  if (error) return fail("INTERNAL", "The link couldn't be removed. Please try again.");
  // Nothing to delete means it is already gone: the result the user wanted.
  return ok();
}

/** Notes linked to `noteId` in either direction, sorted by title. */
export async function listLinkedNotes(
  supabase: SupabaseServerClient,
  noteId: string,
): Promise<LinkedNote[]> {
  const { data: links, error } = await supabase
    .from("note_links")
    .select("source_note_id, target_note_id")
    .or(`source_note_id.eq.${noteId},target_note_id.eq.${noteId}`);
  if (error) throw new Error(`Could not load links: ${error.message}`);

  const otherIds = [
    ...new Set(
      links.map((link) =>
        link.source_note_id === noteId ? link.target_note_id : link.source_note_id,
      ),
    ),
  ];
  if (otherIds.length === 0) return [];

  const { data: notes, error: notesError } = await supabase
    .from("notes")
    .select(NOTE_COLUMNS)
    .in("id", otherIds)
    .is("deleted_at", null);
  if (notesError) throw new Error(`Could not load linked notes: ${notesError.message}`);

  return notes.map(toLinkedNote).sort((a, b) => a.title.localeCompare(b.title));
}

/** Notes that could be linked to `noteId`, matching `query` in the title. */
export async function searchLinkTargets(
  supabase: SupabaseServerClient,
  noteId: string,
  query: string,
): Promise<ActionResult<LinkedNote[]>> {
  let request = supabase
    .from("notes")
    .select(NOTE_COLUMNS)
    .neq("id", noteId)
    .is("deleted_at", null)
    .is("archived_at", null);
  if (query) {
    const pattern = query.replace(/[\\%_]/g, (char) => `\\${char}`);
    request = request.ilike("title", `%${pattern}%`);
  }
  const { data, error } = await request
    .order("updated_at", { ascending: false })
    .limit(LINK_SEARCH_RESULTS);
  if (error) return fail("INTERNAL", "Notes couldn't be searched. Please try again.");
  return ok(data.map(toLinkedNote));
}

/** Stores where notes sit on the graph. */
export async function savePositions(
  supabase: SupabaseServerClient,
  positions: PositionInput[],
): Promise<ActionResult> {
  const { error } = await supabase.from("graph_positions").upsert(
    positions.map(({ noteId, x, y }) => ({ note_id: noteId, x, y })),
    { onConflict: "note_id" },
  );
  if (!error) return ok();
  if (pgCode(error) === PG.foreignKeyViolation) {
    return fail("NOT_FOUND", "One of these notes no longer exists.");
  }
  return fail("INTERNAL", "The layout couldn't be saved.");
}

/** Forgets every saved position, so the graph is laid out afresh. */
export async function resetPositions(supabase: SupabaseServerClient): Promise<ActionResult> {
  // PostgREST requires a filter on delete; RLS limits it to the user's rows.
  const { error } = await supabase.from("graph_positions").delete().not("note_id", "is", null);
  if (error) return fail("INTERNAL", "The layout couldn't be reset. Please try again.");
  return ok();
}
