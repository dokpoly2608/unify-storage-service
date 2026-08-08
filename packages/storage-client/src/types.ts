/** Configuration for creating a StorageClient (S3/MinIO-compatible). */
export interface StorageConfig {
  endPoint: string;
  port: number;
  useSSL: boolean;
  accessKey: string;
  secretKey: string;
  region?: string;
  pathStyle?: boolean;
  /** Optional CDN/public base; when set, public URLs are served from here. */
  cdnBaseUrl?: string;
  /**
   * Optional PUBLIC endpoint used ONLY to generate externally-reachable URLs
   * (presignedGetObject + publicUrl). The connection still uses endPoint above.
   * Defaults to endPoint when not set (e.g. local dev where they're the same).
   */
  publicEndPoint?: string;
  publicPort?: number;
  publicUseSSL?: boolean;
}

export interface PutObjectParams {
  bucket: string;
  key: string;
  body: Buffer;
  contentType?: string;
  metadata?: Record<string, string>;
}

export interface ObjectStat {
  bucket: string;
  key: string;
  size: number;
  contentType?: string;
  etag?: string;
  lastModified?: Date;
  metadata?: Record<string, string>;
}

export interface ListedObject {
  key: string;
  size: number;
  etag?: string;
  lastModified?: Date;
}

/**
 * Backend-agnostic object-storage contract (a minio-aligned subset, ported from
 * @dfp/storage). Implemented by MinioStorageClient; could be backed by any S3 SDK.
 */
export interface StorageClient {
  bucketExists(bucket: string): Promise<boolean>;
  makeBucket(bucket: string): Promise<void>;
  /** Set the bucket policy JSON (e.g. anonymous GetObject for a public bucket). */
  setBucketPolicy(bucket: string, policyJson: string): Promise<void>;
  putObject(params: PutObjectParams): Promise<ObjectStat>;
  getObject(bucket: string, key: string): Promise<Buffer>;
  /** Read a byte range [offset, offset+length) as a Buffer (length 0 = to end). */
  getPartialObject(bucket: string, key: string, offset?: number, length?: number): Promise<Buffer>;
  statObject(bucket: string, key: string): Promise<ObjectStat>;
  listObjects(bucket: string, prefix?: string, recursive?: boolean): Promise<ListedObject[]>;
  removeObject(bucket: string, key: string): Promise<void>;
  /** Short-lived signed GET URL for private objects. Optional `responseHeaders`
   *  overrides force behavior like inline-view vs download; keys are the minio/S3
   *  hyphenated query-param names, e.g. { "response-content-disposition": ... }. */
  presignedGetObject(
    bucket: string,
    key: string,
    expiresInSeconds?: number,
    responseHeaders?: Record<string, string>,
  ): Promise<string>;
  /** Direct (unsigned) URL for public objects (CDN base or MinIO endpoint). */
  publicUrl(bucket: string, key: string): string;
}
