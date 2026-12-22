# syntax=docker/dockerfile:1

FROM node:24-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

FROM node:24-alpine AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm run build

FROM node:24-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME=0.0.0.0
# Settings saved from the UI (start.sh makes it writable for `node`)
ENV CONFIG_DIR=/data/config

# bash, wget, and ca-certificates are required by Unraid 7's native "Use Tailscale"
# hook on Alpine containers; su-exec lets the hook initialize as root, then start.sh
# drops the Next.js server process to the non-root `node` user.
RUN apk add --no-cache bash wget ca-certificates su-exec \
  && mkdir -p /data

# Standalone output (see next.config.ts) bundles a minimal server + node_modules
COPY --from=builder --chown=node:node /app/.next/standalone ./
COPY --from=builder --chown=node:node /app/.next/static ./.next/static
COPY --from=builder --chown=node:node /app/public ./public
COPY docker/start.sh ./start.sh

# Build identity (CI passes these; shown in the UI and /api/health). Last so they
# don't invalidate the layers above.
ARG APP_VERSION=dev
ARG APP_COMMIT=
ENV APP_VERSION=${APP_VERSION} \
    APP_COMMIT=${APP_COMMIT}

VOLUME /data
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s \
  CMD wget -q -O /dev/null http://127.0.0.1:3000/api/health || exit 1
CMD ["sh", "/app/start.sh"]
