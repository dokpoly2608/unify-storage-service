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

export const loginSchema = z.object({
  username: z.string().min(1),
  password: z.string().min(1),
});

export const createApiKeySchema = z.object({
  name: z.string().min(1).max(128),
  scopes: z.any().optional(),
});

export const createBucketSchema = z.object({
  name: z
    .string()
    .regex(/^[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]$/, "invalid bucket name (lowercase, 3-63 chars)"),
  visibility: z.enum(["public", "private"]),
  description: z.string().max(255).optional(),
});

export const updateBucketSchema = z.object({
  visibility: z.enum(["public", "private"]),
});

/** Shared limit/offset query params (limit capped at 200). */
export const paginationQuerySchema = z.object({
  limit: z.coerce.number().int().positive().max(200).optional(),
  offset: z.coerce.number().int().min(0).optional(),
});

export const listObjectsQuerySchema = paginationQuerySchema.extend({
  bucketId: z.coerce.number().int().positive().optional(),
  prefix: z.string().optional(),
});

export const listAuditQuerySchema = paginationQuerySchema;

/** Presign query: optional Content-Disposition override (inline=view, attachment=download). */
export const presignQuerySchema = z.object({
  disposition: z.enum(["inline", "attachment"]).optional(),
});
