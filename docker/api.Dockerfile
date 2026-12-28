# =============================================================================
# ITSM API — NestJS (TypeScript) Multi-Stage Dockerfile
# Stage 1: Build dependencies + compile
# Stage 2: Runtime (alpine, non-root user)
# =============================================================================

# ---- Stage 1: Build ----
FROM node:18-alpine AS builder

WORKDIR /usr/src/app

# Install dependencies first (layer caching)
COPY apps/api/package*.json ./
RUN npm ci --only=production=false && npm cache clean --force

# Copy source and build
COPY apps/api/ ./
RUN npm run build

# ---- Stage 2: Runtime ----
FROM node:18-alpine

WORKDIR /usr/src/app

# Create non-root user
RUN addgroup -S appgroup && adduser -S appuser -G appgroup

# Copy built output and production deps only
COPY --from=builder /usr/src/app/dist ./dist
COPY --from=builder /usr/src/app/node_modules ./node_modules
COPY --from=builder /usr/src/app/package.json ./package.json

USER appuser

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=10s --start-period=10s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://localhost:3000/health/live || exit 1

CMD ["node", "dist/main"]
