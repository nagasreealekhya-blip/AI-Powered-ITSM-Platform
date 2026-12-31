# syntax=docker/dockerfile:1
# ResolveIQ API — monorepo build. Build context MUST be the repository root:
#   docker build -f apps/api/Dockerfile -t resolveiq-api .

FROM node:20-alpine AS builder
WORKDIR /app
RUN apk add --no-cache openssl

# Install all workspace dependencies (npm workspaces)
COPY package.json package-lock.json* ./
COPY apps/api/package.json apps/api/package.json
COPY apps/web/package.json apps/web/package.json
COPY packages/shared/package.json packages/shared/package.json
RUN npm ci --no-audit --no-fund

# Copy sources and build shared + API
COPY packages/shared ./packages/shared
COPY apps/api ./apps/api
RUN npm run build -w @resolveiq/shared \
 && npx prisma generate --schema apps/api/prisma/schema.prisma \
 && npm run build -w @resolveiq/api

# ---- Runtime ----
FROM node:20-alpine AS runtime
WORKDIR /app
RUN apk add --no-cache openssl
ENV NODE_ENV=production

# Copy the full workspace (hoisted node_modules + built artifacts + prisma)
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/apps/api ./apps/api
COPY --from=builder /app/packages/shared ./packages/shared

# Normalize entrypoint line endings and make it executable
RUN sed -i 's/\r$//' apps/api/docker-entrypoint.sh && chmod +x apps/api/docker-entrypoint.sh

WORKDIR /app/apps/api
EXPOSE 3001
HEALTHCHECK --interval=15s --timeout=5s --start-period=40s --retries=5 \
  CMD node -e "fetch('http://localhost:3001/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

ENTRYPOINT ["sh", "/app/apps/api/docker-entrypoint.sh"]
