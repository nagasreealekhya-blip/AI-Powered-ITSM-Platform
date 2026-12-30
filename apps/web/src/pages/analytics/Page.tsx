/**
 * Analytics Page — executive dashboard metrics, SLA compliance, trends.
 */
import { useState, useEffect } from "react";
import { api } from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Alert } from "@/components/ui/Alert";
import {
  Ticket,
  ShieldCheck,
  Clock,
  AlertCircle,
  BarChart3,
} from "lucide-react";

interface DashboardMetrics {
  totalTickets: number;
  openTickets: number;
  closedTickets: number;
  resolvedTickets: number;
  breachedTickets: number;
  slaCompliancePercent: number;
  avgResolutionHours: number;
  avgResponseHours: number;
  ticketVolumeByPriority: { priority: string; count: number }[];
  ticketVolumeByCategory: { category: string; count: number }[];
  generatedAt: string;
}

export function AnalyticsPage() {
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [dateFilter, setDateFilter] = useState("");

  useEffect(() => {
    const url = dateFilter
      ? `/api/v1/analytics/dashboard?date=${dateFilter}`
      : "/api/v1/analytics/dashboard";
    api
      .get(url)
      .then((res: any) => setMetrics(res.data || res))
      .catch((err: any) => setError(err.message))
      .finally(() => setLoading(false));
  }, [dateFilter]);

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
        <div>
          <h1 className="text-2xl font-bold">Analytics &amp; Reporting</h1>
          <p className="text-sm text-gray-500">
            Executive dashboard, SLA compliance, and ticket trends
          </p>
        </div>
        <div className="flex items-center gap-2">
          <label className="text-sm text-gray-600" htmlFor="dateFilter">
            Date:
          </label>
          <input
            type="date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            className="px-2 py-1 border border-gray-300 rounded-md text-sm"
          />
        </div>
      </div>

      {error && <Alert variant="error">{error}</Alert>}

      {/* Metric cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Total Tickets</CardTitle>
            <Ticket className="h-5 w-5 text-blue-600" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">
              {metrics?.totalTickets ?? 0}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Open Tickets</CardTitle>
            <AlertCircle className="h-5 w-5 text-orange-600" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-orange-600">
              {metrics?.openTickets ?? 0}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">
              SLA Compliance
            </CardTitle>
            <ShieldCheck className="h-5 w-5 text-green-600" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-green-600">
              {metrics?.slaCompliancePercent ?? 0}%
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">
              Avg Resolution
            </CardTitle>
            <Clock className="h-5 w-5 text-purple-600" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-purple-600">
              {metrics?.avgResolutionHours ?? 0}h
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Charts / breakdowns */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BarChart3 className="h-4 w-4" /> Tickets by Priority
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {(metrics?.ticketVolumeByPriority || []).map((item) => (
                <div
                  key={item.priority}
                  className="flex items-center justify-between"
                >
                  <span className="text-sm">{item.priority}</span>
                  <Badge variant="secondary">{item.count}</Badge>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BarChart3 className="h-4 w-4" /> Tickets by Category
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {(metrics?.ticketVolumeByCategory || []).map((item) => (
                <div
                  key={item.category}
                  className="flex items-center justify-between"
                >
                  <span className="text-sm">{item.category}</span>
                  <Badge variant="outline">{item.count}</Badge>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="text-xs text-gray-400 text-center mt-4">
        Generated at: {metrics?.generatedAt ?? "—"}
      </div>
    </div>
  );
}
