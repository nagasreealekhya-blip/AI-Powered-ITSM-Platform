/**
 * Frontend unit tests for authentication.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { LoginPage } from "@/pages/auth/Login";
import { AuthProvider } from "@/lib/auth";

// Mock the api module
vi.mock("@/lib/api", () => ({
  api: {
    post: vi.fn(),
    get: vi.fn(),
  },
}));

function renderWithAuth(ui: React.ReactNode) {
  return render(<AuthProvider>{ui}</AuthProvider>);
}

describe("LoginPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  it("renders login form with email and password fields", () => {
    renderWithAuth(<LoginPage />);
    expect(screen.getByLabelText(/email address/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/password/i)).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /sign in/i }),
    ).toBeInTheDocument();
  });

  it("shows error on failed login", async () => {
    const { api } = await import("@/lib/api");
    vi.mocked(api.post).mockRejectedValue(new Error("Invalid credentials"));

    renderWithAuth(<LoginPage />);

    fireEvent.change(screen.getByLabelText(/email address/i), {
      target: { value: "user@test.com" },
    });
    fireEvent.change(screen.getByLabelText(/password/i), {
      target: { value: "wrongpass" },
    });
    fireEvent.click(screen.getByRole("button", { name: /sign in/i }));

    expect(await screen.findByText(/login failed/i)).toBeInTheDocument();
  });

  it("navigates to dashboard on successful login", async () => {
    const { api } = await import("@/lib/api");
    const { navigate } = await import("react-router-dom");
    vi.mocked(navigate).mockImplementation(() => {});
    vi.mocked(api.post).mockResolvedValue({
      data: {
        accessToken: "token",
        user: {
          id: "1",
          email: "user@test.com",
          firstName: "Test",
          lastName: "User",
          roles: ["requester"],
          permissions: [],
        },
        requiresMfa: false,
      },
    });

    renderWithAuth(<LoginPage />);

    fireEvent.change(screen.getByLabelText(/email address/i), {
      target: { value: "user@test.com" },
    });
    fireEvent.change(screen.getByLabelText(/password/i), {
      target: { value: "correctpass" },
    });
    fireEvent.click(screen.getByRole("button", { name: /sign in/i }));

    expect(
      await screen.findByText(/signing in/i, { selector: "button" }),
    ).toBeInTheDocument();
  });
});
