import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Download, FileBarChart, FileSpreadsheet, Users, Timer, CheckCircle2, AlertOctagon, Play } from 'lucide-react';
import { api, errorMessage } from '@/lib/api';
import { Button, Card, CardContent, CardHeader, PageLoader, Avatar } from '@/components/ui';
import { toast } from '@/components/Toast';
import { fullName } from '@/lib/utils';

const EXPORTS = [
  { key: 'incidents', label: 'Incidents', icon: FileBarChart },
  { key: 'requests', label: 'Service Requests', icon: FileSpreadsheet },
  { key: 'problems', label: 'Problems', icon: FileBarChart },
  { key: 'changes', label: 'Changes', icon: FileBarChart },
  { key: 'articles', label: 'Knowledge', icon: FileBarChart },
  { key: 'assets', label: 'Assets / CMDB', icon: FileSpreadsheet },
  { key: 'audit-logs', label: 'Audit Logs', icon: FileSpreadsheet },
  { key: 'sla-breaches', label: 'SLA Breaches', icon: FileSpreadsheet },
];
const COLORS = ['#6366f1', '#0ea5e9', '#10b981', '#f59e0b', '#f43f5e', '#8b5cf6', '#14b8a6', '#94a3b8'];
const tooltipStyle = { background: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: 12, fontSize: 12, color: 'hsl(var(--foreground))' };

export default function Reports() {
  const { data: dash, isLoading } = useQuery({ queryKey: ['analytics', 'dashboard'], queryFn: async () => (await api.get('/analytics/dashboard')).data });
  const { data: performance } = useQuery({ queryKey: ['analytics', 'agents'], queryFn: async () => (await api.get('/analytics/agent-performance')).data });

  const exportCsv = async (key: string) => {
    try {
      const res = await api.get(`/analytics/export/${key}`, { responseType: 'blob' });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url; a.download = `${key}-${new Date().toISOString().slice(0, 10)}.csv`; a.click();
      URL.revokeObjectURL(url);
      toast.success(`${key} report downloaded`);
    } catch (e) { toast.error(errorMessage(e, 'Export failed')); }
  };

  if (isLoading || !dash) return <PageLoader label="Loading analytics…" />;
  const { kpis, categoryDistribution, priorityDistribution } = dash;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2.5 text-2xl font-extrabold tracking-tight md:text-[28px]"><FileBarChart className="h-7 w-7 text-primary" /> Reports & Analytics</h1>
        <p className="mt-1 text-sm text-muted-foreground">Operational metrics, technician performance and one-click CSV exports for every domain.</p>
      </div>

      {/* KPI strip */}
      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <Kpi icon={CheckCircle2} tone="from-emerald-500 to-teal-500" label="SLA compliance" value={`${kpis.slaCompliance}%`} />
        <Kpi icon={Timer} tone="from-sky-500 to-cyan-500" label="Avg resolution" value={`${kpis.avgResolutionHours}h`} />
        <Kpi icon={AlertOctagon} tone="from-rose-500 to-red-500" label="SLA breaches" value={kpis.breached} />
        <Kpi icon={Users} tone="from-indigo-500 to-violet-500" label="Active incidents" value={kpis.open} />
      </div>

      {/* Saved report definitions */}
      <SavedReports />

      {/* Export center */}
      <Card>
        <CardHeader title="Export center" subtitle="Download current records as CSV (includes all columns)" icon={<Download className="h-5 w-5" />} />
        <CardContent>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {EXPORTS.map((e) => (
              <button key={e.key} onClick={() => exportCsv(e.key)} className="group flex items-center gap-2.5 rounded-xl border border-border bg-card px-3.5 py-3 text-left transition hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-card">
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary transition group-hover:bg-primary group-hover:text-white"><e.icon className="h-4.5 w-4.5" /></span>
                <span className="min-w-0">
                  <span className="block truncate text-[13px] font-bold">{e.label}</span>
                  <span className="flex items-center gap-1 text-[11px] font-semibold text-primary opacity-0 transition group-hover:opacity-100"><Download className="h-3 w-3" /> CSV</span>
                </span>
              </button>
            ))}
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        <Card>
          <CardHeader title="Incidents by category" />
          <CardContent aria-hidden="true" className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={categoryDistribution} margin={{ left: -18 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={tooltipStyle} />
                <Bar dataKey="value" radius={[8, 8, 0, 0]} barSize={26}>{categoryDistribution.map((_: any, i: number) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}</Bar>
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
        <Card>
          <CardHeader title="Priority distribution" />
          <CardContent aria-hidden="true" className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={priorityDistribution} dataKey="value" nameKey="name" outerRadius={100} label={(e: any) => e.name} labelLine={false} fontSize={12}>
                  {priorityDistribution.map((_: any, i: number) => <Cell key={i} fill={['#f43f5e', '#f59e0b', '#0ea5e9', '#94a3b8'][i % 4]} />)}
                </Pie>
                <Tooltip contentStyle={tooltipStyle} />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Agent performance */}
      <Card>
        <CardHeader title="Technician performance" subtitle="Assignments, resolution, SLA and response metrics" icon={<Users className="h-5 w-5" />} />
        <div className="table-wrap" role="region" aria-label="Technician performance" tabIndex={0}>
          <table className="data-table">
            <thead><tr><th>Technician</th><th>Assigned</th><th>Resolved</th><th>Breached</th><th>Avg resolution (h)</th><th>Avg first response (m)</th></tr></thead>
            <tbody>
              {(performance ?? []).map((p: any) => (
                <tr key={p.user?.id}>
                  <td><span className="flex items-center gap-2.5"><Avatar user={p.user} size={30} /><span className="font-bold">{fullName(p.user)}</span></span></td>
                  <td className="font-semibold">{p.assigned}</td>
                  <td><span className="font-bold text-success">{p.resolved}</span></td>
                  <td>{p.breached > 0 ? <span className="font-bold text-destructive">{p.breached}</span> : '0'}</td>
                  <td>{p.avgResolutionHours}</td>
                  <td>{p.avgFirstResponseMinutes}</td>
                </tr>
              ))}
              {(!performance || performance.length === 0) && <tr><td colSpan={6} className="py-10 text-center text-sm text-muted-foreground">No performance data yet.</td></tr>}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

function Kpi({ icon: Icon, tone, label, value }: { icon: any; tone: string; label: string; value: any }) {
  return (
    <Card className="flex items-center gap-4 p-5">
      <div className={`flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br ${tone} text-white shadow-soft`}><Icon className="h-6 w-6" /></div>
      <div><p className="text-2xl font-extrabold leading-none">{value}</p><p className="mt-1 text-[12px] font-bold text-muted-foreground">{label}</p></div>
    </Card>
  );
}

function SavedReports() {
  const [running, setRunning] = useState<string | null>(null);
  const { data: reports } = useQuery({
    queryKey: ['saved-reports'],
    queryFn: async () => (await api.get('/resources/reports', { params: { pageSize: 50 } })).data.data as any[],
  });

  if (!reports?.length) return null;

  const run = async (report: any) => {
    setRunning(report.id);
    try {
      const res = await api.post(`/analytics/reports/${report.id}/run`, {}, { responseType: 'blob' });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${report.name.replace(/\W+/g, '-').toLowerCase()}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success(`“${report.name}” generated`);
    } catch (e) {
      toast.error(errorMessage(e, 'Could not run report'));
    } finally {
      setRunning(null);
    }
  };

  return (
    <Card>
      <CardHeader title="Saved reports" subtitle="Run a defined report and download its latest CSV" icon={<FileBarChart className="h-5 w-5" />} />
      <CardContent>
        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
          {reports.map((r) => (
            <div key={r.id} className="flex items-center gap-3 rounded-xl border border-border/70 p-3">
              <FileSpreadsheet className="h-5 w-5 shrink-0 text-primary" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13.5px] font-bold">{r.name}</p>
                <p className="truncate text-[11.5px] text-muted-foreground">{r.type}{r.isScheduled ? ' · scheduled' : ' · manual'}</p>
              </div>
              <Button size="xs" variant="outline" loading={running === r.id} onClick={() => run(r)}>
                <Play className="h-3.5 w-3.5" /> Run
              </Button>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
