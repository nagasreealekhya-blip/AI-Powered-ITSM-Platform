import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  LayoutGrid, List, Plus, Sparkles, Wand2, X, ArrowUpRight, UserPlus, Filter,
} from 'lucide-react';
import { api, errorMessage, getPage } from '@/lib/api';
import { Button, Card, EmptyState, Field, Input, Modal, PageLoader, Pagination, PriorityBadge, Select, StatusBadge, Textarea, Avatar } from '@/components/ui';
import { toast } from '@/components/Toast';
import { cn, formatDateTime, fullName, timeAgo } from '@/lib/utils';
import { IncidentStatus, Priority } from '@resolveiq/shared';

const CATEGORIES = ['Network', 'Hardware', 'Software', 'Access', 'Email', 'Security', 'Database', 'Cloud', 'Printing', 'Other'];
const STATUS_OPTIONS = Object.values(IncidentStatus);
const PRIORITY_OPTIONS = Object.values(Priority);
const KANBAN_COLUMNS = ['NEW', 'TRIAGED', 'IN_PROGRESS', 'PENDING', 'RESOLVED'];

export default function Incidents() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [params, setParams] = useSearchParams();
  const [view, setView] = useState<'table' | 'board'>('table');
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState({
    q: params.get('q') ?? '',
    status: '',
    priority: '',
    category: '',
    assigneeId: '',
  });
  const [createOpen, setCreateOpen] = useState(params.get('new') === '1');

  useEffect(() => {
    if (params.get('new') === '1') setCreateOpen(true);
  }, [params]);

  const queryParams = useMemo(() => ({
    page, pageSize: view === 'board' ? 100 : 12,
    q: filters.q || undefined,
    status: filters.status || undefined,
    priority: filters.priority || undefined,
    category: filters.category || undefined,
    assigneeId: filters.assigneeId || undefined,
  }), [page, filters, view]);

  const { data, isLoading, isError, error, refetch, isFetching } = useQuery({
    queryKey: ['incidents', queryParams],
    queryFn: () => getPage<any>('/incidents', queryParams),
    placeholderData: (p) => p,
  });

  const { data: users } = useQuery({ queryKey: ['users', 'all'], queryFn: async () => (await api.get('/users')).data as any[] });
  const agents = (users ?? []).filter((u) => ['AGENT', 'TEAM_LEAD', 'MANAGER', 'ADMIN'].includes(u.role));

  const rows = data?.data ?? [];
  const total = data?.meta.total ?? 0;
  const totalPages = data?.meta.totalPages ?? 1;

  const updateFilter = (k: keyof typeof filters, v: string) => {
    setFilters((f) => ({ ...f, [k]: v }));
    setPage(1);
  };

  const closeCreate = () => {
    setCreateOpen(false);
    if (params.get('new')) { params.delete('new'); setParams(params, { replace: true }); }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight md:text-[28px]">Incident Management</h1>
          <p className="mt-1 text-sm text-muted-foreground">Register, triage, assign and resolve incidents with full audit history.</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex rounded-xl border border-border bg-card p-1 shadow-soft">
            <button aria-label="Table view" aria-pressed={view === 'table'} onClick={() => setView('table')} className={cn('flex h-8 w-9 items-center justify-center rounded-lg transition', view === 'table' ? 'bg-primary text-white shadow' : 'text-muted-foreground hover:text-foreground')}><List className="h-4 w-4" /></button>
            <button aria-label="Kanban board view" aria-pressed={view === 'board'} onClick={() => setView('board')} className={cn('flex h-8 w-9 items-center justify-center rounded-lg transition', view === 'board' ? 'bg-primary text-white shadow' : 'text-muted-foreground hover:text-foreground')}><LayoutGrid className="h-4 w-4" /></button>
          </div>
          <Button onClick={() => setCreateOpen(true)}><Plus className="h-4 w-4" /> New Incident</Button>
        </div>
      </div>

      {/* Filters */}
      <Card className="p-3.5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Input value={filters.q} onChange={(e) => updateFilter('q', e.target.value)} placeholder="Search by title, number or description…" className="pl-9" />
            <Filter className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:flex">
            <Select aria-label="Filter by status" value={filters.status} onChange={(e) => updateFilter('status', e.target.value)} className="h-10 lg:w-[150px]">
              <option value="">All statuses</option>
              {STATUS_OPTIONS.map((s) => <option key={s} value={s}>{s.replace(/_/g, ' ')}</option>)}
            </Select>
            <Select aria-label="Filter by priority" value={filters.priority} onChange={(e) => updateFilter('priority', e.target.value)} className="h-10 lg:w-[130px]">
              <option value="">All priorities</option>
              {PRIORITY_OPTIONS.map((p) => <option key={p} value={p}>{p}</option>)}
            </Select>
            <Select aria-label="Filter by category" value={filters.category} onChange={(e) => updateFilter('category', e.target.value)} className="h-10 lg:w-[150px]">
              <option value="">All categories</option>
              {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </Select>
            <Select aria-label="Filter by assignee" value={filters.assigneeId} onChange={(e) => updateFilter('assigneeId', e.target.value)} className="h-10 lg:w-[170px]">
              <option value="">All assignees</option>
              {agents.map((u) => <option key={u.id} value={u.id}>{fullName(u)}</option>)}
            </Select>
          </div>
        </div>
      </Card>

      {isLoading ? <div className="card"><PageLoader /></div> : isError ? (
        <div className="card"><EmptyState title="Failed to load incidents" description={errorMessage(error)} action={<Button size="sm" variant="outline" onClick={() => refetch()}>Retry</Button>} /></div>
      ) : rows.length === 0 ? (
        <div className="card"><EmptyState icon={<List className="h-6 w-6" />} title="No incidents found" description="Try adjusting filters or register a new incident." action={<Button size="sm" onClick={() => setCreateOpen(true)}><Plus className="h-4 w-4" /> New Incident</Button>} /></div>
      ) : view === 'table' ? (
        <div className="card overflow-hidden">
          <div className="table-wrap" role="region" aria-label="Incidents" tabIndex={0}>
            <table className="data-table">
              <thead>
                <tr><th>Ticket</th><th>Category</th><th>Status</th><th>Priority</th><th>Assignee</th><th>SLA</th><th>Updated</th><th /></tr>
              </thead>
              <tbody>
                {rows.map((i) => (
                  <tr key={i.id} className="cursor-pointer" onClick={() => navigate(`/incidents/${i.id}`)}>
                    <td className="max-w-[380px]">
                      <p className="font-mono text-[11px] font-bold text-primary">{i.number}</p>
                      <p className="truncate font-semibold">{i.title}</p>
                      <p className="truncate text-[12px] text-muted-foreground">{i.requester ? fullName(i.requester) : ''}</p>
                    </td>
                    <td><span className="rounded-lg bg-muted px-2 py-1 text-[11.5px] font-bold">{i.category ?? '—'}</span></td>
                    <td><StatusBadge status={i.status} /></td>
                    <td><PriorityBadge priority={i.priority} /></td>
                    <td>
                      {i.assignee ? (
                        <span className="flex items-center gap-2"><Avatar user={i.assignee} size={26} /><span className="text-[12.5px] font-semibold">{fullName(i.assignee)}</span></span>
                      ) : <span className="text-[12px] text-muted-foreground">Unassigned</span>}
                    </td>
                    <td>
                      {i.slaBreached ? <span className="chip bg-red-100 text-red-700 dark:bg-red-500/15 dark:text-red-300">Breached</span>
                        : i.dueAt && new Date(i.dueAt).getTime() < Date.now() + 3600_000 ? <span className="chip bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300">At risk</span>
                        : <span className="text-[12px] text-muted-foreground">{i.dueAt ? timeAgo(i.dueAt) : '—'}</span>}
                    </td>
                    <td className="whitespace-nowrap text-[12px] text-muted-foreground">{timeAgo(i.updatedAt)}</td>
                    <td><ArrowUpRight className="h-4 w-4 text-muted-foreground" /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination page={page} totalPages={totalPages} total={total} pageSize={12} onPage={setPage} />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-3 xl:grid-cols-5">
          {KANBAN_COLUMNS.map((col) => {
            const items = rows.filter((i) => i.status === col || (col === 'IN_PROGRESS' && i.status === 'REOPENED'));
            return (
              <div key={col} className="flex max-h-[72vh] flex-col rounded-2xl border border-border bg-muted/40">
                <div className="flex items-center justify-between px-3.5 py-3">
                  <p className="text-[12px] font-extrabold uppercase tracking-wide text-muted-foreground">{col.replace(/_/g, ' ')}</p>
                  <span className="rounded-full bg-card px-2 py-0.5 text-[11px] font-bold shadow-soft">{items.length}</span>
                </div>
                <div className="flex-1 space-y-2.5 overflow-y-auto px-2.5 pb-3 scroll-thin">
                  {items.map((i) => (
                    <button key={i.id} onClick={() => navigate(`/incidents/${i.id}`)} className="w-full rounded-xl border border-border bg-card p-3 text-left shadow-soft transition hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-card">
                      <p className="font-mono text-[10.5px] font-bold text-primary">{i.number}</p>
                      <p className="mt-1 line-clamp-2 text-[13px] font-bold leading-snug">{i.title}</p>
                      <div className="mt-2 flex items-center justify-between">
                        <PriorityBadge priority={i.priority} />
                        {i.assignee ? <Avatar user={i.assignee} size={22} /> : <span className="text-[10.5px] font-semibold text-muted-foreground">Unassigned</span>}
                      </div>
                    </button>
                  ))}
                  {items.length === 0 && <p className="py-6 text-center text-[11.5px] text-muted-foreground">No tickets</p>}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <CreateIncidentModal open={createOpen} onClose={closeCreate} agents={agents} onCreated={(inc) => { closeCreate(); qc.invalidateQueries({ queryKey: ['incidents'] }); navigate(`/incidents/${inc.id}`); }} />
    </div>
  );
}

// ---------------------------------------------------------------------------
function CreateIncidentModal({ open, onClose, agents, onCreated }: { open: boolean; onClose: () => void; agents: any[]; onCreated: (i: any) => void }) {
  const qc = useQueryClient();
  const [form, setForm] = useState({ title: '', description: '', category: '', impact: 'MEDIUM', urgency: 'MEDIUM', source: 'PORTAL', assigneeId: '' });
  const [ai, setAi] = useState<any>(null);
  const [triageLoading, setTriageLoading] = useState(false);

  const set = (k: string, v: any) => setForm((f) => ({ ...f, [k]: v }));

  const triage = async () => {
    if (!form.title.trim()) { toast.error('Add a title first so AI can analyze it'); return; }
    setTriageLoading(true);
    try {
      const { data } = await api.post('/ai/triage', { title: form.title, description: form.description, impact: form.impact, urgency: form.urgency });
      setAi(data);
      setForm((f) => ({ ...f, category: data.category ?? f.category, impact: data.impact ?? f.impact, urgency: data.urgency ?? f.urgency, assigneeId: data.suggestedAssignee?.id ?? f.assigneeId }));
      toast.success(`AI suggests ${data.category} · ${data.priority} (${Math.round((data.confidence ?? 0) * 100)}% confidence)`);
    } catch (e) {
      toast.error(errorMessage(e, 'AI triage unavailable'));
    } finally {
      setTriageLoading(false);
    }
  };

  const createMutation = useMutation({
    mutationFn: async () => (await api.post('/incidents', form)).data,
    onSuccess: (inc) => { toast.success(`${inc.number} created`); qc.invalidateQueries({ queryKey: ['incidents'] }); onCreated(inc); },
    onError: (e) => toast.error(errorMessage(e, 'Could not create incident')),
  });

  return (
    <Modal open={open} onClose={onClose} size="lg" title="Register new incident" subtitle="AI can classify, prioritize and suggest an assignee."
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button loading={createMutation.isPending} onClick={() => createMutation.mutate()} disabled={!form.title.trim()}>Create incident</Button></>}>
      <div className="space-y-4">
        <Field label="Title" required>
          <Input value={form.title} onChange={(e) => set('title', e.target.value)} placeholder="Short summary of the issue" />
        </Field>
        <Field label="Description">
          <Textarea rows={4} value={form.description} onChange={(e) => set('description', e.target.value)} placeholder="What happened? Steps to reproduce, error messages, affected users…" />
        </Field>

        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-violet-500/25 bg-gradient-to-r from-violet-500/10 to-fuchsia-500/10 p-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-violet-500 to-fuchsia-500 text-white"><Sparkles className="h-4.5 w-4.5" /></div>
          <div className="min-w-0 flex-1">
            <p className="text-[13px] font-bold">AI Triage Assistant</p>
            <p className="truncate text-[11.5px] text-muted-foreground">{ai ? `Suggested ${ai.category} · ${ai.priority} · ${Math.round((ai.confidence ?? 0) * 100)}%` : 'Analyze text to auto-fill category, priority and assignee'}</p>
          </div>
          <Button type="button" size="sm" variant="secondary" loading={triageLoading} onClick={triage}><Wand2 className="h-3.5 w-3.5" /> Analyze</Button>
        </div>

        {ai?.reasoning && <p className="animate-fade-in rounded-lg bg-muted/70 px-3 py-2 text-[12px] leading-relaxed text-muted-foreground">{ai.reasoning}</p>}

        <div className="grid grid-cols-2 gap-3.5 md:grid-cols-3">
          <Field label="Category">
            <Select value={form.category} onChange={(e) => set('category', e.target.value)}>
              <option value="">Select…</option>
              {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
            </Select>
          </Field>
          <Field label="Impact">
            <Select value={form.impact} onChange={(e) => set('impact', e.target.value)}>{['LOW', 'MEDIUM', 'HIGH'].map((v) => <option key={v}>{v}</option>)}</Select>
          </Field>
          <Field label="Urgency">
            <Select value={form.urgency} onChange={(e) => set('urgency', e.target.value)}>{['LOW', 'MEDIUM', 'HIGH'].map((v) => <option key={v}>{v}</option>)}</Select>
          </Field>
          <Field label="Source">
            <Select value={form.source} onChange={(e) => set('source', e.target.value)}>{['PORTAL', 'EMAIL', 'PHONE', 'CHAT', 'MONITORING', 'API', 'WALK_IN'].map((v) => <option key={v}>{v}</option>)}</Select>
          </Field>
          <Field label="Assignee" className="col-span-2">
            <Select value={form.assigneeId} onChange={(e) => set('assigneeId', e.target.value)}>
              <option value="">Unassigned</option>
              {agents.map((u) => <option key={u.id} value={u.id}>{fullName(u)} · {u.role}</option>)}
            </Select>
          </Field>
        </div>
        {ai?.suggestedAssignee && <p className="flex items-center gap-1.5 text-[12px] font-semibold text-success"><UserPlus className="h-3.5 w-3.5" /> AI recommends {ai.suggestedAssignee.name} (least open workload)</p>}
      </div>
    </Modal>
  );
}
