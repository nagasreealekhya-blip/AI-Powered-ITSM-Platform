import { useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useParams } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useAuth } from '@/store/auth';
import Layout from '@/components/Layout';
import { PageLoader } from '@/components/ui';

import Login from '@/pages/Login';
import Dashboard from '@/pages/Dashboard';
import Incidents from '@/pages/Incidents';
import IncidentDetail from '@/pages/IncidentDetail';
import Catalog from '@/pages/Catalog';
import Knowledge from '@/pages/Knowledge';
import Cmdb from '@/pages/Cmdb';
import Sla from '@/pages/Sla';
import Reports from '@/pages/Reports';
import Admin from '@/pages/Admin';
import Notifications from '@/pages/Notifications';
import Profile from '@/pages/Profile';
import ResourcePage from '@/resources/ResourcePage';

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
            <Route path="requests" element={<ResourcePage resourceKey="requests" />} />
            <Route path="problems" element={<ResourcePage resourceKey="problems" />} />
            <Route path="changes" element={<ResourcePage resourceKey="changes" />} />
            <Route path="knowledge" element={<Knowledge />} />
            <Route path="knowledge/:id" element={<Knowledge />} />
            <Route path="cmdb" element={<Cmdb />} />
            <Route path="sla" element={<Sla />} />
            <Route path="reports" element={<Reports />} />
            <Route path="notifications" element={<Notifications />} />
            <Route path="admin" element={<Admin />} />
            <Route path="profile" element={<Profile />} />
            <Route path="resource/:resourceKey" element={<ResourceRoute />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
