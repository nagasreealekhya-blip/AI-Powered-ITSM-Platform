import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { roleHasPermission, type Permission } from '@resolveiq/shared';
import { PrismaService } from '../database/prisma.service';
import { AuditService } from '../audit/audit.service';
import { OutboxService } from '../outbox/outbox.service';
import { buildMeta, parsePagination, type PageQuery } from '../common/pagination';
import type { AuthUser } from '../common/auth-user';
import { RESOURCE_REGISTRY, STAFF_ROLES, type ResourceConfig } from './resource.registry';
import { WorkflowService, type WorkflowEntity } from '../workflow/workflow.service';

const SYSTEM_FIELDS = new Set(['id', 'createdAt', 'updatedAt', 'deletedAt', 'tenantId']);

export interface RequestMeta {
  ip?: string;
  userAgent?: string;
  requestId?: string;
}

@Injectable()
export class ResourcesService {
  private fieldCache = new Map<string, Map<string, any>>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly outbox: OutboxService,
    private readonly workflow: WorkflowService,
  ) {}

  /** Map a generic resource model to a workflow entity, if automation applies. */
  private workflowEntity(config: ResourceConfig): WorkflowEntity | null {
    if (config.model === 'serviceRequest') return 'REQUEST';
    if (config.model === 'changeRequest') return 'CHANGE';
    return null;
  }

  // ---------------------------------------------------------------------------
  // Model metadata (Prisma DMMF)
  // ---------------------------------------------------------------------------
  private pascalName(config: ResourceConfig): string {
    return config.model.charAt(0).toUpperCase() + config.model.slice(1);
  }

  private fields(config: ResourceConfig): Map<string, any> {
    const name = this.pascalName(config);
    if (this.fieldCache.has(name)) return this.fieldCache.get(name)!;
    const dmmf = (Prisma as any).dmmf;
    const model = dmmf?.datamodel?.models?.find((m: any) => m.name === name);
    const map = new Map<string, any>((model?.fields ?? []).map((f: any) => [f.name, f]));
    this.fieldCache.set(name, map);
    return map;
  }

  private delegate(config: ResourceConfig): any {
    const d = (this.prisma as any)[config.model];
    if (!d) throw new BadRequestException(`Unknown resource model: ${config.model}`);
    return d;
  }

  // ---------------------------------------------------------------------------
  // Authorization
  // ---------------------------------------------------------------------------
  authorize(user: AuthUser | undefined, config: ResourceConfig, action: 'read' | 'create' | 'update' | 'delete') {
    if (!user) throw new ForbiddenException('Authentication required');

    const perm: Permission | undefined =
      action === 'read'
        ? config.readPerm
        : action === 'create'
          ? config.createPerm ?? config.writePerm
          : action === 'update'
            ? config.updatePerm ?? config.writePerm
            : config.deletePerm ?? config.writePerm;

    if (perm) {
      if (!roleHasPermission(user.role, perm)) {
        throw new ForbiddenException(`Missing permission: ${perm}`);
      }
      return;
    }

    // No explicit permission: reads are open to authenticated users.
    if (action === 'read') return;

    const staff = STAFF_ROLES.includes(user.role);
    const selfService = Boolean(config.ownerField || config.ownerCreateField);
    if (!staff && !selfService) {
      throw new ForbiddenException('A staff role is required to modify this resource');
    }
  }

  // ---------------------------------------------------------------------------
  // Value coercion / JSON
  // ---------------------------------------------------------------------------
  private coerce(field: any, value: any): any {
    if (value === undefined || value === null) return value;
    const type = field?.type;
    if (type === 'Int') return typeof value === 'number' ? value : parseInt(String(value), 10) || 0;
    if (type === 'Float' || type === 'Decimal') return typeof value === 'number' ? value : Number(value) || 0;
    if (type === 'Boolean') return value === true || value === 'true' || value === 1 || value === '1';
    if (type === 'DateTime' && typeof value === 'string') {
      const d = new Date(value);
      return isNaN(d.getTime()) ? value : d;
    }
    return value;
  }

  private serializeJson(config: ResourceConfig, data: Record<string, any>): void {
    for (const key of config.jsonFields ?? []) {
      if (data[key] !== undefined && data[key] !== null && typeof data[key] !== 'string') {
        data[key] = JSON.stringify(data[key]);
      }
    }
  }

  private hydrate(config: ResourceConfig, row: any): any {
    if (!row) return row;
    for (const key of config.jsonFields ?? []) {
      if (typeof row[key] === 'string') {
        try {
          row[key] = JSON.parse(row[key]);
        } catch {
          /* keep raw string */
        }
      }
    }
    return row;
  }

  private writableFields(config: ResourceConfig, user?: AuthUser): string[] {
    let fields: string[];
    if (config.writable) {
      fields = config.writable;
    } else {
      const dmmf = this.fields(config);
      fields = [...dmmf.values()]
        .filter((f) => f.kind === 'scalar' && !SYSTEM_FIELDS.has(f.name))
        .filter((f) => !(config.numberPrefix && f.name === 'number'))
        .map((f) => f.name);
    }
    // Self-service callers may only write the explicitly allowed fields, even
    // though the model exposes more scalar columns (status, approvals, ...).
    if (user && !STAFF_ROLES.includes(user.role) && config.selfWritable) {
      const self = new Set(config.selfWritable);
      fields = fields.filter((f) => self.has(f));
    }
    return fields;
  }

  private buildWriteData(config: ResourceConfig, body: any, user?: AuthUser): Record<string, any> {
    const allowed = new Set(this.writableFields(config, user));
    const fields = this.fields(config);
    const data: Record<string, any> = {};
    for (const [key, raw] of Object.entries(body ?? {})) {
      if (!allowed.has(key)) continue;
      const field = fields.get(key);
      data[key] = this.coerce(field, raw);
    }
    this.serializeJson(config, data);
    return data;
  }

  // ---------------------------------------------------------------------------
  // Where clause
  // ---------------------------------------------------------------------------
  private async buildWhere(config: ResourceConfig, query: PageQuery, user: AuthUser): Promise<any> {
    const where: any = {};
    const fields = this.fields(config);

    if (config.tenantScoped !== false && fields.has('tenantId')) {
      where.tenantId = user.tenantId ?? 'tenant-default';
    }
    if (config.softDelete && fields.has('deletedAt')) {
      where.deletedAt = null;
    }
    if (config.ownerField && !STAFF_ROLES.includes(user.role)) {
      where[config.ownerField] = user.id;
    }

    // Non-staff visibility restrictions (internal notes, drafts, ...).
    if (!STAFF_ROLES.includes(user.role)) {
      if (config.visibilityField) {
        where[config.visibilityField] = config.publicValue ?? 'PUBLIC';
      }
      if (config.publicWhere) Object.assign(where, config.publicWhere);
    }

    const p = parsePagination(query);
    if (p.search && config.search?.length) {
      where.OR = config.search.map((f) => ({ [f]: { contains: p.search } }));
    }

    for (const key of config.filters ?? []) {
      const raw = (query as any)[key];
      if (raw === undefined || raw === '' || raw === null) continue;
      where[key] = this.coerce(fields.get(key), raw);
    }

    // Generic date range on createdAt
    const createdFrom = (query as any).createdFrom;
    const createdTo = (query as any).createdTo;
    if (createdFrom || createdTo) {
      where.createdAt = {};
      if (createdFrom) where.createdAt.gte = new Date(createdFrom);
      if (createdTo) where.createdAt.lte = new Date(createdTo);
    }

    return where;
  }

  // ---------------------------------------------------------------------------
  // CRUD
  // ---------------------------------------------------------------------------
  async list(key: string, config: ResourceConfig, query: PageQuery, user: AuthUser) {
    this.authorize(user, config, 'read');
    const p = parsePagination(query);
    const where = await this.buildWhere(config, query, user);
    const delegate = this.delegate(config);
    const fields = this.fields(config);

    const orderBy: any = {};
    const sortBy = p.sortBy && fields.has(p.sortBy) ? p.sortBy : config.defaultSort ?? 'createdAt';
    orderBy[sortBy] = p.sortOrder;

    const [rows, total] = await Promise.all([
      delegate.findMany({ where, skip: p.skip, take: p.take, orderBy }),
      delegate.count({ where }),
    ]);

    return {
      data: rows.map((r: any) => this.hydrate(config, r)),
      meta: buildMeta(total, p.page, p.pageSize),
    };
  }

  async findOne(key: string, config: ResourceConfig, id: string, user: AuthUser) {
    this.authorize(user, config, 'read');
    const where = await this.buildWhere(config, {}, user);
    const row = await this.delegate(config).findFirst({ where: { ...where, id } });
    if (!row) throw new NotFoundException(`${config.label} record not found`);
    return this.hydrate(config, row);
  }

  private async nextNumber(config: ResourceConfig, user: AuthUser): Promise<string | undefined> {
    if (!config.numberPrefix) return undefined;
    const year = new Date().getFullYear();
    const count = await this.delegate(config).count({
      where: { tenantId: user.tenantId ?? 'tenant-default' },
    });
    return `${config.numberPrefix}-${year}-${String(count + 1).padStart(6, '0')}`;
  }

  async create(key: string, config: ResourceConfig, body: any, user: AuthUser, meta?: RequestMeta) {
    this.authorize(user, config, 'create');
    const fields = this.fields(config);
    const data = this.buildWriteData(config, body, user);

    if (fields.has('tenantId')) data.tenantId = user.tenantId ?? 'tenant-default';
    if (config.ownerCreateField) {
      // Never trust a client-supplied owner/requester id for self-service users.
      if (!STAFF_ROLES.includes(user.role)) data[config.ownerCreateField] = user.id;
      else if (!data[config.ownerCreateField]) data[config.ownerCreateField] = user.id;
    }
    if (config.numberPrefix && fields.has('number') && !data.number) {
      data.number = await this.nextNumber(config, user);
    }

    // Numbered resources derive their business number from a count; retry a
    // unique-constraint collision instead of failing the request.
    let row: any;
    for (let attempt = 0; attempt < 4; attempt++) {
      try {
        row = await this.delegate(config).create({ data });
        break;
      } catch (e) {
        if (
          e instanceof Prisma.PrismaClientKnownRequestError &&
          e.code === 'P2002' &&
          config.numberPrefix &&
          attempt < 3
        ) {
          data.number = await this.nextNumber(config, user);
          continue;
        }
        throw e;
      }
    }
    const hydrated = this.hydrate(config, row);

    await this.audit.log({
      action: 'CREATE', resourceType: config.model, resourceId: row.id,
      description: `Created ${config.label}`, user, ...meta,
    });
    await this.outbox.record({
      aggregateType: config.model, aggregateId: row.id,
      eventType: `${config.model}.created`, payload: hydrated, tenantId: user.tenantId,
    });
    const createdEntity = this.workflowEntity(config);
    if (createdEntity) await this.workflow.run(createdEntity, 'CREATE', row, user);
    return hydrated;
  }

  async update(key: string, config: ResourceConfig, id: string, body: any, user: AuthUser, meta?: RequestMeta) {
    this.authorize(user, config, 'update');
    const where = await this.buildWhere(config, {}, user);
    const existing = await this.delegate(config).findFirst({ where: { ...where, id } });
    if (!existing) throw new NotFoundException(`${config.label} record not found`);

    const data = this.buildWriteData(config, body, user);
    if (Object.keys(data).length === 0) return this.hydrate(config, existing);

    const row = await this.delegate(config).update({ where: { id }, data });
    const hydrated = this.hydrate(config, row);

    await this.audit.log({
      action: 'UPDATE', resourceType: config.model, resourceId: id,
      description: `Updated ${config.label}`, metadata: data, user, ...meta,
    });
    await this.outbox.record({
      aggregateType: config.model, aggregateId: id,
      eventType: `${config.model}.updated`, payload: hydrated, tenantId: user.tenantId,
    });
    const updatedEntity = this.workflowEntity(config);
    if (updatedEntity) await this.workflow.run(updatedEntity, 'UPDATE', row, user);
    return hydrated;
  }

  async remove(key: string, config: ResourceConfig, id: string, user: AuthUser, meta?: RequestMeta) {
    this.authorize(user, config, 'delete');
    const where = await this.buildWhere(config, {}, user);
    const existing = await this.delegate(config).findFirst({ where: { ...where, id } });
    if (!existing) throw new NotFoundException(`${config.label} record not found`);

    if (config.softDelete && this.fields(config).has('deletedAt')) {
      await this.delegate(config).update({ where: { id }, data: { deletedAt: new Date() } });
    } else {
      await this.delegate(config).delete({ where: { id } });
    }

    await this.audit.log({
      action: 'DELETE', resourceType: config.model, resourceId: id,
      description: `Deleted ${config.label}`, user, ...meta,
    });
    await this.outbox.record({
      aggregateType: config.model, aggregateId: id,
      eventType: `${config.model}.deleted`, payload: { id }, tenantId: user.tenantId,
    });
    return { success: true, id };
  }

  index() {
    return Object.entries(RESOURCE_REGISTRY).map(([key, c]) => ({
      key,
      label: c.label,
      model: c.model,
      search: c.search ?? [],
      filters: c.filters ?? [],
      readonly: Boolean(c.readonly),
      softDelete: Boolean(c.softDelete),
    }));
  }
}
