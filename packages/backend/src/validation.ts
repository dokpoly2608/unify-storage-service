import { z } from "zod";

export const createProjectSchema = z.object({
  name: z.string().min(1).max(128),
  slug: z
    .string()
    .regex(/^[a-z0-9-]+$/, "slug must be lowercase alphanumeric with dashes")
    .max(64)
    .optional(),
  description: z.string().max(65535).optional(),
});

export const updateProjectSchema = createProjectSchema.partial();
