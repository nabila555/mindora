import { z } from "zod";

/** Longer queries are cut; the database only reads the first 8 words anyway. */
export const SEARCH_QUERY_MAX = 200;
export const SEARCH_PAGE_LIMIT = 50;
export const SEARCH_PALETTE_LIMIT = 8;

export const searchQuerySchema = z
  .string()
  .transform((value) => value.trim().slice(0, SEARCH_QUERY_MAX));

export const searchInputSchema = z.object({
  query: searchQuerySchema,
  limit: z.number().int().min(1).max(SEARCH_PAGE_LIMIT).default(SEARCH_PALETTE_LIMIT),
});
