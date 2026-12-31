import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import path from 'path';
import 'dotenv/config';

/**
 * Resolve the SQLite URL to an absolute path under <cwd>/prisma so that the
 * Prisma CLI (which resolves relative to the schema folder) and the running
 * process (which resolves relative to cwd) always touch the SAME database file.
 * PostgreSQL URLs are passed through untouched.
 */
function resolveDatasourceUrl(): string | undefined {
  const raw = process.env.DATABASE_URL;
  if (!raw) return undefined;
  if (raw.startsWith('file:')) {
    let file = raw.slice('file:'.length);
    if (file.startsWith('./')) file = file.slice(2);
    const abs = path.isAbsolute(file) ? file : path.join(process.cwd(), 'prisma', file);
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
