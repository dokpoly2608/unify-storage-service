import { requireEnv } from "./db/pool.js";

export const serverConfig = {
  host: process.env.BACKEND_HOST ?? "0.0.0.0",
  port: Number(process.env.BACKEND_PORT ?? "3046"),
  corsOrigin: process.env.CORS_ORIGIN ?? "*",
};

export const minioConfig = {
  endPoint: process.env.MINIO_ENDPOINT ?? "127.0.0.1",
  port: Number(process.env.MINIO_PORT ?? "9000"),
  useSSL: process.env.MINIO_USE_SSL === "true",
  accessKey: requireEnv("MINIO_ACCESS_KEY"),
  secretKey: requireEnv("MINIO_SECRET_KEY"),
  region: process.env.MINIO_REGION || undefined,
  defaultBucket: process.env.MINIO_DEFAULT_BUCKET ?? "uss-default",
  cdnBaseUrl: process.env.STORAGE_CDN_BASE || undefined,
  // Public endpoint for externally-reachable object URLs (presigned + publicUrl).
  // When unset, URL generation falls back to endPoint (fine for local dev).
  publicEndPoint: process.env.MINIO_PUBLIC_ENDPOINT || undefined,
  publicPort: process.env.MINIO_PUBLIC_PORT ? Number(process.env.MINIO_PUBLIC_PORT) : undefined,
  publicUseSSL: process.env.MINIO_PUBLIC_USE_SSL === "true",
};

export const authConfig = {
  jwtSecret: requireEnv("JWT_SECRET"),
  adminUsername: process.env.ADMIN_USERNAME ?? "admin",
  adminPassword: requireEnv("ADMIN_PASSWORD"),
  tokenTtlSeconds: Number(process.env.JWT_TTL_SECONDS ?? "86400"),
};
