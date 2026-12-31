import { useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft, Bot, CheckCircle2, Clock, Download, FileText, History, Loader2, Lock, MessageSquare,
  Paperclip, Send, Sparkles, Trash2, UserPlus, Wand2, Copy, GitMerge, AlertTriangle,
} from 'lucide-react';
import { api, errorMessage } from '@/lib/api';
import { useAuth } from '@/store/auth';
import { Avatar, Badge, Button, Card, ConfirmDialog, Modal, PriorityBadge, Select, Spinner, StatusBadge, Tabs, Textarea } from '@/components/ui';
import { Markdown } from '@/components/Markdown';
import { toast } from '@/components/Toast';
import { cn, formatDateTime, fullName, timeAgo } from '@/lib/utils';
import { INCIDENT_TRANSITIONS, type IncidentStatus } from '@resolveiq/shared';

const CATEGORIES = ['Network', 'Hardware', 'Software', 'Access', 'Email', 'Security', 'Database', 'Cloud', 'Printing', 'Other'];

export default function IncidentDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { user } = useAuth();
  const isStaff = ['AGENT', 'TEAM_LEAD', 'MANAGER', 'ADMIN', 'SUPER_ADMIN'].includes(user?.role ?? '');

  const [tab, setTab] = useState('activity');
  const [comment, setComment] = useState('');
  const [internal, setInternal] = useState(false);
  const [statusTarget, setStatusTarget] = useState<IncidentStatus | null>(null);
  const [resolution, setResolution] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const { data: inc, isLoading, isError, error } = useQuery({
    queryKey: ['incident', id],
    queryFn: async () => (await api.get(`/incidents/${id}`)).data,
    enabled: Boolean(id),
    refetchInterval: 15000,
  });
  const { data: users } = useQuery({ queryKey: ['users', 'all'], queryFn: async () => (await api.get('/users')).data as any[] });
  const agents = (users ?? []).filter((u) => ['AGENT', 'TEAM_LEAD', 'MANAGER', 'ADMIN'].includes(u.role));

  const invalidate = () => qc.invalidateQueries({ queryKey: ['incident', id] });

  const commentMutation = useMutation({
    mutationFn: () => api.post(`/incidents/${id}/comments`, { body: comment, visibility: internal ? 'INTERNAL' : 'PUBLIC' }),
    onSuccess: () => { setComment(''); invalidate(); toast.success('Comment added'); },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const transitionMutation = useMutation({
    mutationFn: (status: IncidentStatus) => api.post(`/incidents/${id}/transition`, { status, resolutionSummary: resolution || undefined, note: resolution || undefined }),
    onSuccess: () => { setStatusTarget(null); setResolution(''); invalidate(); qc.invalidateQueries({ queryKey: ['incidents'] }); toast.success('Status updated'); },
    onError: (e) => toast.error(errorMessage(e, 'Transition failed')),
  });

  const patchMutation = useMutation({
    mutationFn: (patch: any) => api.patch(`/incidents/${id}`, patch),
    onSuccess: () => { invalidate(); toast.success('Updated'); },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const watchMutation = useMutation({
    mutationFn: (watch: boolean) => watch ? api.post(`/incidents/${id}/watch`) : api.delete(`/incidents/${id}/watch`),
    onSuccess: invalidate,
  });

  const uploadMutation = useMutation({
    mutationFn: (file: File) => {
      const fd = new FormData();
      fd.append('file', file);
      return api.post(`/incidents/${id}/attachments`, fd, { headers: { 'Content-Type': 'multipart/form-data' } });
    },
    onSuccess: () => { invalidate(); toast.success('Attachment uploaded'); },
    onError: (e) => toast.error(errorMessage(e, 'Upload failed')),
  });

  const deleteMutation = useMutation({
    mutationFn: () => api.delete(`/incidents/${id}`),
    onSuccess: () => { toast.success('Incident deleted'); navigate('/incidents'); },
    onError: (e) => toast.error(errorMessage(e)),
  });

  if (isLoading) return <div className="flex h-[70vh] items-center justify-center"><Spinner className="h-9 w-9" /></div>;
  if (isError || !inc) return (
    <Card className="p-10 text-center">
      <AlertTriangle className="mx-auto mb-3 h-10 w-10 text-destructive" />
      <h2 className="text-lg font-bold">Incident not found</h2>
      <p className="mt-1 text-sm text-muted-foreground">{errorMessage(error)}</p>
      <Button className="mt-4" variant="outline" onClick={() => navigate('/incidents')}><ArrowLeft className="h-4 w-4" /> Back to incidents</Button>
    </Card>
  );

  const allowedNext = (INCIDENT_TRANSITIONS[inc.status as IncidentStatus] ?? []).filter((s) => s !== inc.status);
  const slaOverdue = inc.dueAt && new Date(inc.dueAt).getTime() < Date.now() && !['RESOLVED', 'CLOSED'].includes(inc.status);

  const download = async (att: any) => {
    try {
      const res = await api.get(`/incidents/attachments/${att.id}/download`, { responseType: 'blob' });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement('a'); a.href = url; a.download = att.originalName; a.click(); URL.revokeObjectURL(url);
    } catch (e) { toast.error(errorMessage(e, 'Download failed')); }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <button onClick={() => navigate('/incidents')} className="mb-2 flex items-center gap-1.5 text-[13px] font-bold text-muted-foreground transition hover:text-primary">
            <ArrowLeft className="h-4 w-4" /> All incidents
          </button>
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="rounded-lg bg-primary/10 px-2.5 py-1 font-mono text-[12px] font-extrabold text-primary">{inc.number}</span>
            <StatusBadge status={inc.status} />
            <PriorityBadge priority={inc.priority} />
            {inc.slaBreached && <Badge tone="red"><AlertTriangle className="h-3 w-3" /> SLA Breached</Badge>}
            {slaOverdue && !inc.slaBreached && <Badge tone="amber"><Clock className="h-3 w-3" /> SLA at risk</Badge>}
          </div>
          <h1 className="mt-2 max-w-3xl text-[24px] font-extrabold leading-tight tracking-tight md:text-[28px]">{inc.title}</h1>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => watchMutation.mutate(true)}><UserPlus className="h-4 w-4" /> Watch</Button>
          {isStaff && <Button aria-label="Delete incident" variant="outline" size="sm" className="text-destructive hover:bg-destructive/10" onClick={() => setConfirmDelete(true)}><Trash2 className="h-4 w-4" /></Button>}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1fr_330px]">
        {/* Main */}
        <div className="space-y-5">
          {/* Workflow */}
          {isStaff && allowedNext.length > 0 && (
            <Card className="flex flex-wrap items-center gap-2 p-3.5">
              <span className="mr-1 flex items-center gap-1.5 text-[12px] font-extrabold uppercase tracking-wide text-muted-foreground"><GitMerge className="h-4 w-4" /> Move to</span>
              {allowedNext.map((s) => (
                <Button key={s} size="sm" variant={s === 'RESOLVED' || s === 'CLOSED' ? 'success' : s === 'REOPENED' ? 'danger' : 'outline'}
                  onClick={() => (s === 'RESOLVED' ? setStatusTarget(s) : transitionMutation.mutate(s))}
                  loading={transitionMutation.isPending && statusTarget === s}>
                  {s.replace(/_/g, ' ')}
                </Button>
              ))}
            </Card>
          )}

          <Card className="overflow-hidden">
            <div className="border-b border-border/70 px-4 pt-3">
              <Tabs active={tab} onChange={setTab} tabs={[
                { key: 'activity', label: 'Activity', count: inc.comments?.length },
                { key: 'ai', label: <span className="flex items-center gap-1.5"><Sparkles className="h-3.5 w-3.5 text-violet-500" /> AI Assistant</span> },
                { key: 'files', label: 'Files', count: inc.attachments?.length },
                { key: 'history', label: 'History', count: inc.history?.length },
              ]} />
            </div>

            {tab === 'activity' && (
              <div className="p-5">
                {inc.description && (
                  <div className="mb-5 rounded-xl border border-border/70 bg-muted/30 p-4">
                    <p className="mb-1 text-[11px] font-extrabold uppercase tracking-wider text-muted-foreground">Description</p>
                    <p className="whitespace-pre-wrap text-[14px] leading-relaxed">{inc.description}</p>
                  </div>
                )}

                <div className="space-y-4">
                  {inc.comments?.length === 0 && <p className="py-6 text-center text-sm text-muted-foreground">No comments yet — start the conversation.</p>}
                  {inc.comments?.map((c: any) => (
                    <div key={c.id} className={cn('flex gap-3', c.visibility === 'INTERNAL' && 'rounded-xl border border-amber-500/25 bg-amber-500/[.06] p-3')}>
                      <Avatar user={c.author} size={34} />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-[13.5px] font-bold">{fullName(c.author)}</p>
                          {c.visibility === 'INTERNAL' && <Badge tone="amber"><Lock className="h-3 w-3" /> Internal note</Badge>}
                          <span className="text-[11.5px] text-muted-foreground">{timeAgo(c.createdAt)}</span>
                        </div>
                        <p className="mt-1 whitespace-pre-wrap text-[13.5px] leading-relaxed">{c.body}</p>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Composer */}
                <div className="mt-5 rounded-2xl border border-border bg-card p-3 shadow-soft">
                  <Textarea value={comment} onChange={(e) => setComment(e.target.value)} placeholder={internal ? 'Write an internal note (agents only)…' : 'Reply to the requester…'} rows={3} />
                  <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                    {isStaff ? (
                      <button onClick={() => setInternal((v) => !v)} className={cn('flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[12px] font-bold transition', internal ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300' : 'text-muted-foreground hover:bg-muted')}>
                        <Lock className="h-3.5 w-3.5" /> {internal ? 'Internal note' : 'Public reply'}
                      </button>
                    ) : <span />}
                    <Button size="sm" disabled={!comment.trim()} loading={commentMutation.isPending} onClick={() => commentMutation.mutate()}>
                      <Send className="h-3.5 w-3.5" /> {internal ? 'Add note' : 'Send reply'}
                    </Button>
                  </div>
                </div>
              </div>
            )}

            {tab === 'ai' && <AiToolkit inc={inc} isStaff={isStaff} onUseDraft={(text) => { setComment(text); setTab('activity'); }} />}

            {tab === 'files' && (
              <div className="p-5">
                <input ref={fileRef} type="file" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) uploadMutation.mutate(f); e.target.value = ''; }} />
                <button onClick={() => fileRef.current?.click()} className="mb-4 flex w-full flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-border py-8 text-muted-foreground transition hover:border-primary/50 hover:bg-primary/[.03] hover:text-primary">
                  {uploadMutation.isPending ? <Loader2 className="h-7 w-7 animate-spin" /> : <Paperclip className="h-7 w-7" />}
                  <span className="text-[13px] font-bold">Click to upload an attachment (max 25 MB)</span>
                </button>
                <div className="space-y-2">
                  {inc.attachments?.length === 0 && <p className="py-4 text-center text-sm text-muted-foreground">No files attached.</p>}
                  {inc.attachments?.map((a: any) => (
                    <div key={a.id} className="flex items-center gap-3 rounded-xl border border-border p-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary"><FileText className="h-5 w-5" /></div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13.5px] font-bold">{a.originalName}</p>
                        <p className="text-[11.5px] text-muted-foreground">{(a.size / 1024).toFixed(0)} KB · {formatDateTime(a.createdAt)}</p>
                      </div>
                      <Button size="xs" variant="outline" aria-label={`Download ${a.originalName}`} onClick={() => download(a)}><Download className="h-3.5 w-3.5" /></Button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {tab === 'history' && (
              <div className="p-5">
                <ol className="relative space-y-4 border-l-2 border-border pl-5">
                  {inc.history?.map((h: any) => (
                    <li key={h.id} className="relative">
                      <span className="absolute -left-[27px] top-1 flex h-4 w-4 items-center justify-center rounded-full bg-primary ring-4 ring-background" />
                      <p className="text-[13px] font-bold">{h.action.replace(/_/g, ' ')}{h.field ? ` · ${h.field}` : ''}</p>
                      {h.oldValue && h.newValue && <p className="text-[12px] text-muted-foreground"><span className="line-through">{h.oldValue}</span> → <span className="font-semibold text-foreground">{h.newValue}</span></p>}
                      <p className="text-[11.5px] text-muted-foreground">{fullName(h.actor)} · {formatDateTime(h.createdAt)}</p>
                    </li>
                  ))}
                </ol>
              </div>
            )}
          </Card>
        </div>

        {/* Right rail */}
        <aside className="space-y-4">
          <Card className="space-y-4 p-5">
            <div>
              <p className="mb-2 text-[11px] font-extrabold uppercase tracking-wider text-muted-foreground">Requester</p>
              <div className="flex items-center gap-2.5"><Avatar user={inc.requester} size={38} /><div><p className="text-[14px] font-bold">{fullName(inc.requester)}</p><p className="text-[11.5px] text-muted-foreground">{inc.requester?.email}</p></div></div>
            </div>
            <div>
              <p className="mb-1.5 text-[11px] font-extrabold uppercase tracking-wider text-muted-foreground">Assignee</p>
              <Select aria-label="Assignee" value={inc.assigneeId ?? ''} disabled={!isStaff} onChange={(e) => patchMutation.mutate({ assigneeId: e.target.value || null })}>
                <option value="">Unassigned</option>
                {agents.map((u) => <option key={u.id} value={u.id}>{fullName(u)}</option>)}
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <p className="mb-1.5 text-[11px] font-extrabold uppercase tracking-wider text-muted-foreground">Priority</p>
                <Select aria-label="Priority" value={inc.priority} disabled={!isStaff} onChange={(e) => patchMutation.mutate({ priority: e.target.value })}>
                  {['P1', 'P2', 'P3', 'P4'].map((p) => <option key={p}>{p}</option>)}
                </Select>
              </div>
              <div>
                <p className="mb-1.5 text-[11px] font-extrabold uppercase tracking-wider text-muted-foreground">Category</p>
                <Select aria-label="Category" value={inc.category ?? ''} disabled={!isStaff} onChange={(e) => patchMutation.mutate({ category: e.target.value })}>
                  <option value="">None</option>
                  {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
                </Select>
              </div>
            </div>
          </Card>

          <Card className="space-y-3 p-5 text-[13px]">
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-muted-foreground">SLA & Timing</p>
            <Row icon={<Clock className="h-4 w-4" />} label="Response due" value={inc.responseDueAt ? formatDateTime(inc.responseDueAt) : '—'} />
            <Row icon={<CheckCircle2 className="h-4 w-4" />} label="Resolution due" value={inc.dueAt ? formatDateTime(inc.dueAt) : '—'} danger={slaOverdue} />
            <Row icon={<History className="h-4 w-4" />} label="First response" value={inc.firstRespondedAt ? timeAgo(inc.firstRespondedAt) : 'Pending'} />
            <Row icon={<CheckCircle2 className="h-4 w-4" />} label="Resolved" value={inc.resolvedAt ? formatDateTime(inc.resolvedAt) : '—'} />
            <Row icon={<Clock className="h-4 w-4" />} label="Created" value={formatDateTime(inc.createdAt)} />
          </Card>

          {inc.resolutionSummary && (
            <Card className="border-success/30 bg-success/[.05] p-5">
              <p className="mb-1 flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-success"><CheckCircle2 className="h-4 w-4" /> Resolution</p>
              <p className="text-[13.5px] leading-relaxed">{inc.resolutionSummary}</p>
            </Card>
          )}
        </aside>
      </div>

      {/* Resolve modal */}
      <Modal open={Boolean(statusTarget)} onClose={() => setStatusTarget(null)} title="Resolve incident" subtitle="Provide a resolution summary for the requester and knowledge base."
        footer={<><Button variant="secondary" onClick={() => setStatusTarget(null)}>Cancel</Button><Button variant="success" loading={transitionMutation.isPending} onClick={() => statusTarget && transitionMutation.mutate(statusTarget)}>Confirm resolution</Button></>}>
        <Textarea rows={5} value={resolution} onChange={(e) => setResolution(e.target.value)} placeholder="Root cause, fix applied, and verification steps…" />
      </Modal>

      <ConfirmDialog open={confirmDelete} onClose={() => setConfirmDelete(false)} onConfirm={() => deleteMutation.mutate()} loading={deleteMutation.isPending} title="Delete incident?" message="The incident will be soft-deleted and hidden from default views. Audit history is retained." confirmLabel="Delete" />
    </div>
  );
}

function Row({ icon, label, value, danger }: { icon: React.ReactNode; label: string; value: string; danger?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="flex items-center gap-2 text-muted-foreground">{icon}{label}</span>
      <span className={cn('text-right font-semibold', danger && 'text-destructive')}>{value}</span>
    </div>
  );
}

// ---------------------------------------------------------------------------
function AiToolkit({ inc, isStaff, onUseDraft }: { inc: any; isStaff: boolean; onUseDraft: (t: string) => void }) {
  const [result, setResult] = useState<{ kind: string; data: any } | null>(null);
  const [loading, setLoading] = useState<string | null>(null);

  const run = async (kind: string, fn: () => Promise<any>) => {
    setLoading(kind);
    try {
      const { data } = await fn();
      setResult({ kind, data });
    } catch (e) {
      toast.error(errorMessage(e, 'AI action failed'));
    } finally {
      setLoading(null);
    }
  };

  const tools = [
    { kind: 'troubleshoot', label: 'Troubleshoot', icon: Bot, run: () => run('troubleshoot', () => api.post('/ai/troubleshoot', { incidentId: inc.id })) },
    { kind: 'draft', label: 'Draft reply', icon: Wand2, run: () => run('draft', () => api.post('/ai/draft-reply', { incidentId: inc.id })) },
    { kind: 'duplicates', label: 'Find duplicates', icon: Copy, run: () => run('duplicates', () => api.post('/ai/duplicates', { incidentId: inc.id })) },
    ...(isStaff ? [{ kind: 'rca', label: 'Root cause', icon: GitMerge, run: () => run('rca', () => api.post('/ai/root-cause', { incidentIds: [inc.id], category: inc.category })) }] : []),
  ];

  return (
    <div className="p-5">
      <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {tools.map((t) => (
          <button key={t.kind} onClick={t.run} disabled={loading !== null}
            className="flex flex-col items-center gap-1.5 rounded-xl border border-border bg-card px-2 py-3 text-[12px] font-bold transition hover:-translate-y-0.5 hover:border-violet-400/50 hover:bg-violet-500/5 hover:text-violet-600 disabled:opacity-60 dark:hover:text-violet-300">
            {loading === t.kind ? <Loader2 className="h-5 w-5 animate-spin text-violet-500" /> : <t.icon className="h-5 w-5 text-violet-500" />}
            {t.label}
          </button>
        ))}
      </div>

      {!result && !loading && (
        <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-border py-12 text-center">
          <Sparkles className="h-9 w-9 text-violet-400" />
          <p className="max-w-sm text-sm text-muted-foreground">Run an AI tool to get cited troubleshooting steps, a ready-to-send reply, duplicate matches or root-cause analysis.</p>
        </div>
      )}
      {loading && !result && <div className="space-y-2 py-6">{[...Array(4)].map((_, i) => <div key={i} className="h-4 animate-pulse rounded bg-muted" style={{ width: `${88 - i * 14}%` }} />)}</div>}

      {result?.kind === 'troubleshoot' && (
        <div className="animate-fade-in space-y-3">
          <Markdown content={result.data.answer} />
          {result.data.citations?.length > 0 && <CitationList citations={result.data.citations} />}
        </div>
      )}
      {result?.kind === 'draft' && (
        <div className="animate-fade-in space-y-3">
          <div className="rounded-xl border border-border bg-muted/30 p-4">
            <p className="mb-1 text-[11px] font-extrabold uppercase tracking-wider text-muted-foreground">{result.data.subject}</p>
            <p className="whitespace-pre-wrap text-[13.5px] leading-relaxed">{result.data.body}</p>
          </div>
          <Button size="sm" onClick={() => onUseDraft(result.data.body)}><MessageSquare className="h-4 w-4" /> Use as comment</Button>
        </div>
      )}
      {result?.kind === 'duplicates' && (
        <div className="animate-fade-in space-y-2">
          {result.data.duplicates.length === 0 && <p className="py-6 text-center text-sm text-muted-foreground">No similar open incidents found.</p>}
          {result.data.duplicates.map((d: any) => (
            <div key={d.incidentId} className="flex items-center gap-3 rounded-xl border border-border p-3">
              <div className="flex-1">
                <p className="font-mono text-[11px] font-bold text-primary">{d.number} · {Math.round(d.similarity * 100)}% match</p>
                <p className="truncate text-[13.5px] font-semibold">{d.title}</p>
              </div>
              <StatusBadge status={d.status} />
              <Button size="xs" variant="outline" onClick={() => (window.location.href = `/incidents/${d.incidentId}`)}>Open</Button>
            </div>
          ))}
        </div>
      )}
      {result?.kind === 'rca' && (
        <div className="animate-fade-in space-y-3">
          <Markdown content={result.data.rootCause} />
          <div>
            <p className="mb-1.5 text-[11px] font-extrabold uppercase tracking-wider text-muted-foreground">Recommended actions</p>
            <ul className="space-y-1.5">{result.data.recommendedActions?.map((a: string, i: number) => <li key={i} className="flex gap-2 rounded-lg bg-accent/50 px-3 py-2 text-[13px]"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" />{a}</li>)}</ul>
          </div>
        </div>
      )}
    </div>
  );
}

function CitationList({ citations }: { citations: { id: string; title: string }[] }) {
  const navigate = useNavigate();
  return (
    <div className="space-y-1.5 border-t border-border pt-3">
      <p className="text-[11px] font-extrabold uppercase tracking-wider text-muted-foreground">Sources</p>
      {citations.map((c, i) => (
        <button key={c.id} onClick={() => navigate(`/knowledge/${c.id}`)} className="flex w-full items-center gap-2 rounded-lg bg-accent/50 px-3 py-2 text-left text-[12.5px] font-semibold transition hover:bg-accent">
          <FileText className="h-3.5 w-3.5 text-primary" /> [{i + 1}] {c.title}
        </button>
      ))}
    </div>
  );
}
