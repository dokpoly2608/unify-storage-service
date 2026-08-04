import Router from "@koa/router";
import { ok } from "../http/respond.js";
import { parseBody } from "../http/validate.js";
import { loginSchema } from "../validation.js";
import { login } from "../services/auth.service.js";

export const authController = new Router();

authController.post("/login", async (ctx) => {
  const input = parseBody(ctx, loginSchema);
  ok(ctx, await login(input.username, input.password));
});
