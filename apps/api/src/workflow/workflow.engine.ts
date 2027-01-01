/**
 * Pure condition/action evaluation for the workflow rules engine.
 * Kept free of Nest/Prisma so it can be unit-tested directly.
 */

export interface WorkflowCondition {
  field: string;
  operator: string;
  value?: unknown;
}

export interface WorkflowAction {
  type: string;
  value?: unknown;
  userId?: string;
  teamId?: string;
}

/** Resolve a field on an entity, transparently parsing JSON-encoded arrays (tags). */
export function resolveField(entity: Record<string, any> | null | undefined, field: string): unknown {
  if (!entity || !field) return undefined;
  if (field.includes('.')) {
    return field.split('.').reduce<any>((acc, key) => (acc == null ? undefined : acc[key]), entity);
  }
  let value = entity[field];
  if (field === 'tags' && typeof value === 'string') {
    try {
      value = JSON.parse(value);
    } catch {
      /* keep raw string */
    }
  }
  return value;
}

function asString(value: unknown): string {
  if (Array.isArray(value)) return value.map((v) => String(v).toLowerCase()).join(',');
  return String(value ?? '').toLowerCase();
}

export function evalCondition(cond: WorkflowCondition, entity: Record<string, any>): boolean {
  const raw = resolveField(entity, cond.field);
  const expected = cond.value;
  const op = (cond.operator || 'equals').toLowerCase();

  switch (op) {
    case 'equals':
    case 'eq':
      return asString(raw) === asString(expected);
    case 'notequals':
    case 'ne':
      return asString(raw) !== asString(expected);
    case 'contains':
      return asString(raw).includes(asString(expected));
    case 'notcontains':
      return !asString(raw).includes(asString(expected));
    case 'in': {
      const list = Array.isArray(expected) ? expected.map((v) => String(v).toLowerCase()) : String(expected ?? '').split(',').map((s) => s.trim().toLowerCase());
      if (Array.isArray(raw)) return raw.some((v) => list.includes(String(v).toLowerCase()));
      return list.includes(asString(raw));
    }
    case 'notin': {
      const list = Array.isArray(expected) ? expected.map((v) => String(v).toLowerCase()) : String(expected ?? '').split(',').map((s) => s.trim().toLowerCase());
      if (Array.isArray(raw)) return !raw.some((v) => list.includes(String(v).toLowerCase()));
      return !list.includes(asString(raw));
    }
    case 'gt':
      return Number(raw) > Number(expected);
    case 'gte':
      return Number(raw) >= Number(expected);
    case 'lt':
      return Number(raw) < Number(expected);
    case 'lte':
      return Number(raw) <= Number(expected);
    case 'empty':
      return raw === null || raw === undefined || raw === '' || (Array.isArray(raw) && raw.length === 0);
    case 'notempty':
      return !(raw === null || raw === undefined || raw === '' || (Array.isArray(raw) && raw.length === 0));
    default:
      // Unknown operators fail closed rather than matching everything.
      return false;
  }
}

/** All conditions must match (AND). An empty condition list matches. */
export function matchConditions(conditions: WorkflowCondition[] | undefined | null, entity: Record<string, any>): boolean {
  if (!conditions || conditions.length === 0) return true;
  return conditions.every((c) => evalCondition(c, entity));
}

export function parseJsonArray<T>(raw: unknown): T[] {
  if (Array.isArray(raw)) return raw as T[];
  if (typeof raw !== 'string' || !raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}
