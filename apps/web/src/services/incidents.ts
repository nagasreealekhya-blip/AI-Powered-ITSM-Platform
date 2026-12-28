/**
 * Incident API service — typed client for the Incidents module.
 * Uses the shared `api` fetch wrapper (auth cookies, error handling).
 */
import { api } from '@/lib/api';
import type {
  Incident,
  PaginatedResponse,
  CreateIncidentRequest,
  UpdateIncidentRequest,
  ListIncidentsQuery,
  TicketComment,
  AddCommentRequest,
  TicketAttachment,
} from '@/types';

const BASE = '/api/v1/incidents';

export const incidentsService = {
  /** List tickets with filtering and pagination */
  list: (query: ListIncidentsQuery = {}) => {
    const params = new URLSearchParams();
    if (query.page !== undefined) params.set('page', String(query.page));
    if (query.limit !== undefined) params.set('limit', String(query.limit));
    if (query.status) params.set('status', query.status);
    if (query.assigneeId) params.set('assigneeId', query.assigneeId);
    if (query.categoryId) params.set('categoryId', query.categoryId);
    if (query.priorityId) params.set('priorityId', query.priorityId);
    if (query.search) params.set('search', query.search);
    if (query.sortBy) params.set('sortBy', query.sortBy);
    if (query.sortOrder) params.set('sortOrder', query.sortOrder);
    const path = params.toString() ? `${BASE}?${params.toString()}` : BASE;
    return api.get<PaginatedResponse<Incident>>(path);
  },

  /** Get a single ticket by ID */
  get: (id: string) => api.get<Incident>(`${BASE}/${id}`),

  /** Create a new ticket */
  create: (dto: CreateIncidentRequest) =>
    api.post<Incident>(BASE, dto),

  /** Update a ticket (partial) */
  update: (id: string, dto: UpdateIncidentRequest) =>
    api.patch<Incident>(`${BASE}/${id}`, dto),

  /** Add a comment to a ticket */
  addComment: (id: string, dto: AddCommentRequest) =>
    api.post<TicketComment>(`${BASE}/${id}/comments`, dto),

  /** Upload an attachment to a ticket */
  uploadAttachment: (id: string, file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    return api.post<TicketAttachment>(`${BASE}/${id}/attachments`, formData);
  },

  /** List active categories for the tenant (dropdown) */
  listCategories: () => api.get<Array<{ id: string; name: string }>>(
    `${BASE}/categories`,
  ),

  /** List active priorities for the tenant (dropdown) */
  listPriorities: () => api.get<Array<{ id: string; name: string; level: number; color: string }>>(
    `${BASE}/priorities`,
  ),
};
