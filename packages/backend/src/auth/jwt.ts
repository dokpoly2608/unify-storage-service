import jwt from "jsonwebtoken";
import { authConfig } from "../config.js";

export interface JwtPayload {
  sub: number;
  username: string;
  role: string;
}

export function signToken(p: JwtPayload): string {
  return jwt.sign(p as object, authConfig.jwtSecret, {
    expiresIn: authConfig.tokenTtlSeconds,
  });
}

export function verifyToken(token: string): JwtPayload {
  const payload = jwt.verify(token, authConfig.jwtSecret);
  return payload as unknown as JwtPayload;
}
