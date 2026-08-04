import { HttpError } from "../http/errors.js";
import { storage } from "../storage.js";
import * as bucketsDao from "../dao/buckets.dao.js";
import * as projectsDao from "../dao/projects.dao.js";
import { logAudit, type Actor } from "./audit.js";

const VISIBILITIES = new Set(["public", "private"]);

/** MinIO/DNS bucket naming: lowercase letters/numbers/dots/hyphens, 3-63 chars. */
const BUCKET_NAME_RE = /^[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]$/;

function publicReadPolicy(bucket: string): string {
  return JSON.stringify({
    Version: "2012-10-17",
    Statement: [
      {
        Effect: "Allow",
        Principal: { AWS: ["*"] },
        Action: ["s3:GetObject"],
        Resource: [`arn:aws:s3:::${bucket}/*`],
      },
    ],
  });
}

function privatePolicy(): string {
  // Replaces the policy with one that grants no anonymous access.
  return JSON.stringify({ Version: "2012-10-17", Statement: [] });
}

export async function createBucket(
  projectId: number,
  input: { name: string; visibility: string; description?: string },
  actor?: Actor,
) {
  const project = await projectsDao.findById(projectId);
  if (!project) throw HttpError.notFound("project not found");
  if (!BUCKET_NAME_RE.test(input.name))
    throw HttpError.badRequest("invalid bucket name (lowercase, 3-63 chars)");
  if (!VISIBILITIES.has(input.visibility))
    throw HttpError.badRequest("visibility must be public or private");

  const existing = await bucketsDao.findByName(input.name);
  if (existing) throw HttpError.conflict("bucket name already exists");

  await storage.makeBucket(input.name);
  if (input.visibility === "public") {
    await storage.setBucketPolicy(input.name, publicReadPolicy(input.name));
  }
  const row = await bucketsDao.create({
    project_id: projectId,
    name: input.name,
    visibility: input.visibility,
    description: input.description ?? null,
  });
  await logAudit({ projectId, actor, action: "bucket.create", bucket: input.name });
  return row;
}

export function listBuckets(projectId: number) {
  return bucketsDao.listByProject(projectId);
}

export async function updateBucketVisibility(
  projectId: number,
  bucketId: number,
  visibility: string,
  actor?: Actor,
) {
  if (!VISIBILITIES.has(visibility))
    throw HttpError.badRequest("visibility must be public or private");
  const bucket = await bucketsDao.findById(bucketId);
  if (!bucket || bucket.project_id !== projectId)
    throw HttpError.notFound("bucket not found");

  await bucketsDao.updateVisibility(bucketId, visibility);
  await storage.setBucketPolicy(
    bucket.name,
    visibility === "public" ? publicReadPolicy(bucket.name) : privatePolicy(),
  );
  const row = await bucketsDao.findById(bucketId);
  await logAudit({
    projectId,
    actor,
    action: "bucket.update",
    bucket: bucket.name,
    detail: { visibility },
  });
  return row;
}

export async function deleteBucket(projectId: number, bucketId: number, actor?: Actor) {
  const bucket = await bucketsDao.findById(bucketId);
  if (!bucket || bucket.project_id !== projectId)
    throw HttpError.notFound("bucket not found");
  await bucketsDao.remove(bucketId);
  await logAudit({ projectId, actor, action: "bucket.delete", bucket: bucket.name });
  return { id: bucketId };
}
