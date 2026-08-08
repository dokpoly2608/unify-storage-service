-- Unify Storage Service — MySQL schema (SOURCE OF TRUTH).
-- Applied via packages/backend/scripts/apply-schema.ts (mysql2 multipleStatements).
-- Introspected by `prisma db pull` to generate the Prisma + Kysely types.
--
-- Conventions (chosen to keep JS types clean):
--   * signed INT ids only — no UNSIGNED (avoids the BigInt friction Prisma's adapter
--     introduces for UNSIGNED INT when reading via $kysely)
--   * DATETIME for all timestamps (returned as "YYYY-MM-DD HH:MM:SS" via mysql2
--     dateStrings, normalized to explicit UTC ISO by the db layer)
--   * VARCHAR for status/type/visibility/action (flexible, app-validated) instead of ENUM
--   * JSON for structured blobs (scopes, metadata, detail)

SET time_zone = '+00:00';

CREATE TABLE IF NOT EXISTS users (
  id            INT NOT NULL AUTO_INCREMENT,
  username      VARCHAR(64) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role          VARCHAR(32) NOT NULL DEFAULT 'admin',
  status        VARCHAR(32) NOT NULL DEFAULT 'active',
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_username (username)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS projects (
  id          INT NOT NULL AUTO_INCREMENT,
  name        VARCHAR(128) NOT NULL,
  slug        VARCHAR(64) NOT NULL,
  description TEXT NULL,
  status      VARCHAR(32) NOT NULL DEFAULT 'active',
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_projects_slug (slug)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS api_keys (
  id           INT NOT NULL AUTO_INCREMENT,
  project_id   INT NOT NULL,
  name         VARCHAR(128) NOT NULL,
  key_prefix   VARCHAR(32) NOT NULL,
  key_hash     VARCHAR(255) NOT NULL,
  key_secret   VARCHAR(128) NULL,  -- plaintext secret, stored so admins can re-copy it
  scopes       JSON NULL,
  status       VARCHAR(32) NOT NULL DEFAULT 'active',
  expires_at   DATETIME NULL,
  last_used_at DATETIME NULL,
  created_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_api_keys_project (project_id),
  KEY idx_api_keys_prefix (key_prefix),
  CONSTRAINT fk_api_keys_project FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS buckets (
  id          INT NOT NULL AUTO_INCREMENT,
  project_id  INT NULL,
  name        VARCHAR(63) NOT NULL,
  visibility  VARCHAR(16) NOT NULL DEFAULT 'private',
  description VARCHAR(255) NULL,
  cdn_base_url VARCHAR(255) NULL,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_buckets_name (name),
  KEY idx_buckets_project (project_id),
  CONSTRAINT fk_buckets_project FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS objects (
  id            INT NOT NULL AUTO_INCREMENT,
  project_id    INT NOT NULL,
  bucket_id     INT NOT NULL,
  obj_key       VARCHAR(512) NOT NULL,
  original_name VARCHAR(512) NULL,
  content_type  VARCHAR(255) NULL,
  size_bytes    INT NOT NULL DEFAULT 0,
  sha256        CHAR(64) NULL,
  width         INT NULL,
  height        INT NULL,
  metadata      JSON NULL,
  visibility    VARCHAR(16) NOT NULL DEFAULT 'private',
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  deleted_at    DATETIME NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_objects_bucket_key (bucket_id, obj_key),
  KEY idx_objects_project (project_id),
  KEY idx_objects_sha (sha256),
  CONSTRAINT fk_objects_project FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
  CONSTRAINT fk_objects_bucket FOREIGN KEY (bucket_id) REFERENCES buckets(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS audit_logs (
  id         INT NOT NULL AUTO_INCREMENT,
  project_id INT NULL,
  api_key_id INT NULL,
  user_id    INT NULL,
  action     VARCHAR(64) NOT NULL,
  bucket     VARCHAR(63) NULL,
  obj_key    VARCHAR(512) NULL,
  ip         VARCHAR(64) NULL,
  status     VARCHAR(32) NOT NULL DEFAULT 'ok',
  detail     JSON NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_audit_project (project_id),
  KEY idx_audit_created (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS ip_whitelist_rules (
  id         INT NOT NULL AUTO_INCREMENT,
  project_id INT NULL,
  cidr       VARCHAR(64) NOT NULL,
  action     VARCHAR(16) NOT NULL DEFAULT 'allow',
  note       VARCHAR(255) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_ipwl_project (project_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS settings (
  k          VARCHAR(64) NOT NULL,
  v          TEXT NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (k)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
