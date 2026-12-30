import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthProvider, useAuth } from "@/lib/auth";
import { Layout } from "@/components/layout/Layout";

// Pages
import { LoginPage, RegisterPage } from "@/pages/auth/Login";
import { DashboardPage } from "@/pages/dashboard/Page";
import { IncidentsListPage } from "@/pages/incidents/List";
import { IncidentDetailPage } from "@/pages/incidents/Detail";
import { IncidentsCreatePage } from "@/pages/incidents/Create";
import { IncidentEditPage } from "@/pages/incidents/Edit";
import { ErrorBoundary } from "@/components/incidents/ErrorBoundary";
import { ChatbotPage } from "@/pages/chatbot/Page";
import { CatalogPage } from "@/pages/catalog/Page";
import { KbPage } from "@/pages/kb/Page";
import { AnalyticsPage } from "@/pages/analytics/Page";
import { NotificationsPage } from "@/pages/notifications/Page";
import { SettingsPage } from "@/pages/settings/Page";
import { ProblemsPage } from "@/pages/problems/Page";
import { ChangesPage } from "@/pages/changes/Page";
import { AdminUsersPage } from "@/pages/admin/Users";
import { AdminRolesPage } from "@/pages/admin/Roles";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, refetchOnWindowFocus: false },
  },
});

function RequireAuth({ children }: { children: React.ReactNode }) {
  const { isLoading, isAuthenticated } = useAuth();

  if (isLoading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  return <>{children}</>;
}

function RequireRole({
  children,
  roles,
}: {
  children: React.ReactNode;
  roles: string[];
}) {
  const { user } = useAuth();

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  const hasRole = roles.some((r) => (user?.roles as string[]).includes(r));
  if (!hasRole) {
    return (
      <div className="flex h-screen items-center justify-center p-4">
        <div className="text-center">
          <h2 className="text-xl font-bold">Access Denied</h2>
          <p className="text-gray-600 mt-2">
            You don't have permission to view this page.
          </p>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            {/* Auth routes */}
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />

            {/* Protected routes */}
            <Route
              element={
                <RequireAuth>
                  <ErrorBoundary>
                    <Layout />
                  </ErrorBoundary>
                </RequireAuth>
              }
            >
              <Route path="/" element={<Navigate to="/dashboard" replace />} />
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/incidents" element={<IncidentsListPage />} />
              <Route path="/incidents/new" element={<IncidentsCreatePage />} />
              <Route path="/incidents/:id" element={<IncidentDetailPage />} />
              <Route
                path="/incidents/:id/edit"
                element={<IncidentEditPage />}
              />
              <Route path="/chatbot" element={<ChatbotPage />} />
              <Route path="/catalog" element={<CatalogPage />} />
              <Route path="/kb" element={<KbPage />} />
              <Route
                path="/analytics"
                element={
                  <RequireRole
                    roles={["admin", "manager", "technician", "viewer"]}
                  >
                    <AnalyticsPage />
                  </RequireRole>
                }
              />
              <Route path="/problems" element={<ProblemsPage />} />
              <Route path="/changes" element={<ChangesPage />} />
              <Route path="/notifications" element={<NotificationsPage />} />
              <Route path="/settings" element={<SettingsPage />} />
              <Route
                path="/admin/users"
                element={
                  <RequireRole roles={["admin"]}>
                    <AdminUsersPage />
                  </RequireRole>
                }
              />
              <Route
                path="/admin/roles"
                element={
                  <RequireRole roles={["admin"]}>
                    <AdminRolesPage />
                  </RequireRole>
                }
              />
            </Route>
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </QueryClientProvider>
  );
}
