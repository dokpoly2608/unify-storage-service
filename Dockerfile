# syntax=docker/dockerfile:1
# App image for the Unify Storage Service (backend serves /api + the built web console).
# Built by Dokploy (git-backed) or any registry. MinIO runs as a companion (see
# docker-compose.dokploy.yml). Runtime uses tsx because Node can't import the
# workspace @uss/storage-client/src/*.ts directly.
FROM node:20-slim AS build
WORKDIR /app
RUN npm install -g pnpm@10.24.0
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json ./
COPY packages/web/package.json packages/web/
COPY packages/shared/package.json packages/shared/
COPY packages/storage-client/package.json packages/storage-client/
COPY packages/backend/package.json packages/backend/
RUN pnpm install --frozen-lockfile
COPY packages ./packages
RUN pnpm --filter @uss/web build

FROM node:20-slim AS runtime
WORKDIR /app
RUN npm install -g pnpm@10.24.0
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json ./
COPY packages/web/package.json packages/web/
COPY packages/shared/package.json packages/shared/
COPY packages/storage-client/package.json packages/storage-client/
COPY packages/backend/package.json packages/backend/
RUN pnpm install --frozen-lockfile
COPY packages ./packages
COPY --from=build /app/packages/web/dist ./packages/web/dist
ENV NODE_ENV=production
EXPOSE 3046
# generated prisma client is committed under src/db/generated, so no prisma generate needed
CMD ["pnpm", "--filter", "@uss/backend", "exec", "tsx", "src/index.ts"]
