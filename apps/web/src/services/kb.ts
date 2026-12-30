/**
 * Knowledge Base API service — typed client for the KB module.
 */
import { api } from "@/lib/api";
import type { KbArticle } from "@/types";

const BASE = "/api/v1/kb/articles";

export const kbService = {
  /** List KB articles (supports ?q= search and ?tenantId=) */
  list: (params?: { q?: string; tenantId?: string }) => {
    const search = new URLSearchParams();
    if (params?.q) search.set("q", params.q);
    if (params?.tenantId) search.set("tenantId", params.tenantId);
    const path = search.toString() ? `${BASE}?${search.toString()}` : BASE;
    return api.get<{ data: KbArticle[] }>(path);
  },

  /** Get a single KB article by ID */
  get: (id: string) => api.get<KbArticle>(`${BASE}/${id}`),
};
