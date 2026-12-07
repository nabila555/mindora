import { z } from "zod";

import { idSchema } from "@/features/notes/schemas";

/** Matches the `graph_positions` check constraints. */
export const COORDINATE_LIMIT = 1_000_000;
/** Most positions saved in one request (one drag of a large selection). */
export const MAX_POSITIONS_PER_SAVE = 500;
export const LINK_SEARCH_MAX = 100;

/** A connection between two notes. The order only records who linked whom. */
export const linkSchema = z
  .object({ sourceId: idSchema, targetId: idSchema })
  .refine((link) => link.sourceId !== link.targetId, {
    message: "A note can't be linked to itself.",
    path: ["targetId"],
  });
export type LinkInput = z.infer<typeof linkSchema>;

const coordinate = z.number().finite().min(-COORDINATE_LIMIT).max(COORDINATE_LIMIT);

export const positionsSchema = z
  .array(z.object({ noteId: idSchema, x: coordinate, y: coordinate }))
  .min(1)
  .max(MAX_POSITIONS_PER_SAVE)
  // One row per note: Postgres rejects an upsert that touches a row twice.
  .transform((positions) => [
    ...new Map(positions.map((position) => [position.noteId, position])).values(),
  ]);
export type PositionInput = z.infer<typeof positionsSchema>[number];

export const linkSearchSchema = z.object({
  noteId: idSchema,
  query: z
    .string()
    .max(LINK_SEARCH_MAX)
    .transform((value) => value.trim()),
});
