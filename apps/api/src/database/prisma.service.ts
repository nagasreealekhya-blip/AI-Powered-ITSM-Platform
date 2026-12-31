import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import path from 'path';
import 'dotenv/config';

/**
 * Resolve the SQLite URL to an absolute path under the API workspace's
 * `prisma/` folder so that the Prisma CLI (which resolves relative to the
 * schema folder), the seed script and the running process always touch the
 * SAME database file — regardless of the directory the process was started
 * from. PostgreSQL URLs are passed through untouched.
 */
function resolveDatasourceUrl(): string | undefined {
  const raw = process.env.DATABASE_URL;
  if (!raw) return undefined;
  if (raw.startsWith('file:')) {
    const file = raw.slice('file:'.length);
    if (path.isAbsolute(file)) return `file:${file.replace(/\\/g, '/')}`;
    // __dirname is apps/api/src/database (ts-node) or apps/api/dist/database (compiled).
    const prismaDir = path.resolve(__dirname, '..', '..', 'prisma');
    const abs = path.resolve(prismaDir, file);
    return `file:${abs.replace(/\\/g, '/')}`;
  }
  return raw;
}

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PrismaService.name);

  constructor() {
    const url = resolveDatasourceUrl();
    super({
      datasources: url ? { db: { url } } : undefined,
      log: process.env.NODE_ENV === 'production' ? ['error'] : ['error', 'warn'],
    });
  }

  async onModuleInit(): Promise<void> {
    await this.$connect();
    this.logger.log('Database connection established');
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}
