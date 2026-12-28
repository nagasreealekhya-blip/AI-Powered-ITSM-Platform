# =============================================================================
# ITSM Web — React + Vite Multi-Stage Dockerfile
# Stage 1: Build static assets
# Stage 2: Serve with nginx (non-root)
# =============================================================================

# ---- Stage 1: Build ----
FROM node:18-alpine AS builder

WORKDIR /usr/src/app

COPY apps/web/package*.json ./
RUN npm ci && npm cache clean --force

COPY apps/web/ ./
RUN npm run build

# ---- Stage 2: Serve ----
FROM nginx:1.25-alpine

# Remove default nginx config
RUN rm /etc/nginx/conf.d/default.conf

COPY --from=builder /usr/src/app/dist /usr/share/nginx/html
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf

# Create non-root user for nginx
RUN sed -i 's/user nginx/user appuser/' /etc/nginx/nginx.conf

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=10s --start-period=10s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://localhost:80/ || exit 1

CMD ["nginx", "-g", "daemon off;"]
