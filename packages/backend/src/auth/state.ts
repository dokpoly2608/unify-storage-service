/** Koa ctx.state augmentation: authenticated principal set by the auth middlewares. */
export interface AuthUser {
  id: number;
  username: string;
  role: string;
}

export interface AuthApiKey {
  id: number;
  projectId: number;
  name: string;
  scopes: unknown;
}

declare module "koa" {
  interface DefaultState {
    user?: AuthUser;
    apiKey?: AuthApiKey;
  }
}
