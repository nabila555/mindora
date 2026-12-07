import { z } from "zod";

import { displayNameSchema } from "@/features/auth/schemas";

import { isSupportedTimeZone } from "./timezones";

export const updateProfileSchema = z.object({
  displayName: displayNameSchema,
  timezone: z
    .string({ error: "Choose a time zone." })
    .refine(isSupportedTimeZone, { message: "Choose a valid time zone." }),
});

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
