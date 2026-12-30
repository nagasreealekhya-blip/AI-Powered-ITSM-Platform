import { useState, useEffect } from "react";
import { useAuth } from "@/lib/auth";
import { api } from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Alert } from "@/components/ui/Alert";
import { Ticket, ShieldCheck, Clock, AlertCircle } from "lucide-react";

interface MetricCardProps {
  title: string;
  value: number | string;
  change?: string;
  changeType?: "positive" | "negative" | "neutral";
  icon: React.ReactNode;
  ariaLabel?: string;
}

function MetricCard({
  title,
  value,
  change,
  changeType = "neutral",
  icon,
  ariaLabel,
}: MetricCardProps) {
  return (
    <Card aria-label={ariaLabel || title}>
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="text-sm font-medium">{title}</CardTitle>
        <div className="text-gray-400" aria-hidden="true">
          {icon}
        </div>
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold">{value}</div>
        {change && (
          <div className="text-xs mt-1">
            <Badge
              variant={
                changeType === "positive"
                  ? "success"
                  : changeType === "negative"
                    ? "destructive"
                    : "secondary"
              }
            >
              {change}
            </Badge>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function DashboardPage() {
  const { user } = useAuth();
  const [metrics, setMetrics] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    api
      .get("/api/v1/analytics/dashboard")
      .then((res: any) => setMetrics(res.data))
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
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <h1 className="text-2xl font-bold">Dashboard</h1>
        <div className="flex items-center gap-2">
          <span className="text-sm text-gray-500">
            Welcome back, {user?.firstName}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          title="Total Tickets"
          value={metrics?.totalTickets ?? 0}
          icon={<Ticket className="h-5 w-5" aria-hidden="true" />}
          ariaLabel="Total number of tickets in the system"
        />
        <MetricCard
          title="Open Tickets"
          value={metrics?.openTickets ?? 0}
          change="+12%"
          changeType="negative"
          icon={<AlertCircle className="h-5 w-5" aria-hidden="true" />}
          ariaLabel="Number of open tickets requiring attention"
        />
        <MetricCard
          title="SLA Compliance"
          value={`${metrics?.slaCompliancePercent ?? 0}%`}
          change="+2.4%"
          changeType="positive"
          icon={<ShieldCheck className="h-5 w-5" aria-hidden="true" />}
          ariaLabel="SLA compliance percentage"
        />
        <MetricCard
          title="Avg Resolution"
          value={`${metrics?.avgResolutionHours ?? 0}h`}
          icon={<Clock className="h-5 w-5" aria-hidden="true" />}
          ariaLabel="Average ticket resolution time in hours"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Tickets by Priority</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {(metrics?.ticketVolumeByPriority || []).map((item: any) => (
                <div key={item.priority} className="flex justify-between">
                  <span className="text-sm text-gray-600">{item.priority}</span>
                  <Badge variant="secondary">{item.count}</Badge>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Tickets by Category</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {(metrics?.ticketVolumeByCategory || []).map((item: any) => (
                <div key={item.category} className="flex justify-between">
                  <span className="text-sm text-gray-600">{item.category}</span>
                  <Badge variant="outline">{item.count}</Badge>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Recent Activity</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              <div className="flex items-start gap-3">
                <div className="w-2 h-2 rounded-full bg-blue-500 mt-2"></div>
                <div className="text-sm">
                  <p className="font-medium">INC-1001 assigned to you</p>
                  <p className="text-xs text-gray-500">2 minutes ago</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <div className="w-2 h-2 rounded-full bg-green-500 mt-2"></div>
                <div className="text-sm">
                  <p className="font-medium">SLA breach: INC-1005</p>
                  <p className="text-xs text-gray-500">15 minutes ago</p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
