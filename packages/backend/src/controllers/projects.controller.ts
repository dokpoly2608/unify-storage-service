import Router from "@koa/router";
import { ok } from "../http/respond.js";
import { parseBody, parseIdParam } from "../http/validate.js";
import { createProjectSchema } from "../validation.js";
import { createProject, deleteProject, getProject, listProjects } from "../services/projects.service.js";

export const projectsController = new Router();

projectsController.get("/", async (ctx) => {
  ok(ctx, await listProjects());
});

projectsController.get("/:id", async (ctx) => {
  ok(ctx, await getProject(parseIdParam(ctx.params.id)));
});

projectsController.post("/", async (ctx) => {
  ok(ctx, await createProject(parseBody(ctx, createProjectSchema)), 201);
});

projectsController.delete("/:id", async (ctx) => {
  ok(ctx, await deleteProject(parseIdParam(ctx.params.id)));
});
