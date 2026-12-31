import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation } from '@tanstack/react-query';
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import {
  AlertOctagon, ArrowRight, CheckCircle2, Clock3, Flame, ListChecks, Loader2, Sparkles, TicketCheck, Timer, TrendingUp, Users,
} from 'lucide-react';
import { api, errorMessage } from '@/lib/api';
import { Button, Card, CardContent, CardHeader, CountUp, PriorityBadge, Spinner, StatusBadge } from '@/components/ui';
import { Markdown } from '@/components/Markdown';
import { toast } from '@/components/Toast';
import { formatDateTime, fullName, timeAgo } from '@/lib/utils';

const CHART_COLORS = ['#6366f1', '#0ea5e9', '#10b981', '#f59e0b', '#f43f5e', '#8b5cf6', '#14b8a6', '#94a3b8'];
const PIE_COLORS: Record<string, string> = {
  NEW: '#6366f1', TRIAGED: '#8b5cf6', IN_PROGRESS: '#0ea5e9', PENDING: '#f59e0b',
  RESOLVED: '#10b981', CLOSED: '#94a3b8', REOPENED: '#f43f5e',
};

const tooltipStyle = {
  background: 'hsl(var(--card))', border: '1px solid hsl(var(--border))',
  borderRadius: 12, fontSize: 12, color: 'hsl(var(--foreground))', boxShadow: '0 12px 30px -12px rgba(0,0,0,.3)',
};

export default function Dashboard() {
  const navigate = useNavigate();
  const [insights, setInsights] = useState<any>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['analytics', 'dashboard'],
    queryFn: async () => (await api.get('/analytics/dashboard')).data,
    refetchInterval: 60000,
  });

  const insightsMutation = useMutation({
    mutationFn: async () => (await api.post('/ai/insights', {})).data,
    onSuccess: (d) => setInsights(d),
    onError: (e) => toast.error(errorMessage(e, 'AI insights failed')),
  });

  if (isLoading || !data) {
    return <div className="flex h-[70vh] items-center justify-center"><Spinner className="h-9 w-9" /></div>;
  }

  const { kpis, trend, statusDistribution, priorityDistribution, categoryDistribution, agentWorkload, recentIncidents } = data;

  const kpiCards = [
    { label: 'Total incidents', value: kpis.total, icon: TicketCheck, tone: 'from-indigo-500 to-violet-500', sub: `${kpis.createdToday} created today` },
    { label: 'Open / active', value: kpis.open, icon: ListChecks, tone: 'from-sky-500 to-cyan-500', sub: `${kpis.inProgress} in progress` },
    { label: 'Resolved', value: kpis.resolved, icon: CheckCircle2, tone: 'from-emerald-500 to-teal-500', sub: `${kpis.resolvedToday} resolved today` },
    { label: 'SLA breached', value: kpis.breached, icon: AlertOctagon, tone: 'from-rose-500 to-red-500', sub: `${kpis.dueSoon} due within 24h` },
    { label: 'Avg resolution', value: kpis.avgResolutionHours, suffix: 'h', icon: Timer, tone: 'from-amber-500 to-orange-500', sub: `First response ${kpis.avgFirstResponseMinutes}m` },
    { label: 'SLA compliance', value: kpis.slaCompliance, suffix: '%', icon: TrendingUp, tone: 'from-fuchsia-500 to-purple-500', sub: 'Rolling 90 days' },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[12px] font-bold uppercase tracking-[0.18em] text-primary">Service Operations</p>
          <h1 className="mt-1 text-[28px] font-extrabold tracking-tight md:text-[32px]">Operations Dashboard</h1>
          <p className="mt-1 text-sm text-muted-foreground">Real-time ITSM health across incidents, SLA, workload and AI insights.</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={() => navigate('/reports')}><LineChartIcon /> Reports</Button>
          <Button onClick={() => navigate('/incidents?new=1')}><Flame className="h-4 w-4" /> New Incident</Button>
        </div>
      </div>

      {/* KPI cards */}
      <div className="grid grid-cols-2 gap-3.5 md:grid-cols-3 xl:grid-cols-6">
        {kpiCards.map((k, i) => (
          <Card key={k.label} className="group relative overflow-hidden p-4 transition hover:-translate-y-0.5 hover:shadow-card" style={{ animationDelay: `${i * 40}ms` }}>
            <div className={`absolute -right-6 -top-6 h-20 w-20 rounded-full bg-gradient-to-br ${k.tone} opacity-[.12] transition group-hover:scale-125`} />
            <div className={`mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br ${k.tone} text-white shadow-soft`}>
              <k.icon className="h-5 w-5" />
            </div>
            <p className="text-[26px] font-extrabold leading-none tracking-tight">
              <CountUp value={k.value} />{k.suffix ?? ''}
            </p>
            <p className="mt-1.5 text-[12px] font-bold text-foreground/80">{k.label}</p>
            <p className="mt-0.5 truncate text-[11px] text-muted-foreground">{k.sub}</p>
          </Card>
        ))}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader title="Ticket trend (14 days)" subtitle="Created vs resolved incidents" icon={<TrendingUp className="h-5 w-5" />} />
          <CardContent aria-hidden="true" className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trend} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                <defs>
                  <linearGradient id="gCreated" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#6366f1" stopOpacity={0.35} />
                    <stop offset="100%" stopColor="#6366f1" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="gResolved" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#10b981" stopOpacity={0.3} />
                    <stop offset="100%" stopColor="#10b981" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={tooltipStyle} />
                <Area type="monotone" dataKey="created" stroke="#6366f1" strokeWidth={2.5} fill="url(#gCreated)" name="Created" />
                <Area type="monotone" dataKey="resolved" stroke="#10b981" strokeWidth={2.5} fill="url(#gResolved)" name="Resolved" />
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader title="Status distribution" icon={<ListChecks className="h-5 w-5" />} />
          <CardContent aria-hidden="true" className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={statusDistribution} dataKey="value" nameKey="name" innerRadius={58} outerRadius={92} paddingAngle={3} strokeWidth={0}>
                  {statusDistribution.map((entry: any) => <Cell key={entry.name} fill={PIE_COLORS[entry.name] ?? CHART_COLORS[0]} />)}
                </Pie>
                <Tooltip contentStyle={tooltipStyle} />
              </PieChart>
            </ResponsiveContainer>
            <div className="-mt-4 flex flex-wrap justify-center gap-x-3 gap-y-1">
              {statusDistribution.map((s: any) => (
                <span key={s.name} className="flex items-center gap-1.5 text-[11px] font-semibold text-muted-foreground">
                  <span className="h-2 w-2 rounded-full" style={{ background: PIE_COLORS[s.name] ?? '#94a3b8' }} />
                  {s.name.replace(/_/g, ' ')} ({s.value})
                </span>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        {/* Categories */}
        <Card>
          <CardHeader title="Incidents by category" icon={<Flame className="h-5 w-5" />} />
          <CardContent aria-hidden="true" className="h-[280px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={categoryDistribution} layout="vertical" margin={{ left: 8, right: 16 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" horizontal={false} />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }} axisLine={false} tickLine={false} />
                <YAxis type="category" dataKey="name" width={92} tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={tooltipStyle} />
                <Bar dataKey="value" radius={[0, 8, 8, 0]} barSize={16}>
                  {categoryDistribution.map((_: any, i: number) => <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Workload */}
        <Card>
          <CardHeader title="Technician workload" subtitle="Open + assigned tickets" icon={<Users className="h-5 w-5" />} />
          <CardContent className="space-y-3">
            {agentWorkload.length === 0 && <p className="py-8 text-center text-sm text-muted-foreground">No assignments yet.</p>}
            {agentWorkload.slice(0, 6).map((a: any, i: number) => {
              const max = Math.max(...agentWorkload.map((x: any) => x.total), 1);
              return (
                <div key={a.user?.id ?? i} className="flex items-center gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-indigo-500 to-violet-500 text-[12px] font-bold text-white">
                    {(fullName(a.user) ?? '?').split(' ').map((w: string) => w[0]).slice(0, 2).join('')}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-[13px] font-bold">{fullName(a.user)}</p>
                      <span className="text-[12px] font-extrabold text-primary">{a.total}</span>
                    </div>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted">
                      <div className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-violet-500 transition-all" style={{ width: `${(a.total / max) * 100}%` }} />
                    </div>
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>

        {/* AI insights */}
        <Card className="relative overflow-hidden">
          <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-indigo-500 via-violet-500 to-fuchsia-500" />
          <CardHeader
            title={<span className="flex items-center gap-2"><Sparkles className="h-4.5 w-4.5 text-violet-500" /> AI Operational Insights</span>}
            subtitle="Patterns, risks and recommended actions"
            action={
              <Button size="sm" variant={insights ? 'outline' : 'primary'} loading={insightsMutation.isPending} onClick={() => insightsMutation.mutate()}>
                {!insightsMutation.isPending && <Sparkles className="h-3.5 w-3.5" />} {insights ? 'Refresh' : 'Generate'}
              </Button>
            }
          />
          <CardContent className="max-h-[300px] overflow-y-auto scroll-thin">
            {!insights && !insightsMutation.isPending && (
              <div className="flex flex-col items-center gap-3 py-8 text-center">
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-violet-500/10 text-violet-500"><BrainIcon /></div>
                <p className="max-w-[260px] text-sm text-muted-foreground">Analyze 90 days of incidents for recurring causes, SLA risk and automation opportunities.</p>
              </div>
            )}
            {insightsMutation.isPending && (
              <div className="space-y-2.5 py-4">
                {[...Array(4)].map((_, i) => <div key={i} className="h-4 animate-pulse rounded bg-muted" style={{ width: `${90 - i * 12}%` }} />)}
                <p className="flex items-center gap-2 pt-2 text-[12px] text-muted-foreground"><Loader2 className="h-3.5 w-3.5 animate-spin" /> Running pattern analysis…</p>
              </div>
            )}
            {insights && (
              <div className="space-y-4 animate-fade-in">
                <Markdown content={insights.summary} className="md-body !text-[13px]" />
                <div>
                  <p className="mb-1.5 text-[11px] font-extrabold uppercase tracking-wider text-muted-foreground">Recommendations</p>
                  <ul className="space-y-1.5">
                    {insights.recommendations?.map((r: string, i: number) => (
                      <li key={i} className="flex gap-2 rounded-lg bg-accent/50 px-2.5 py-2 text-[12.5px] font-medium">
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success" /> {r}
                      </li>
                    ))}
                  </ul>
                </div>
                {insights.topTerms?.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {insights.topTerms.slice(0, 8).map((t: any) => (
                      <span key={t.term} className="rounded-full bg-muted px-2.5 py-1 text-[11px] font-bold text-muted-foreground">{t.term} · {t.count}</span>
                    ))}
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Recent + priority */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader title="Recent incidents" subtitle="Latest activity across the desk" action={<Button variant="ghost" size="sm" onClick={() => navigate('/incidents')}>View all <ArrowRight className="h-4 w-4" /></Button>} />
          <div className="table-wrap" role="region" aria-label="Recent incidents" tabIndex={0}>
            <table className="data-table">
              <thead><tr><th>Ticket</th><th>Status</th><th>Priority</th><th>Updated</th></tr></thead>
              <tbody>
                {recentIncidents.slice(0, 7).map((i: any) => (
                  <tr key={i.id} className="cursor-pointer" onClick={() => navigate(`/incidents/${i.id}`)}>
                    <td>
                      <p className="font-mono text-[11px] font-bold text-primary">{i.number}</p>
                      <p className="max-w-[380px] truncate font-semibold">{i.title}</p>
                    </td>
                    <td><StatusBadge status={i.status} /></td>
                    <td><PriorityBadge priority={i.priority} /></td>
                    <td className="whitespace-nowrap text-[12px] text-muted-foreground">{timeAgo(i.updatedAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <Card>
          <CardHeader title="Priority mix" icon={<Clock3 className="h-5 w-5" />} />
          <CardContent className="space-y-3">
            {priorityDistribution.map((p: any) => {
              const total = priorityDistribution.reduce((s: number, x: any) => s + x.value, 0) || 1;
              const colors: Record<string, string> = { P1: 'bg-rose-500', P2: 'bg-amber-500', P3: 'bg-sky-500', P4: 'bg-slate-400' };
              return (
                <div key={p.name}>
                  <div className="mb-1 flex justify-between text-[12.5px] font-bold">
                    <span>{p.name}</span><span className="text-muted-foreground">{p.value} · {Math.round((p.value / total) * 100)}%</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-muted">
                    <div className={`h-full rounded-full ${colors[p.name] ?? 'bg-primary'}`} style={{ width: `${(p.value / total) * 100}%` }} />
                  </div>
                </div>
              );
            })}
            <div className="rounded-xl border border-amber-500/25 bg-amber-500/10 p-3 text-[12.5px] font-medium text-amber-800 dark:text-amber-300">
              <Clock3 className="mb-1 inline h-4 w-4" /> SLA timers run continuously; breach scans execute every 60 seconds and notify assignees.
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function LineChartIcon() {
  return <TrendingUp className="h-4 w-4" />;
}
function BrainIcon() {
  return <Sparkles className="h-6 w-6" />;
}
