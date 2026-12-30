export const API_URL = import.meta.env.VITE_API_URL || "http://localhost:3000";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

export function readCookie(name: string): string | undefined {
  if (typeof document === "undefined") return undefined;
  for (const part of document.cookie.split(";")) {
    const [rawName, ...rest] = part.trim().split("=");
    if (rawName === name) {
      const value = rest.join("=");
      if (!value) return undefined;
      try {
        return decodeURIComponent(value);
      } catch {
        return value;
      }
    }
  }
  return undefined;
}

export function withCsrfHeaders(
  headers: HeadersInit | undefined,
  method = "GET",
): Record<string, string> {
  const result: Record<string, string> = {
    "Content-Type": "application/json",
    ...((headers as Record<string, string>) || {}),
  };
  if (!SAFE_METHODS.has(method.toUpperCase())) {
    const token = readCookie("csrf_token");
    if (token) {
      result["X-CSRF-Token"] = token;
    }
  }
  return result;
}

export async function fetchWithCredentials(
  input: RequestInfo | URL,
  init?: RequestInit,
): Promise<Response> {
  const path = input.toString().startsWith("/")
    ? input.toString()
    : "/" + input.toString();
  return fetch(`${API_URL}${path}`, {
    ...init,
    credentials: "include", // Send HttpOnly auth cookies
    headers: withCsrfHeaders(init?.headers, init?.method),
  });
}

export async function refreshAccessToken(): Promise<boolean> {
  try {
    const res = await fetchWithCredentials("/api/v1/auth/refresh", {
      method: "POST",
      body: JSON.stringify({}),
    });
    return res.ok;
  } catch {
    return false;
  }
}
