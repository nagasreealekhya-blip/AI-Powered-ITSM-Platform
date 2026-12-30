import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor, cleanup } from "@testing-library/react";
import { AuthProvider, useAuth } from "@/lib/auth";

declare const global: any;

beforeEach(() => {
  vi.restoreAllMocks();
  cleanup();
});

afterEach(() => {
  vi.restoreAllMocks();
  cleanup();
});

function TestComponent() {
  const { user, isAuthenticated, isLoading, requireMfa } = useAuth();
  if (isLoading) return <div data-testid="loading">Loading...</div>;
  if (requireMfa) return <div data-testid="require-mfa">MFA required</div>;
  if (!isAuthenticated)
    return <div data-testid="not-auth">Not authenticated</div>;
  return (
    <div data-testid="auth">
      <span data-testid="user-email">{user?.email}</span>
    </div>
  );
}

describe("AuthProvider / useAuth", () => {
  it("provides unauthenticated state initially", async () => {
    vi.spyOn(global, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ detail: "Unauthorized" }), {
        status: 401,
      }),
    ) as any;

    document.body.innerHTML = "";
    render(
      <AuthProvider>
        <TestComponent />
      </AuthProvider>,
    );
    await waitFor(() =>
      expect(screen.getByTestId("not-auth")).toBeInTheDocument(),
    );
  });

  it("fetches user profile on mount when session is valid", async () => {
    vi.spyOn(global, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          user: {
            id: "1",
            email: "test@acme.com",
            firstName: "Test",
            lastName: "User",
            roles: ["requester"],
            permissions: ["tickets:read"],
            tenantId: "tenant-1",
          },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    ) as any;

    render(
      <AuthProvider>
        <TestComponent />
      </AuthProvider>,
    );

    await waitFor(() => expect(screen.getByTestId("auth")).toBeInTheDocument());
    expect(screen.getByTestId("user-email")).toHaveTextContent("test@acme.com");
  });

  it("shows loading state while fetching", () => {
    vi.spyOn(global, "fetch").mockReturnValue(
      new Promise(() => {}), // never resolves
    ) as any;

    render(
      <AuthProvider>
        <TestComponent />
      </AuthProvider>,
    );
    expect(screen.getByTestId("loading")).toBeInTheDocument();
  });
});
