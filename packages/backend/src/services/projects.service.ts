import { HttpError } from "../http/errors.js";
import * as projectsDao from "../dao/projects.dao.js";
import { slugify } from "../utils.js";

export function listProjects() {
  return projectsDao.list();
}

export async function getProject(id: number) {
  const project = await projectsDao.findById(id);
  if (!project) throw HttpError.notFound("project not found");
  return project;
}

export async function createProject(input: {
  name: string;
  slug?: string;
  description?: string;
}) {
  const slug = input.slug ?? slugify(input.name);
  const existing = await projectsDao.findBySlug(slug);
  if (existing) throw HttpError.conflict("slug already in use");
  return projectsDao.create({
    name: input.name,
    slug,
    description: input.description ?? null,
  });
}

export async function deleteProject(id: number) {
  const deleted = await projectsDao.remove(id);
  if (!deleted) throw HttpError.notFound("project not found");
  return { id };
}
