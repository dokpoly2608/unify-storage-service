import Koa from "koa";
import cors from "@koa/cors";
import koaBody from "koa-body";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { serverConfig } from "./config.js";
import { errorHandler } from "./middleware/error.js";
import { requestLogger } from "./middleware/requestLogger.js";
import { spaStatic } from "./middleware/static.js";
import { router } from "./controllers/index.js";
import { ensureAdminUser } from "./auth/ensure-admin.js";
import { logger } from "./logger.js";

export const app = new Koa();

// Middleware order: error envelope -> log -> CORS -> body parse -> routes -> SPA static.
app.use(errorHandler);
app.use(requestLogger);
app.use(cors({ origin: serverConfig.corsOrigin }));
app.use(
  koaBody({
    multipart: true,
    json: true,
    formidable: { maxFileSize: 100 * 1024 * 1024 },
  }),
);
app.use(router.routes());
app.use(router.allowedMethods());

// Serve the built web console (single-origin prod). No-op in dev (vite serves it).
const webDist =
  process.env.WEB_DIST_DIR ?? fileURLToPath(new URL("../../web/dist", import.meta.url));
if (existsSync(webDist)) {
  app.use(spaStatic(webDist));
  logger.info(`[@uss/backend] serving web console from ${webDist}`);
}

// Ensure the bootstrap admin user exists before serving (idempotent).
await ensureAdminUser();

app.listen(serverConfig.port, serverConfig.host, () => {
  logger.info(`[@uss/backend] listening on http://${serverConfig.host}:${serverConfig.port}`);
});

export { serverConfig };
