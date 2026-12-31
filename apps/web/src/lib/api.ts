import axios, { AxiosError, type AxiosRequestConfig } from 'axios';

export const API_BASE =
  (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, '') || '/api/v1';

const ACCESS_KEY = 'riq_access_token';
const REFRESH_KEY = 'riq_refresh_token';

export const tokenStore = {
  getAccess: () => localStorage.getItem(ACCESS_KEY),
  getRefresh: () => localStorage.getItem(REFRESH_KEY),
  set: (access: string, refresh?: string) => {
    localStorage.setItem(ACCESS_KEY, access);
    if (refresh) localStorage.setItem(REFRESH_KEY, refresh);
  },
  clear: () => {
    localStorage.removeItem(ACCESS_KEY);
    localStorage.removeItem(REFRESH_KEY);
  },
};

export const api = axios.create({
  baseURL: API_BASE,
  timeout: 30000,
});

api.interceptors.request.use((config) => {
  const token = tokenStore.getAccess();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

let refreshing: Promise<string | null> | null = null;

async function refreshAccessToken(): Promise<string | null> {
  const refresh = tokenStore.getRefresh();
  if (!refresh) return null;
  try {
    const res = await axios.post(`${API_BASE}/auth/refresh`, { refreshToken: refresh });
    const { accessToken, refreshToken } = res.data;
    tokenStore.set(accessToken, refreshToken);
    return accessToken;
  } catch {
    tokenStore.clear();
    return null;
  }
}

api.interceptors.response.use(
  (res) => res,
  async (error: AxiosError) => {
    const original = error.config as (AxiosRequestConfig & { _retry?: boolean }) | undefined;
    const url = original?.url ?? '';
    if (error.response?.status === 401 && original && !original._retry && !url.includes('/auth/')) {
      original._retry = true;
      refreshing = refreshing ?? refreshAccessToken();
      const newToken = await refreshing;
      refreshing = null;
      if (newToken) {
        original.headers = { ...(original.headers ?? {}), Authorization: `Bearer ${newToken}` };
        return api(original);
      }
      tokenStore.clear();
      if (!location.pathname.startsWith('/login')) location.href = '/login';
    }
    return Promise.reject(error);
  },
);

/** Extract a human-readable error message from an axios error. */
export function errorMessage(err: unknown, fallback = 'Something went wrong'): string {
  if (axios.isAxiosError(err)) {
    const data = err.response?.data as any;
    if (data?.message) return Array.isArray(data.message) ? data.message.join(', ') : String(data.message);
    if (data?.error) return String(data.error);
    if (err.code === 'ECONNABORTED') return 'The request timed out. Is the API running?';
    if (!err.response) return 'Cannot reach the API. Make sure the server is running on port 3001.';
  }
  if (err instanceof Error) return err.message;
  return fallback;
}

// ---- Typed helpers ---------------------------------------------------------

export interface Page<T> {
  data: T[];
  meta: { total: number; page: number; pageSize: number; totalPages: number };
}

export async function getPage<T>(url: string, params?: Record<string, unknown>): Promise<Page<T>> {
  const res = await api.get(url, { params });
  // Some endpoints return arrays directly; normalise.
  if (Array.isArray(res.data)) return { data: res.data, meta: { total: res.data.length, page: 1, pageSize: res.data.length, totalPages: 1 } };
  return res.data;
}

export async function getList<T>(url: string, params?: Record<string, unknown>): Promise<T[]> {
  const res = await api.get(url, { params });
  if (Array.isArray(res.data)) return res.data;
  return res.data?.data ?? [];
}
