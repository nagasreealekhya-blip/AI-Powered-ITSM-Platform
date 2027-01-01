import { create } from 'zustand';
import { api, tokenStore } from '@/lib/api';
import type { Permission } from '@resolveiq/shared';

export interface AuthUser {
  id: string;
  email: string;
  firstName?: string | null;
  lastName?: string | null;
  role: string;
  tenantId: string;
  jobTitle?: string | null;
  departmentId?: string | null;
  teamId?: string | null;
  avatarUrl?: string | null;
  mfaEnabled?: boolean;
  permissions?: Permission[];
}

interface AuthState {
  user: AuthUser | null;
  loading: boolean;
  initialized: boolean;
  login: (email: string, password: string, mfaCode?: string) => Promise<any>;
  logout: () => Promise<void>;
  bootstrap: () => Promise<void>;
  has: (permission: Permission) => boolean;
}

export const useAuth = create<AuthState>((set, get) => ({
  user: null,
  loading: false,
  initialized: false,

  login: async (email, password, mfaCode) => {
    const { data } = await api.post('/auth/login', {
      email,
      password,
      ...(mfaCode ? { mfaCode } : {}),
    });
    // An MFA challenge returns { mfaRequired: true } without tokens.
    if (data?.accessToken) {
      tokenStore.set(data.accessToken, data.refreshToken);
      set({ user: data.user });
    }
    return data;
  },

  logout: async () => {
    try {
      const refresh = tokenStore.getRefresh();
      if (refresh) await api.post('/auth/logout', { refreshToken: refresh });
    } catch {
      /* ignore */
    }
    tokenStore.clear();
    set({ user: null });
  },

  bootstrap: async () => {
    if (get().initialized) return;
    const token = tokenStore.getAccess();
    if (!token) {
      set({ initialized: true });
      return;
    }
    try {
      const { data } = await api.get('/auth/me');
      set({ user: data, initialized: true });
    } catch {
      tokenStore.clear();
      set({ user: null, initialized: true });
    }
  },

  has: (permission) => {
    const u = get().user;
    if (!u) return false;
    if (u.role === 'ADMIN' || u.role === 'SUPER_ADMIN') return true;
    return Boolean(u.permissions?.includes(permission));
  },
}));
