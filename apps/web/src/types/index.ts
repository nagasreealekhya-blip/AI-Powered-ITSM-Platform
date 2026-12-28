/**
 * Shared TypeScript types for the ITSM Platform frontend.
 * Mirrors the NestJS backend DTOs to keep the frontend type-safe.
 */

/* ------------------------------------------------------------------ */
/* Common                                                             */
/* ------------------------------------------------------------------ */

export interface PaginatedResponse<T> {
  data: T[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export interface ApiError {
  message: string;
  status: number;
  traceId?: string;
}

/* ------------------------------------------------------------------ */
/* Auth                                                               */
/* ------------------------------------------------------------------ */

export interface User {
  id: string;
  email: string;
  firstName?: string;
  lastName?: string;
  fullName?: string;
  roles: string[];
  permissions: string[];
  tenantId: string;
  mfaEnabled?: boolean;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
}

/* ------------------------------------------------------------------ */
/* Incidents                                                          */
/* ------------------------------------------------------------------ */

export interface TicketPriority {
  id: string;
  name: string;
  level: number;
  color: string;
  slaResponseMinutes: number;
  slaResolutionMinutes: number;
}

export interface TicketCategory {
  id: string;
  name: string;
  slug: string;
  description?: string;
}

export interface TicketAssignee {
  id: string;
  name: string;
  email?: string;
}

export interface TicketRequester {
  id: string;
  name: string;
  email?: string;
}

export interface Incident {
  id: string;
  ticketNumber: string;
  title: string;
  description: string;
  status: string;
  priority: TicketPriority | null;
  category: TicketCategory | null;
  requester: TicketRequester;
  assignee: TicketAssignee | null;
  aiSuggestions: Record<string, number>;
  aiRequiresConfirmation: boolean;
  slaDueAt: string;
  slaBreached: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateIncidentRequest {
  title: string;
  description: string;
  categoryId?: string;
  priorityId?: string;
  source?: string;
}

export interface UpdateIncidentRequest {
  status?: string;
  assigneeId?: string;
  categoryId?: string;
  priorityId?: string;
  reason?: string;
}

export interface ListIncidentsQuery {
  page?: number;
  limit?: number;
  status?: string;
  assigneeId?: string;
  categoryId?: string;
  priorityId?: string;
  search?: string;
  sortBy?: string;
  sortOrder?: string;
}

export interface TicketComment {
  id: string;
  ticketId: string;
  authorId: string;
  authorName?: string;
  body: string;
  isInternal: boolean;
  createdAt: string;
}

export interface AddCommentRequest {
  body: string;
  isInternal?: boolean;
}

export interface TicketAttachment {
  id: string;
  ticketId: string;
  uploaderId: string;
  filename: string;
  originalFilename: string;
  mimeType: string;
  sizeBytes: number;
  storagePath: string;
  virusScanStatus: string;
  createdAt: string;
}

/* ------------------------------------------------------------------ */
/* Knowledge Base                                                     */
/* ------------------------------------------------------------------ */

export interface KbArticle {
  id: string;
  title: string;
  summary: string;
  content?: string;
  category?: string;
  tags?: string[];
  viewCount?: number;
  createdAt: string;
  updatedAt: string;
}

/* ------------------------------------------------------------------ */
/* AI Chatbot                                                         */
/* ------------------------------------------------------------------ */

export interface ChatbotMessage {
  message: string;
  tenantId: string;
  conversationId?: string;
  userId?: string;
}

export interface KbMatch {
  id: string;
  title: string;
  summary: string;
  relevance: number;
}

export interface ChatbotResponse {
  reply: string;
  kbMatches: KbMatch[];
  shouldEscalate: boolean;
  escalationReason?: string;
  conversationId: string;
}

/* ------------------------------------------------------------------ */
/* Analytics                                                          */
/* ------------------------------------------------------------------ */

export interface DashboardStats {
  totalTickets: number;
  openTickets: number;
  resolvedTickets: number;
  breachedSla: number;
  avgResolutionTime: number;
  ticketsByPriority: Record<string, number>;
  ticketsByStatus: Record<string, number>;
  ticketsByCategory: Record<string, number>;
}
