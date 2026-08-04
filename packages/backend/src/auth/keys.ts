import { createHash, randomBytes } from "node:crypto";

export interface GeneratedKey {
  /** Full key — returned to the caller ONCE on creation. */
  fullKey: string;
  /** Indexed prefix for DB lookup during auth. */
  prefix: string;
  /** sha256(fullKey) — stored, never the plaintext. */
  hash: string;
}

/** Generate a new API key: `uss_<48 hex>`. Lookup prefix = first 12 chars. */
export function generateApiKey(): GeneratedKey {
  const secret = randomBytes(24).toString("hex"); // 48 hex chars
  const fullKey = `uss_${secret}`;
  return {
    fullKey,
    prefix: fullKey.slice(0, 12),
    hash: hashApiKey(fullKey),
  };
}

export function hashApiKey(fullKey: string): string {
  return createHash("sha256").update(fullKey).digest("hex");
}

/** Prefix used for DB lookup during auth. */
export function keyPrefixOf(fullKey: string): string {
  return fullKey.slice(0, 12);
}
