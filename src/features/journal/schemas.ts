import { z } from "zod";

import { isIsoDate } from "@/lib/dates";

/** Journal pages can be written for any day in this range. */
export const JOURNAL_MIN_DATE = "1900-01-01";
export const JOURNAL_MAX_DATE = "2100-12-31";

export const journalDateSchema = z
  .string({ error: "Choose a day." })
  .refine(isIsoDate, "That isn't a valid day.")
  .refine(
    (value) => value >= JOURNAL_MIN_DATE && value <= JOURNAL_MAX_DATE,
    "Journal pages can be written for days between 1900 and 2100.",
  );
