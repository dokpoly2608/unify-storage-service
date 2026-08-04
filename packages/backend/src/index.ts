import Koa from "koa";
import cors from "@koa/cors";
import koaBody from "koa-body";
import { serverConfig } from "./config.js";
import { errorHandler } from "./middleware/error.js";
import { requestLogger } from "./middleware/requestLogger.js";
import { router } from "./controllers/index.js";
import { ensureAdminUser } from "./auth/ensure-admin.js";
import { logger } from "./logger.js";

export const app = new Koa();

// Middleware order: error envelope -> log -> CORS -> body parse -> routes.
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

// Ensure the bootstrap admin user exists before serving (idempotent).
await ensureAdminUser();

app.listen(serverConfig.port, serverConfig.host, () => {
  logger.info(`[@uss/backend] listening on http://${serverConfig.host}:${serverConfig.port}`);
});

export { serverConfig };
