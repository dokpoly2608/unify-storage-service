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
  /** Internal connection client — used for all object operations (fast, in-network). */
  private readonly client: MinioClient;
  /** URL-signing client — used to generate externally-reachable URLs (presigned/publicUrl).
   *  Points at the PUBLIC endpoint when configured, else equals `client`. */
  private readonly urlClient: MinioClient;
  private readonly cdnBaseUrl?: string;
  private readonly urlEndPoint: string;
  private readonly urlPort: number;
  private readonly urlUseSSL: boolean;

  constructor(config: StorageConfig) {
    const base = {
      accessKey: config.accessKey,
      secretKey: config.secretKey,
      region: config.region,
      pathStyle: config.pathStyle,
    };
    this.client = new MinioClient({
      ...base,
      endPoint: config.endPoint,
      port: config.port,
      useSSL: config.useSSL,
    });

    const hasPublic = !!config.publicEndPoint && config.publicEndPoint.trim() !== "";
    this.urlEndPoint = hasPublic ? config.publicEndPoint as string : config.endPoint;
    this.urlPort = hasPublic ? (config.publicPort ?? config.port) : config.port;
    this.urlUseSSL = hasPublic ? (config.publicUseSSL ?? false) : config.useSSL;
    this.urlClient = hasPublic
      ? new MinioClient({
          ...base,
          endPoint: this.urlEndPoint,
          port: this.urlPort,
          useSSL: this.urlUseSSL,
        })
      : this.client;

    this.cdnBaseUrl = config.cdnBaseUrl?.replace(/\/$/, "");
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

  async getPartialObject(bucket: string, key: string, offset = 0, length = 0): Promise<Buffer> {
    const stream = await this.client.getPartialObject(bucket, key, offset, length);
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

  /** Short-lived signed GET URL, generated against the PUBLIC endpoint so external
   *  clients (browsers/other machines) can resolve it. Optional response-header
   *  overrides (e.g. Content-Disposition) force inline-view vs download. */
  async presignedGetObject(
    bucket: string,
    key: string,
    expiresInSeconds = 3600,
    responseHeaders?: Record<string, string>,
  ): Promise<string> {
    return this.urlClient.presignedGetObject(bucket, key, expiresInSeconds, responseHeaders);
  }

  publicUrl(bucket: string, key: string): string {
    if (this.cdnBaseUrl) return `${this.cdnBaseUrl}/${bucket}/${key}`;
    const scheme = this.urlUseSSL ? "https" : "http";
    const defaultPort = this.urlUseSSL ? 443 : 80;
    const portPart = this.urlPort === defaultPort ? "" : `:${this.urlPort}`;
    return `${scheme}://${this.urlEndPoint}${portPart}/${bucket}/${key}`;
  }
}
