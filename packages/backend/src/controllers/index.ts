import Router from "@koa/router";
import { healthController } from "./health.controller.js";
import { authController } from "./auth.controller.js";
import { projectsController } from "./projects.controller.js";
import { apiKeysController } from "./api-keys.controller.js";
import { bucketsController } from "./buckets.controller.js";
import { objectsController } from "./objects.controller.js";
import { adminObjectsController } from "./admin-objects.controller.js";
import { auditController } from "./audit.controller.js";
import { adminAuth } from "../middleware/admin-auth.js";
import { apiKeyAuth } from "../middleware/api-key-auth.js";
import { ok } from "../http/respond.js";

export const router = new Router();

// --- public ---
router.use("/api/health", healthController.routes(), healthController.allowedMethods());
router.use("/api/auth", authController.routes(), authController.allowedMethods());

// --- consumer (programmatic API key) ---
router.get("/api/whoami", apiKeyAuth, (ctx) => ok(ctx, ctx.state.apiKey));
router.use("/api/objects", objectsController.routes(), objectsController.allowedMethods());

// --- admin-only (JWT) ---
const admin = new Router();
admin.use(adminAuth);
admin.use("/projects", projectsController.routes(), projectsController.allowedMethods());
admin.use(
  "/projects/:projectId/api-keys",
  apiKeysController.routes(),
  apiKeysController.allowedMethods(),
);
admin.use(
  "/projects/:projectId/buckets",
  bucketsController.routes(),
  bucketsController.allowedMethods(),
);
admin.use(
  "/projects/:projectId/objects",
  adminObjectsController.routes(),
  adminObjectsController.allowedMethods(),
);
admin.use(
  "/projects/:projectId/audit",
  auditController.routes(),
  auditController.allowedMethods(),
);
router.use("/api/admin", admin.routes(), admin.allowedMethods());
