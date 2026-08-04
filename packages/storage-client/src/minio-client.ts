import { Client as MinioClient } from "minio";
import type {
  ListedObject,
  ObjectStat,
  PutObjectParams,
  StorageClient,
  StorageConfig,
} from "./types.js";

/** StorageClient implementation backed by the `minio` npm SDK (S3-compatible). */
export class MinioStorageClient implements StorageClient {
  private readonly client: MinioClient;
  private readonly cdnBaseUrl?: string;
  private readonly endPoint: string;
  private readonly port: number;
  private readonly useSSL: boolean;

  constructor(config: StorageConfig) {
    this.client = new MinioClient({
      endPoint: config.endPoint,
      port: config.port,
      useSSL: config.useSSL,
      accessKey: config.accessKey,
      secretKey: config.secretKey,
      region: config.region,
      pathStyle: config.pathStyle,
    });
    this.cdnBaseUrl = config.cdnBaseUrl?.replace(/\/$/, "");
    this.endPoint = config.endPoint;
    this.port = config.port;
    this.useSSL = config.useSSL;
  }

  async bucketExists(bucket: string): Promise<boolean> {
    return this.client.bucketExists(bucket);
  }

  async makeBucket(bucket: string): Promise<void> {
    await this.client.makeBucket(bucket);
  }

  async setBucketPolicy(bucket: string, policyJson: string): Promise<void> {
    await this.client.setBucketPolicy(bucket, policyJson);
  }

  async putObject(params: PutObjectParams): Promise<ObjectStat> {
    const { bucket, key, body, contentType, metadata } = params;
    await this.client.putObject(bucket, key, body, body.length, {
      ...(contentType ? { "Content-Type": contentType } : {}),
      ...(metadata ?? {}),
    });
    return this.statObject(bucket, key);
  }

  async getObject(bucket: string, key: string): Promise<Buffer> {
    const stream = await this.client.getObject(bucket, key);
    const chunks: Buffer[] = [];
    for await (const chunk of stream) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    }
    return Buffer.concat(chunks);
  }

  async statObject(bucket: string, key: string): Promise<ObjectStat> {
    const s = await this.client.statObject(bucket, key);
    const meta = s.metaData as Record<string, string> | undefined;
    return {
      bucket,
      key,
      size: s.size,
      contentType: meta?.["content-type"],
      etag: s.etag,
      lastModified: s.lastModified,
      metadata: meta,
    };
  }

  async listObjects(bucket: string, prefix = "", recursive = false): Promise<ListedObject[]> {
    const stream = this.client.listObjects(bucket, prefix, recursive);
    const out: ListedObject[] = [];
    for await (const obj of stream) {
      if (obj.name) {
        out.push({ key: obj.name, size: obj.size, etag: obj.etag, lastModified: obj.lastModified });
      }
    }
    return out;
  }

  async removeObject(bucket: string, key: string): Promise<void> {
    await this.client.removeObject(bucket, key);
  }

  async presignedGetObject(bucket: string, key: string, expiresInSeconds = 3600): Promise<string> {
    return this.client.presignedGetObject(bucket, key, expiresInSeconds);
  }

  publicUrl(bucket: string, key: string): string {
    if (this.cdnBaseUrl) return `${this.cdnBaseUrl}/${bucket}/${key}`;
    const scheme = this.useSSL ? "https" : "http";
    const defaultPort = this.useSSL ? 443 : 80;
    const portPart = this.port === defaultPort ? "" : `:${this.port}`;
    return `${scheme}://${this.endPoint}${portPart}/${bucket}/${key}`;
  }
}
