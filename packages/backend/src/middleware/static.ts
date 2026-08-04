import { existsSync, promises as fs, statSync } from "node:fs";
import path from "node:path";
import type { Middleware } from "koa";

const MIME: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8",
  ".map": "application/json; charset=utf-8",
};

/**
 * Serve a built SPA from rootDir for non-/api GET requests that no route matched
 * (status 404). Falls back to index.html for client-side routing. Must be mounted
 * LAST (after the API router).
 */
export function spaStatic(rootDir: string): Middleware {
  return async (ctx, next) => {
    await next();
    if (ctx.method !== "GET" || ctx.body != null || ctx.status !== 404) return;
    if (ctx.path.startsWith("/api/")) return; // let API 404s pass through

    const requested = path.normalize(decodeURIComponent(ctx.path));
    const file = path.join(rootDir, requested);
    if (file.startsWith(rootDir) && existsSync(file) && statSync(file).isFile()) {
      ctx.body = await fs.readFile(file);
      ctx.type = MIME[path.extname(file)] ?? "application/octet-stream";
      ctx.status = 200;
      return;
    }
    const index = path.join(rootDir, "index.html");
    if (existsSync(index)) {
      ctx.body = await fs.readFile(index);
      ctx.type = "text/html; charset=utf-8";
      ctx.status = 200;
    }
  };
}
