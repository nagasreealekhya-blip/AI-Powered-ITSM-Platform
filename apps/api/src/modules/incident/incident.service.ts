import { Injectable, Logger } from '@nestjs/common';
import { SQLiteService } from '../../database/sqlite.service';
import { Incident } from '../../models/incident.model';
import { IncidentCreateDto } from './incident-create.dto';

@Injectable()
export class IncidentService {
  private readonly logger = new Logger(IncidentService.name);
  private readonly sqlite = new SQLiteService();

  // -------------------------------------------------------------------------
  // Helpers – map DB row → Incident interface
  // -------------------------------------------------------------------------
  private mapRow(row: any): Incident {
    return {
      id: row.id,
      title: row.title,
      description: row.description,
      severity: row.severity,
      priority: row.priority,
      categoryId: row.category,
      status: row.status,
      requester: { id: row.creatorId, name: 'System' } as any,
      requesterId: row.creatorId,
      assignee: row.assigneeId ? { id: row.assigneeId, name: 'Unassigned' } : undefined,
      assigneeId: row.assigneeId,
      createdAt: new Date(row.createdAt),
      updatedAt: new Date(row.updatedAt),
      resolvedAt: row.resolvedAt ? new Date(row.resolvedAt) : undefined,
      closedAt: row.closedAt ? new Date(row.closedAt) : undefined,
    };
  }

  // -------------------------------------------------------------------------
  // CREATE
  // -------------------------------------------------------------------------
  create(dto: IncidentCreateDto) {
    const id = Math.random().toString(36).substr(2, 9);
    const now = new Date().toISOString();
    const incident: Incident = {
      id,
      title: dto.title,
      description: dto.description,
      severity: dto.severity || 'P3',
      priority: dto.priority || 'Medium',
      categoryId: dto.categoryId,
      status: 'New',
      requester: { id: 'system', name: 'System' } as any,
      requesterId: 'system',
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    // Persist to SQLite
    const stmt = this.sqlite.prepare(`
      INSERT INTO incidents (id, title, description, severity, priority, category, status, creatorId, assigneeId, createdAt, updatedAt)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    stmt.run(
      incident.id,
      incident.title,
      incident.description,
      incident.severity,
      incident.priority,
      incident.categoryId,
      incident.status,
      incident.requesterId,
      incident.assigneeId,
      now,
      now,
    );

    this.logger.log(`Incident created: ${id} (stored in SQLite)`);
    return incident;
  }

  // -------------------------------------------------------------------------
  // FIND ALL – with optional pagination & filtering
  // -------------------------------------------------------------------------
  findAll(page = 1, pageSize = 50, filters?: { status?: string; severity?: string }) {
    let sql = 'SELECT * FROM incidents';
    const params: any[] = [];
    const conditions: string[] = [];

    if (filters?.status) {
      conditions.push('status = ?');
      params.push(filters.status);
    }
    if (filters?.severity) {
      conditions.push('severity = ?');
      params.push(filters.severity);
    }

    if (conditions.length > 0) {
      sql += ' WHERE ' + conditions.join(' AND ');
    }

    // Simple pagination – offset based
    const offset = (page - 1) * pageSize;
    sql += ' ORDER BY createdAt DESC LIMIT ? OFFSET ?';
    params.push(pageSize, offset);

    const rows = this.sqlite.all(sql, params) as any[];
    return rows.map((r: any) => this.mapRow(r));
  }

  // -------------------------------------------------------------------------
  // FIND ONE
  // -------------------------------------------------------------------------
  findOne(id: string): Incident | null {
    const sql = 'SELECT * FROM incidents WHERE id = ?';
    const row = this.sqlite.get(sql, [id]) as any;
    return row ? this.mapRow(row) : null;
  }

  // -------------------------------------------------------------------------
  // UPDATE
  // -------------------------------------------------------------------------
  update(id: string, dto: Partial<IncidentCreateDto>): Incident | null {
    const existing = this.findOne(id);
    if (!existing) return null;

    const now = new Date().toISOString();
    const updates: string[] = [];
    const params: any[] = [];

    if (dto.title !== undefined) {
      updates.push('title = ?');
      params.push(dto.title!);
    }
    if (dto.description !== undefined) {
      updates.push('description = ?');
      params.push(dto.description!);
    }
    if (dto.severity !== undefined) {
      updates.push('severity = ?');
      params.push(dto.severity!);
    }
    if (dto.priority !== undefined) {
      updates.push('priority = ?');
      params.push(dto.priority!);
    }
    if (dto.categoryId !== undefined) {
      updates.push('category = ?');
      params.push(dto.categoryId!);
    }
    // status can be updated too
    if (dto.status !== undefined) {
      updates.push('status = ?');
      params.push(dto.status!);
    }

    // If nothing to update, return existing
    if (updates.length === 0) return existing;

    params.push(id);
    const sql = `UPDATE incidents SET ${updates.join(', ')}, updatedAt = ? WHERE id = ?`;
    const finalParams = [...params, now, id];
    this.sqlite.run(sql, finalParams);

    this.logger.log(`Incident updated: ${id}`);
    return this.findOne(id);
  }

  // -------------------------------------------------------------------------
  // REMOVE (soft‑delete via deletedAt)
  // -------------------------------------------------------------------------
  remove(id: string): boolean {
    const existing = this.findOne(id);
    if (!existing) return false;

    const now = new Date().toISOString();
    const sql = `UPDATE incidents SET deletedAt = ?, updatedAt = ? WHERE id = ?`;
    this.sqlite.run(sql, [now, now, id]);

    this.logger.log(`Incident soft‑deleted: ${id}`);
    return true;
  }
}