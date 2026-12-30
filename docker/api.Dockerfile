# =============================================================================
# ITSM API - NestJS (TypeScript) Multi-Stage Dockerfile
# Stage 1: Build dependencies + compile
# Stage 2: Runtime (Node 20, non-root user, production deps only)
# =============================================================================

# ---- Stage 1: Build ----
FROM node:20-alpine AS builder

WORKDIR /usr/src/app

# Install dependencies first (layer caching)
COPY apps/api/package*.json ./
RUN npm ci && npm cache clean --force

# Copy source and build
COPY apps/api/ ./
RUN npm run build

# Development target used by docker-compose (keeps dev dependencies + Nest CLI)
FROM builder AS dev
CMD ["npm", "run", "start:dev"]

# Production dependencies only
FROM node:20-alpine AS deps

WORKDIR /usr/src/app
COPY apps/api/package*.json ./
RUN npm ci --omit=dev && npm cache clean --force

# ---- Stage 3: Runtime ----
FROM node:20-alpine AS runtime

WORKDIR /usr/src/app

# Create non-root user
RUN addgroup -S appgroup && adduser -S appuser -G appgroup

COPY --from=deps /usr/src/app/node_modules ./node_modules
COPY --from=builder /usr/src/app/dist ./dist
COPY apps/api/package.json ./package.json

RUN chown -R appuser:appgroup /usr/src/app
USER appuser

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=10s --start-period=15s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://localhost:3000/api/v1/health/live || exit 1

CMD ["node", "dist/main"]
