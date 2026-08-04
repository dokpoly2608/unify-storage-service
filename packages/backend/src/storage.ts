import { createStorageClient, type StorageClient } from "@uss/storage-client";
import { minioConfig } from "./config.js";

/** Singleton storage client wired from env. */
export const storage: StorageClient = createStorageClient({
  endPoint: minioConfig.endPoint,
  port: minioConfig.port,
  useSSL: minioConfig.useSSL,
  accessKey: minioConfig.accessKey,
  secretKey: minioConfig.secretKey,
  region: minioConfig.region,
  cdnBaseUrl: minioConfig.cdnBaseUrl,
  publicEndPoint: minioConfig.publicEndPoint,
  publicPort: minioConfig.publicPort,
  publicUseSSL: minioConfig.publicUseSSL,
});

export const defaultBucket = minioConfig.defaultBucket;
