import { Injectable, Logger } from '@nestjs/common';
import { SQLiteService } from '../../database/sqlite.service';

@Injectable()
export class CmdbService {
  private readonly logger = new Logger(CmdbService.name);
  private readonly sqlite = new SQLiteService();

  // -------------------------------------------------------------------------
  // Assets
  // -------------------------------------------------------------------------
  findAssets(): any[] {
    this.logger.log('Fetching assets');
    const rows = this.sqlite.all(`SELECT * FROM cmdb_assets`);
    return rows.map((r: any) => ({
      id: r.id,
      name: r.name,
      type: r.type,
      ownerId: r.ownerId,
      status: r.status,
      location: r.location,
      createdAt: new Date(r.createdAt),
      updatedAt: new Date(r.updatedAt),
    }));
  }

  createAsset(dto: { name: string; type: string; ownerId?: string }): any {
    this.logger.log(`Creating asset: ${dto.name}`);
    const id = Math.random().toString(36).substr(2, 9);
    const now = new Date().toISOString();
    const stmt = this.sqlite.prepare(`
      INSERT INTO cmdb_assets (id, name, type, ownerId, status, createdAt, updatedAt)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    stmt.run(id, dto.name, dto.type, dto.ownerId, 'Active', now, now);
    return { id, ...dto, status: 'Active', createdAt: new Date(), updatedAt: new Date() };
  }

  updateAsset(id: string, dto: Partial<{ name: string; type: string }>): any {
    this.logger.log(`Updating asset ${id}`);
    const existing = this.findAssets().find(a => a.id === id);
    if (!existing) return null;

    const now = new Date().toISOString();
    const updates: string[] = [];
    const params: any[] = [];

    if (dto.name !== undefined) {
      updates.push('name = ?');
      params.push(dto.name!);
    }
    if (dto.type !== undefined) {
      updates.push('type = ?');
      params.push(dto.type!);
    }

    if (updates.length === 0) return existing;

    params.push(id);
    params.push(now);
    const sql = `UPDATE cmdb_assets SET ${updates.join(', ')}, updatedAt = ? WHERE id = ?`;
    this.sqlite.run(sql, params);

    return this.findAssets().find(a => a.id === id);
  }

  removeAsset(id: string): boolean {
    this.logger.log(`Removing asset ${id}`);
    // Soft‑delete: set status to Retired
    const now = new Date().toISOString();
    const sql = `UPDATE cmdb_assets SET status = 'Retired', updatedAt = ? WHERE id = ?`;
    const result = this.sqlite.run(sql, [now, id]);
    return result.changes > 0;
  }

  // -------------------------------------------------------------------------
  // Configuration Items
  // -------------------------------------------------------------------------
  findConfigurationItems(): any[] {
    this.logger.log('Fetching configuration items');
    const rows = this.sqlite.all(`SELECT * FROM cmdb_configuration_items`);
    return rows.map((r: any) => ({
      id: r.id,
      assetId: r.assetId,
      status: r.status,
      location: r.location,
      environment: r.environment,
      notes: r.notes,
      createdAt: new Date(r.createdAt),
      updatedAt: new Date(r.updatedAt),
    }));
  }

  createConfigurationItem(dto: { assetId: string; status: string; location?: string }): any {
    this.logger.log(`Creating configuration item for asset ${dto.assetId}`);
    const id = Math.random().toString(36).substr(2, 9);
    const now = new Date().toISOString();
    const stmt = this.sqlite.prepare(`
      INSERT INTO cmdb_configuration_items (id, assetId, status, location, environment, createdAt, updatedAt)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    stmt.run(id, dto.assetId, dto.status, dto.location, undefined, now, now);
    return { id, ...dto, createdAt: new Date(), updatedAt: new Date() };
  }

  // -------------------------------------------------------------------------
  // Relationships
  // -------------------------------------------------------------------------
  createRelationship(dto: { sourceId: string; targetId: string; kind: string }): any {
    this.logger.log(`Creating relationship ${dto.kind} between ${dto.sourceId} and ${dto.targetId}`);
    const id = Math.random().toString(36).substr(2, 9);
    const now = new Date().toISOString();
    const stmt = this.sqlite.prepare(`
      INSERT INTO cmdb_relationships (id, sourceId, sourceType, targetId, targetType, kind, createdAt)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    // Assume source/target are assets for simplicity; store type as 'Asset'
    stmt.run(id, dto.sourceId, 'Asset', dto.targetId, 'Asset', dto.kind, now);
    return { id, ...dto };
  }
}