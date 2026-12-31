export * from './enums';
export * from './permissions';

/** Standard API list response envelope. */
export interface Paginated<T> {
  data: T[];
  meta: {
    total: number;
    page: number;
    pageSize: number;
    totalPages: number;
  };
}

export interface ApiError {
  statusCode: number;
  message: string;
  error: string;
  code?: string;
  details?: unknown;
  requestId?: string;
}

export const APP_NAME = 'ResolveIQ';
export const API_PREFIX = 'api/v1';
export const DEFAULT_TENANT_ID = 'tenant-default';
