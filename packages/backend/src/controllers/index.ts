import Router from "@koa/router";
import { healthController } from "./health.controller.js";
import { authController } from "./auth.controller.js";
import { projectsController } from "./projects.controller.js";
import { apiKeysController } from "./api-keys.controller.js";
import { adminAuth } from "../middleware/admin-auth.js";
import { apiKeyAuth } from "../middleware/api-key-auth.js";
import { ok } from "../http/respond.js";

export const router = new Router();

// --- public ---
router.use("/api/health", healthController.routes(), healthController.allowedMethods());
router.use("/api/auth", authController.routes(), authController.allowedMethods());

// --- consumer (programmatic API key) ---
// Lets a client confirm its key + resolved project.
router.get("/api/whoami", apiKeyAuth, (ctx) => ok(ctx, ctx.state.apiKey));

// --- admin-only (JWT) ---
const admin = new Router();
admin.use(adminAuth);
admin.use("/projects", projectsController.routes(), projectsController.allowedMethods());
admin.use(
  "/projects/:projectId/api-keys",
  apiKeysController.routes(),
  apiKeysController.allowedMethods(),
);
router.use("/api/admin", admin.routes(), admin.allowedMethods());
