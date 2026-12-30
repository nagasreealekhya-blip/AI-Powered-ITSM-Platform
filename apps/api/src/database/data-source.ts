/**
 * Single TypeORM DataSource definition shared by the NestJS app (via the same
 * env contract), the TypeORM CLI (migrations) and the seed script.
 *
 * CLI usage:
 *   npm run migration:run
 *   npm run migration:revert
 */
import 'reflect-metadata';
import * as fs from 'fs';
import * as path from 'path';
import { DataSource, DataSourceOptions } from 'typeorm';

function parseEnvFile(filePath: string): Record<string, string> {
  const values: Record<string, string> = {};
  if (!fs.existsSync(filePath)) return values;
  const content = fs.readFileSync(filePath, 'utf8');
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIndex = line.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = line.slice(0, eqIndex).trim();
    let value = line.slice(eqIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    values[key] = value;
  }
  return values;
}

/**
 * Loads .env.<NODE_ENV> and .env from the repository root (and apps/api) without
 * overwriting variables already present in process.env.
 */
export function loadEnvFiles(): void {
  // apps/api/src/database and apps/api/dist/database are both 3 levels below the repo root.
  const repoRoot = path.resolve(__dirname, '../../../..');
  const apiRoot = path.resolve(__dirname, '../..');
  const nodeEnv = process.env.NODE_ENV || 'development';
  const candidates = [
    path.join(repoRoot, `.env.${nodeEnv}`),
    path.join(repoRoot, '.env'),
    path.join(apiRoot, `.env.${nodeEnv}`),
    path.join(apiRoot, '.env'),
  ];
  for (const file of candidates) {
    const values = parseEnvFile(file);
    for (const [key, value] of Object.entries(values)) {
      if (process.env[key] === undefined || process.env[key] === '') {
        process.env[key] = value;
      }
    }
  }
}

export function getDatabaseOptions(env: NodeJS.ProcessEnv = process.env): DataSourceOptions {
  return {
    type: 'postgres',
    host: env.DATABASE_HOST || 'localhost',
    port: parseInt(env.DATABASE_PORT ?? '5432', 10),
    username: env.DATABASE_USER,
    password: env.DATABASE_PASSWORD ?? '',
    database: env.DATABASE_NAME,
    ssl: env.DATABASE_SSL === 'true' ? { rejectUnauthorized: false } : false,
    entities: [path.join(__dirname, '..', '**', '*.entity{.ts,.js}')],
    migrations: [path.join(__dirname, 'migrations', '*{.ts,.js}')],
    synchronize: false,
    logging: env.NODE_ENV === 'development',
  };
}

loadEnvFiles();

export const AppDataSource = new DataSource(getDatabaseOptions());
export default AppDataSource;
