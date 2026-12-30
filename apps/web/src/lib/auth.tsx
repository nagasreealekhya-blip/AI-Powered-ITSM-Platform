import {
  createContext,
  useContext,
  useState,
  useEffect,
  ReactNode,
} from "react";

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

interface AuthContextType {
  user: User | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  verifyMfa: (totpCode: string) => Promise<void>;
  requireMfa: boolean;
  mfaEnabled: boolean;
  mfaChallengeId: string | null;
}

const AuthContext = createContext<AuthContextType | null>(null);

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:3000";

async function fetchWithCredentials(
  input: RequestInfo | URL,
  init?: RequestInit,
): Promise<Response> {
  return fetch(
    `${API_URL}${input.toString().startsWith("/") ? input : "/" + input}`,
    {
      ...init,
      credentials: "include", // Send HttpOnly cookies
      headers: {
        "Content-Type": "application/json",
        ...((init?.headers as Record<string, string>) || {}),
      },
    },
  );
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [requireMfa, setRequireMfa] = useState(false);
  const [mfaChallengeId, setMfaChallengeId] = useState<string | null>(null);

  useEffect(() => {
    // On mount, validate session via HttpOnly cookie and fetch user profile
    let cancelled = false;
    (async () => {
      try {
        const res = await fetchWithCredentials("/api/v1/auth/me");
        if (res.ok && !cancelled) {
          const data = await res.json();
          setUser(data.user || data);
        }
      } catch {
        // Session invalid or expired — remain unauthenticated
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const login = async (email: string, password: string) => {
    const res = await fetchWithCredentials("/api/v1/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || "Login failed");
    }

    const data = await res.json();

    if (data.requiresMfa) {
      setRequireMfa(true);
      setMfaChallengeId(data.mfaChallengeId);
      return;
    }

    setUser(data.user);
    setRequireMfa(false);
    setMfaChallengeId(null);
  };

  const verifyMfa = async (totpCode: string) => {
    const res = await fetchWithCredentials("/api/v1/auth/mfa/verify", {
      method: "POST",
      body: JSON.stringify({ mfaChallengeId, totpCode }),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || "MFA verification failed");
    }

    const data = await res.json();
    setUser(data.user);
    setRequireMfa(false);
    setMfaChallengeId(null);
  };

  const logout = async () => {
    try {
      await fetchWithCredentials("/api/v1/auth/logout", { method: "POST" });
    } catch {
      // Ignore logout errors — clear local state regardless
    }
    setUser(null);
    setRequireMfa(false);
    setMfaChallengeId(null);
    window.location.href = "/login";
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        isAuthenticated: !!user,
        login,
        verifyMfa,
        logout,
        requireMfa,
        mfaEnabled: !!user?.mfaEnabled,
        mfaChallengeId,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
