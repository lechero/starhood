# syntax=docker/dockerfile:1.7
#
# Starhood's production image: the Vite SSR build plus the Node server it emits
# (dist/server/node.js), serving on $PORT with the SQLite catalog on /data.
#
#   docker buildx build --platform linux/amd64 -t fuentastic/starhood:dev .
#   task image          # the same, stamped with the commit, and pushed
#
# Three stages, so a cross-platform build stays fast:
#
#   build    runs on the BUILDER's own platform. `vite build` emits plain
#            JavaScript and CSS, identical on every platform, so there is no
#            reason to run it under emulation when building amd64 on an arm Mac.
#   deps     production dependencies for the TARGET platform. @libsql/client
#            loads a native binary per OS and CPU (@libsql/linux-x64-gnu and
#            friends), so this half has to be installed where it will run.
#   runtime  node:slim (glibc: libSQL's linux-*-gnu prebuilds), tini as PID 1,
#            an unprivileged user, and nothing from the build but its output.

ARG NODE_VERSION=24.22.1
ARG PNPM_VERSION=11.9.0

# ── build ───────────────────────────────────────────────────────────────────
FROM --platform=$BUILDPLATFORM node:${NODE_VERSION}-slim AS build
ARG PNPM_VERSION
RUN npm install --global --no-fund --no-audit pnpm@${PNPM_VERSION}
WORKDIR /app

# Manifests first: the install layer is reused until a dependency changes.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN --mount=type=cache,id=starhood-pnpm-store,target=/pnpm/store \
    pnpm install --frozen-lockfile --store-dir /pnpm/store

COPY . .
RUN pnpm build

# ── deps ────────────────────────────────────────────────────────────────────
FROM node:${NODE_VERSION}-slim AS deps
ARG PNPM_VERSION
RUN npm install --global --no-fund --no-audit pnpm@${PNPM_VERSION}
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
# A separate cache id per platform: the store holds platform-specific binaries.
ARG TARGETPLATFORM
RUN --mount=type=cache,id=starhood-pnpm-store-${TARGETPLATFORM},target=/pnpm/store \
    pnpm install --frozen-lockfile --prod --store-dir /pnpm/store

# ── runtime ─────────────────────────────────────────────────────────────────
FROM node:${NODE_VERSION}-slim AS runtime

# tini as PID 1. Node running as PID 1 gets no default signal handling, so a
# SIGTERM from the kubelet is ignored and every rollout waits out the whole
# grace period before a SIGKILL — which, for a process holding a SQLite
# writer, is the abrupt stop worth avoiding.
RUN apt-get update \
 && apt-get install --yes --no-install-recommends tini \
 && rm -rf /var/lib/apt/lists/*

ENV NODE_ENV=production \
    PORT=3000 \
    DATABASE_URL=file:/data/starhood.db

WORKDIR /app

# Owned by root and read-only to the app: the only writable place is /data.
COPY --from=deps /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY package.json ./
# Applied by the server itself on first open (src/server/db/client.ts reads
# ./drizzle relative to the working directory, which is why WORKDIR is /app).
COPY drizzle ./drizzle

# The catalog lives here. In the cluster it is a volume; under plain
# `docker run` it is the container's own layer unless you mount one.
RUN mkdir -p /data && chown node:node /data

# `node` (uid 1000) ships with the base image. Numeric, so Kubernetes'
# runAsNonRoot can verify it without resolving a name.
USER 1000:1000
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s \
  CMD ["node", "-e", "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/api/health').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"]

# Last, because they change on every commit and would otherwise invalidate
# every layer after them. /api/version reads them back.
ARG GIT_COMMIT=""
ARG BUILT_AT=""
ENV STARHOOD_COMMIT=${GIT_COMMIT} \
    STARHOOD_BUILT_AT=${BUILT_AT}

ENTRYPOINT ["/usr/bin/tini", "--"]
CMD ["node", "dist/server/node.js"]
