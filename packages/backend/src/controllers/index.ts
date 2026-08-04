import Router from "@koa/router";
import { healthController } from "./health.controller.js";
import { projectsController } from "./projects.controller.js";

/** Root API router — domain controllers mounted by prefix. */
export const router = new Router();

router.use("/api/health", healthController.routes(), healthController.allowedMethods());
router.use("/api/projects", projectsController.routes(), projectsController.allowedMethods());
