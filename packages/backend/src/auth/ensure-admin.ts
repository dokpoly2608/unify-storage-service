import { authConfig } from "../config.js";
import { hashPassword } from "./password.js";
import * as usersDao from "../dao/users.dao.js";
import { logger } from "../logger.js";

/**
 * Idempotently ensure the bootstrap admin user exists (from ADMIN_USERNAME /
 * ADMIN_PASSWORD env). Creates only if missing — does not overwrite an existing
 * user's password. Run once at boot.
 */
export async function ensureAdminUser(): Promise<void> {
  const existing = await usersDao.findByUsername(authConfig.adminUsername);
  if (existing) {
    logger.debug({ username: existing.username }, "admin user already present");
    return;
  }
  const passwordHash = await hashPassword(authConfig.adminPassword);
  const user = await usersDao.create({
    username: authConfig.adminUsername,
    passwordHash,
    role: "admin",
  });
  logger.info({ id: user.id, username: user.username }, "bootstrapped admin user");
}
