#!/bin/sh
set -e

cd /app/apps/api

# The committed Prisma schema defaults to SQLite for zero-config local dev.
# In Docker / production with a PostgreSQL URL, switch the provider, then
# (re)generate the client and synchronize the schema.
case "$DATABASE_URL" in
  postgres://*|postgresql://*)
    echo "[entrypoint] PostgreSQL detected — switching Prisma provider to postgresql"
    sed -i 's/provider = "sqlite"/provider = "postgresql"/' prisma/schema.prisma
    npx prisma generate --schema prisma/schema.prisma
    echo "[entrypoint] Synchronizing schema (prisma db push)"
    npx prisma db push --schema prisma/schema.prisma --skip-generate
    if [ "${RUN_SEED:-true}" = "true" ]; then
      echo "[entrypoint] Seeding demo data"
      npm run db:seed || echo "[entrypoint] Seed skipped/failed (may already be seeded)"
    fi
    ;;
  *)
    echo "[entrypoint] SQLite/other URL — ensuring client and schema"
    npx prisma generate --schema prisma/schema.prisma
    npx prisma db push --schema prisma/schema.prisma --skip-generate
    ;;
esac

echo "[entrypoint] Starting ResolveIQ API"
exec node dist/main.js
