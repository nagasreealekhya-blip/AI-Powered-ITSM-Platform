#!/usr/bin/env node
/**
 * Backup/Restore Script — PostgreSQL database backup and restoration.
 *
 * Usage:
   # Backup
   node scripts/backup.js --action backup --file ./backups/itsm-$(date +%F).sql
   
   # Restore
   node scripts/backup.js --action restore --file ./backups/itsm-2026-12-30.sql
   
   # List backups
   node scripts/backup.js --action list --dir ./backups
 *
 * Requires: pg_dump (backup), psql (restore) — provided by PostgreSQL client tools.
 * Reads connection info from environment variables (same as API config).
 */

import { execSync } from 'child_process';
import { existsSync, mkdirSync, readdirSync, statSync } from 'fs';
import { join } from 'path';

const BACKUP_DIR = process.env.BACKUP_DIR ?? join(process.cwd(), 'backups');

function getDbConfig() {
  return {
    host: process.env.DATABASE_HOST ?? 'localhost',
    port: process.env.DATABASE_PORT ?? '5432',
    user: process.env.DATABASE_USER ?? 'itsm_user',
    password: process.env.DATABASE_PASSWORD ?? '',
    database: process.env.DATABASE_NAME ?? 'itsm_db',
  };
}

function envForPg(config: Record<string, string>) {
  return { ...process.env, PGPASSWORD: config.password };
}

function runBackup(filePath: string) {
  const config = getDbConfig();
  const dir = join(filePath, '..');
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });

  const cmd = `pg_dump -h ${config.host} -p ${config.port} -U ${config.user} -d ${config.database} --no-owner --no-privileges --verbose -f "${filePath}"`;

  console.log(`📦 Backing up database "${config.database}" to ${filePath}...`);
  execSync(cmd, { env: envForPg(config), stdio: 'inherit' });
  console.log(`✅ Backup complete: ${filePath}`);
}

function runRestore(filePath: string) {
  if (!existsSync(filePath)) {
    console.error(`❌ Backup file not found: ${filePath}`);
    process.exit(1);
  }

  const config = getDbConfig();
  console.log(`🔄 Restoring database "${config.database}" from ${filePath}...`);

  // Drop and recreate the database
  execSync(
    `psql -h ${config.host} -p ${config.port} -U ${config.user} -d postgres -c "DROP DATABASE IF EXISTS ${config.database} WITH (FORCE);"`,
    { env: envForPg(config), stdio: 'inherit' },
  );
  execSync(
    `psql -h ${config.host} -p ${config.port} -U ${config.user} -d postgres -c "CREATE DATABASE ${config.database};"`,
    { env: envForPg(config), stdio: 'inherit' },
  );

  const cmd = `psql -h ${config.host} -p ${config.port} -U ${config.user} -d ${config.database} -f "${filePath}"`;
  execSync(cmd, { env: envForPg(config), stdio: 'inherit' });
  console.log(`✅ Restore complete`);
}

function runList(dir: string) {
  if (!existsSync(dir)) {
    console.log(`📁 No backup directory at ${dir}`);
    return;
  }

  const files = readdirSync(dir)
    .filter((f) => f.endsWith('.sql') || f.endsWith('.sql.gz'))
    .map((f) => join(dir, f))
    .filter((f) => statSync(f).isFile())
    .sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs);

  console.log(`📋 Available backups in ${dir}:`);
  for (const f of files) {
    const stat = statSync(f);
    const size = (stat.size / 1024 / 1024).toFixed(2);
    const date = stat.mtime.toISOString();
    console.log(`  ${f}  (${size} MB, ${date})`);
  }
}

function main() {
  const args = process.argv.slice(2);
  const action = args[0];
  const fileOrDir = args[1];

  switch (action) {
    case 'backup': {
      const file = fileOrDir ?? join(BACKUP_DIR, `itsm-${new Date().toISOString().slice(0, 10)}.sql`);
      runBackup(file);
      break;
    }
    case 'restore': {
      if (!fileOrDir) {
        console.error('❌ Usage: node scripts/backup.js restore <file.sql>');
        process.exit(1);
      }
      runRestore(fileOrDir);
      break;
    }
    case 'list': {
      runList(fileOrDir ?? BACKUP_DIR);
      break;
    }
    default:
      console.error('❌ Unknown action. Usage:');
      console.error('  node scripts/backup.js backup [file.sql]');
      console.error('  node scripts/backup.js restore <file.sql>');
      console.error('  node scripts/backup.js list [dir]');
      process.exit(1);
  }
}

main();
