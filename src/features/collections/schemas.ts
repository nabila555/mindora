import { z } from "zod";

import { idSchema } from "@/features/notes/schemas";

export const COLLECTION_NAME_MAX = 80;
export const COLLECTION_DESCRIPTION_MAX = 500;

const nameSchema = z
  .string({ error: "Enter a name." })
  .trim()
  .min(1, "Enter a name.")
  .max(COLLECTION_NAME_MAX, `Names can be up to ${COLLECTION_NAME_MAX} characters.`);

const descriptionSchema = z
  .string()
  .trim()
  .max(
    COLLECTION_DESCRIPTION_MAX,
    `Descriptions can be up to ${COLLECTION_DESCRIPTION_MAX} characters.`,
  )
  .optional()
  .transform((value) => (value ? value : null));

export const createCollectionSchema = z.object({
  name: nameSchema,
  description: descriptionSchema,
});

export const updateCollectionSchema = createCollectionSchema.extend({ id: idSchema });

export const collectionIdSchema = z.object({ id: idSchema });

export type CollectionInput = z.infer<typeof createCollectionSchema>;
