import { useState, useEffect } from 'react';
import { useAuth } from '@/lib/auth';
import { api } from '@/lib/api';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Alert } from '@/components/ui/Alert';
import { BarChart3, Users, Ticket, ShieldAlert } from 'lucide-react';

export function AnalyticsPage() {
  const [metrics, setMetrics] = useState<any>(null);
  const [sla, setSla] = useState<any>(null);
  const [agents, setAgents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([
      api.get('/api/v1/analytics/dashboard'),
      api.get('/api/v1/analytics/sla/compliance'),
      api.get('/api/v1/analytics/agents/performance'),
    ])
      .then(([d, s, a]) => {
        setMetrics(d.data.data);
        setSla(s.data.data);
        setAgents(a.data.data);
      })
      .catch((err: any) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-4">
        <Alert variant="error">{error}</Alert>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Analytics &amp; Reporting</h1>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-sm font-medium">Overall SLA Compliance</CardTitle>
            <ShieldAlert className="h-4 w-4 text-gray-400" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{sla?.overallCompliancePercent ?? 0}%</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-sm font-medium">Total Tickets</CardTitle>
            <Ticket className="h-4 w-4 text-gray-400" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{metrics?.totalTickets ?? 0}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-sm font-medium">Avg Resolution Time</CardTitle>
            <ClockIcon className="h-4 w-4 text-gray-400" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{metrics?.avgResolutionHours ?? 0}h</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-sm font-medium">Breached Tickets</CardTitle>
            <ShieldAlert className="h-4 w-4 text-gray-400" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-destructive">{sla?.breachedTickets ?? 0}</div>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>SLA Compliance by Priority</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {sla?.byPriority?.map((item: any) => (
                <div key={item.priority} className="flex justify-between items-center">
                  <span className="text-sm">{item.priority}</span>
                  <div className="flex-1 h-2 bg-gray-200 rounded-full overflow-hidden ml-4">
                    <div
                      className="h-full bg-blue-600"
                      style={{ width: `${item.compliancePercent}%` }}
                    ></div>
                  </div>
                  <Badge variant="secondary" className="text-xs">
                    {item.compliancePercent}%
                  </Badge>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Agent Performance</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {agents?.map((agent: any) => (
                <div key={agent.agentId} className="flex items-center justify-between py-2 border-b border-gray-100 last:border-0">
                  <div>
                    <p className="text-sm font-medium">{agent.agentName}</p>
                    <p className="text-xs text-gray-500">
                      {agent.ticketsResolved} resolved
                    </p>
                  </div>
                  <Badge variant="outline" className="text-xs">
                    {agent.slaCompliancePercent}% SLA
                  </Badge>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function ClockIcon({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <circle cx="12" cy="12" r="10" />
      <polyline points="12 6 12 12 16 14" />
    </svg>
  );
}
