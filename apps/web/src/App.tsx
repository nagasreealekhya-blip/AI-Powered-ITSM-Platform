import { useEffect, useState, lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useParams } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Permissions } from '@resolveiq/shared';
import { useAuth } from '@/store/auth';
import Layout from '@/components/Layout';
import { PageLoader } from '@/components/ui';
import { RequirePerm } from '@/components/RequirePerm';
import { ADMIN_PERMISSIONS } from '@/lib/permissions';
import Login from '@/pages/Login';

// Route-level code splitting keeps the initial bundle small; heavy libraries
// (Recharts, React Flow) are only downloaded by the pages that use them.
const Dashboard = lazy(() => import('@/pages/Dashboard'));
const Incidents = lazy(() => import('@/pages/Incidents'));
const IncidentDetail = lazy(() => import('@/pages/IncidentDetail'));
const Catalog = lazy(() => import('@/pages/Catalog'));
const Requests = lazy(() => import('@/pages/Requests'));
const Knowledge = lazy(() => import('@/pages/Knowledge'));
const Cmdb = lazy(() => import('@/pages/Cmdb'));
const Sla = lazy(() => import('@/pages/Sla'));
const Reports = lazy(() => import('@/pages/Reports'));
const Admin = lazy(() => import('@/pages/Admin'));
const Notifications = lazy(() => import('@/pages/Notifications'));
const Profile = lazy(() => import('@/pages/Profile'));
const ResourcePage = lazy(() => import('@/resources/ResourcePage'));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 15_000,
      refetchOnWindowFocus: false,
      retry: (count, error: any) => {
        const status = error?.response?.status;
        if (status === 401 || status === 403 || status === 404) return false;
        return count < 1;
      },
    },
  },
});

function ResourceRoute() {
  const { resourceKey } = useParams();
  if (!resourceKey) return <Navigate to="/" replace />;
  return <ResourcePage resourceKey={resourceKey} />;
}

function RequireAuth({ children }: { children: JSX.Element }) {
  const { user, initialized, bootstrap } = useAuth();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    bootstrap().finally(() => setReady(true));
  }, [bootstrap]);

  if (!ready || !initialized) return <div className="flex h-screen items-center justify-center"><PageLoader label="Starting ResolveIQ…" /></div>;
  if (!user) return <Navigate to="/login" replace />;
  return children;
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route
            element={
              <RequireAuth>
                <Layout />
              </RequireAuth>
            }
          >
            <Route index element={<Dashboard />} />
            <Route path="incidents" element={<Incidents />} />
            <Route path="incidents/:id" element={<IncidentDetail />} />
            <Route path="catalog" element={<Catalog />} />
            <Route path="requests" element={<Requests />} />
            <Route path="problems" element={<RequirePerm perm={Permissions.PROBLEM_READ}><ResourcePage resourceKey="problems" /></RequirePerm>} />
            <Route path="changes" element={<RequirePerm perm={Permissions.CHANGE_READ}><ResourcePage resourceKey="changes" /></RequirePerm>} />
            <Route path="knowledge" element={<Knowledge />} />
            <Route path="knowledge/:id" element={<Knowledge />} />
            <Route path="cmdb" element={<Cmdb />} />
            <Route path="sla" element={<RequirePerm perm={Permissions.SLA_READ}><Sla /></RequirePerm>} />
            <Route path="reports" element={<RequirePerm perm={Permissions.REPORTS_READ}><Reports /></RequirePerm>} />
            <Route path="notifications" element={<Notifications />} />
            <Route path="admin" element={<RequirePerm anyPerm={ADMIN_PERMISSIONS}><Admin /></RequirePerm>} />
            <Route path="profile" element={<Profile />} />
            <Route path="resource/:resourceKey" element={<ResourceRoute />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
