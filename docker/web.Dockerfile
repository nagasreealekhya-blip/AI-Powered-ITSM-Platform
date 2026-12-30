# =============================================================================
# ITSM Web - React + Vite Multi-Stage Dockerfile
# Stage 1: Build static assets (Node 22; Vite 8 requires Node 20.19+/22.12+)
# Stage 2: Serve with nginx
# =============================================================================

# ---- Stage 1: Build ----
FROM node:22-alpine AS builder

WORKDIR /usr/src/app

ARG VITE_API_URL=http://localhost:3000
ENV VITE_API_URL=${VITE_API_URL}

COPY apps/web/package*.json ./
RUN npm ci && npm cache clean --force

COPY apps/web/ ./
RUN npm run build

# Development target used by docker-compose
FROM builder AS dev
EXPOSE 5173
CMD ["npm", "run", "dev", "--", "--host"]

# ---- Stage 2: Serve ----
FROM nginx:1.25-alpine

# Remove default nginx config
RUN rm /etc/nginx/conf.d/default.conf

COPY --from=builder /usr/src/app/dist /usr/share/nginx/html
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=10s --start-period=10s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://localhost:80/ || exit 1

CMD ["nginx", "-g", "daemon off;"]
