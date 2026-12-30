const API_URL = import.meta.env.VITE_API_URL || "http://localhost:3000";

class ApiError extends Error {
  status: number;
  traceId?: string;
  constructor(message: string, status: number, traceId?: string) {
    super(message);
    this.status = status;
    this.traceId = traceId;
  }
}

async function request<T>(
  input: RequestInfo | URL,
  init?: RequestInit,
): Promise<T> {
  const res = await fetch(
    `${API_URL}${input.toString().startsWith("/") ? input : "/" + input}`,
    {
      ...init,
      credentials: "include", // Send HttpOnly auth cookies
      headers: {
        "Content-Type": "application/json",
        ...((init?.headers as Record<string, string>) || {}),
      },
    },
  );

  if (res.status === 401) {
    // Session expired or invalid — redirect to login
    localStorage.removeItem("user");
    window.location.href = "/login";
    throw new ApiError("Unauthorized", 401);
  }

  if (!res.ok) {
    const traceId = res.headers.get("x-trace-id") ?? res.headers.get("traceid");
    const body = await res.json().catch(() => ({}));
    throw new ApiError(
      body.detail || body.message || `Request failed with status ${res.status}`,
      res.status,
      traceId ?? undefined,
    );
  }

  return (await res.json()) as T;
}

export const api = {
  get: <T>(path: string) => request<T>(path),
  post: <T>(path: string, body?: unknown) =>
    request<T>(path, { method: "POST", body: JSON.stringify(body) }),
  put: <T>(path: string, body?: unknown) =>
    request<T>(path, { method: "PUT", body: JSON.stringify(body) }),
  patch: <T>(path: string, body?: unknown) =>
    request<T>(path, { method: "PATCH", body: JSON.stringify(body) }),
  delete: <T>(path: string) => request<T>(path, { method: "DELETE" }),
};
