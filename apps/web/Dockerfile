# syntax=docker/dockerfile:1
# ResolveIQ Web — builds the Vite SPA and serves it via Nginx.
# Build context MUST be the repository root:
#   docker build -f apps/web/Dockerfile -t resolveiq-web .

FROM node:20-alpine AS builder
WORKDIR /app

COPY package.json package-lock.json* ./
COPY apps/api/package.json apps/api/package.json
COPY apps/web/package.json apps/web/package.json
COPY packages/shared/package.json packages/shared/package.json
RUN npm ci --no-audit --no-fund

COPY packages/shared ./packages/shared
COPY apps/web ./apps/web
# Build the shared package (types/constants) then the web bundle
RUN npm run build -w @resolveiq/shared && npm run build -w @resolveiq/web

FROM nginx:1.27-alpine AS runtime
COPY apps/web/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/apps/web/dist /usr/share/nginx/html
EXPOSE 80
HEALTHCHECK --interval=15s --timeout=5s --retries=5 \
  CMD wget -qO- http://localhost/ >/dev/null 2>&1 || exit 1
CMD ["nginx", "-g", "daemon off;"]
