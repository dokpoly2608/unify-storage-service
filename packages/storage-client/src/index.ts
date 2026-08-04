import { MinioStorageClient } from "./minio-client.js";
import type { StorageClient, StorageConfig } from "./types.js";

export type {
  StorageClient,
  StorageConfig,
  PutObjectParams,
  ObjectStat,
  ListedObject,
} from "./types.js";

export function createStorageClient(config: StorageConfig): StorageClient {
  return new MinioStorageClient(config);
}
