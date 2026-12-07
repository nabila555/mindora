import { z } from "zod";

import { idSchema } from "@/features/notes/schemas";

export const TAG_NAME_MAX = 50;

export const tagNameSchema = z
  .string({ error: "Enter a tag name." })
  .trim()
  .transform((value) => value.replace(/^#+/, "").replace(/\s+/g, " ").trim())
  .pipe(
    z
      .string()
      .min(1, "Enter a tag name.")
      .max(TAG_NAME_MAX, `Tag names can be up to ${TAG_NAME_MAX} characters.`),
  );

export const createTagSchema = z.object({ name: tagNameSchema });
export const renameTagSchema = z.object({ id: idSchema, name: tagNameSchema });
export const tagIdSchema = z.object({ id: idSchema });
