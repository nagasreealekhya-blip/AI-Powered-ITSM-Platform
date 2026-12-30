import { Injectable } from '@nestjs/common';
import Database from 'better-sqlite3';

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  passwordHash TEXT NOT NULL,
  firstName TEXT,
  lastName TEXT,
  role TEXT NOT NULL DEFAULT 'USER',
  status TEXT NOT NULL DEFAULT 'ACTIVE',
  createdAt TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS incidents (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT,
  severity TEXT NOT NULL DEFAULT 'P3',
  priority TEXT NOT NULL DEFAULT 'Medium',
  status TEXT NOT NULL DEFAULT 'New',
  category TEXT,
  creatorId TEXT NOT NULL,
  assigneeId TEXT,
  resolvedAt TEXT,
  closedAt TEXT,
  deletedAt TEXT,
  createdAt TEXT NOT NULL DEFAULT (datetime('now')),
  updatedAt TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (creatorId) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (assigneeId) REFERENCES users(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS cmdb_assets (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  type TEXT,
  manufacturer TEXT,
  serialNumber TEXT,
  status TEXT NOT NULL DEFAULT 'Active',
  location TEXT,
  ownerId TEXT,
  purchaseDate TEXT,
  warrantyExpiry TEXT,
  createdAt TEXT NOT NULL DEFAULT (datetime('now')),
  updatedAt TEXT NOT NULL DEFAULT (datetime('now')),
  deletedAt TEXT,
  FOREIGN KEY (ownerId) REFERENCES users(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS cmdb_configuration_items (
  id TEXT PRIMARY KEY,
  assetId TEXT,
  status TEXT,
  location TEXT,
  environment TEXT,
  notes TEXT,
  createdAt TEXT NOT NULL DEFAULT (datetime('now')),
  updatedAt TEXT NOT NULL DEFAULT (datetime('now')),
  deletedAt TEXT,
  FOREIGN KEY (assetId) REFERENCES cmdb_assets(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS cmdb_relationships (
  id TEXT PRIMARY KEY,
  sourceId TEXT NOT NULL,
  sourceType TEXT NOT NULL,
  targetId TEXT NOT NULL,
  targetType TEXT NOT NULL,
  kind TEXT NOT NULL,
  description TEXT,
  createdAt TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(sourceId, sourceType, targetId, targetType, kind)
);

CREATE TABLE IF NOT EXISTS refresh_tokens (
  id TEXT PRIMARY KEY,
  token_hash TEXT NOT NULL,
  user_id TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  expires_at TEXT NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
`;

let db: Database.Database | null = null;

@Injectable()
export class SQLiteService {
  onModuleInit() {
    const dbPath = process.env.SQLITE_DB_PATH || ':memory:';
    db = new Database(dbPath);
    db.exec(SCHEMA);
    // Triggers to keep updatedAt in sync
    db.exec(`
      CREATE TRIGGER IF NOT EXISTS incident_updated_at AFTER UPDATE ON incidents
      BEGIN
        UPDATE incidents SET updatedAt = datetime('now') WHERE rowid = NEW.rowid;
      END;
    `);
    db.exec(`
      CREATE TRIGGER IF NOT EXISTS asset_updated_at AFTER UPDATE ON cmdb_assets
      BEGIN
        UPDATE cmdb_assets SET updatedAt = datetime('now') WHERE rowid = NEW.rowid;
      END;
    `);
  }

  // -------------------------------------------------------------------------
  // Simple query helpers – return any (caller casts as needed)
  // -------------------------------------------------------------------------
  get(sql: string, params?: readonly any[]): any {
    const stmt = db!.prepare(sql);
    return stmt.get(...(params || []));
  }

  run(sql: string, params?: readonly any[]): { changes: number } {
    const stmt = db!.prepare(sql);
    return stmt.run(...(params || []));
  }

  all(sql: string, params?: readonly any[]): any[] {
    const stmt = db!.prepare(sql);
    return stmt.all(...(params || []));
  }

  prepare(sql: string): any {
    return db!.prepare(sql);
  }

  close() {
    if (db) {
      db.close();
      db = null;
    }
  }
}