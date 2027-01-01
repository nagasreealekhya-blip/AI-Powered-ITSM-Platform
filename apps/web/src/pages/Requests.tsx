import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CheckCircle2, Clock3, Send, ShieldCheck, XCircle, PackageCheck, MessageSquare, Lock,
} from 'lucide-react';
import { Permissions } from '@resolveiq/shared';
import { api, errorMessage, getPage, type Page } from '@/lib/api';
import { useAuth } from '@/store/auth';
import { formatDateTime, fullName } from '@/lib/utils';
import {
  Button, EmptyState, Modal, PageLoader, Pagination, PriorityBadge, StatusBadge, Textarea,
} from '@/components/ui';
import { toast } from '@/components/Toast';

const STATUS_FILTERS = ['', 'SUBMITTED', 'PENDING_APPROVAL', 'APPROVED', 'REJECTED', 'IN_FULFILLMENT', 'FULFILLED', 'COMPLETED'];

export default function Requests() {
  const has = useAuth((s) => s.has);
  const user = useAuth((s) => s.user);
  const qc = useQueryClient();
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('');
  const [activeId, setActiveId] = useState<string | null>(null);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['requests', page, status],
    queryFn: () =>
      getPage<any>('/resources/requests', { page, pageSize: 12, status: status || undefined }),
  });

  const { data: users } = useQuery({
    queryKey: ['users', 'all'],
    queryFn: async () => (await api.get('/users')).data as any[],
  });
  const userName = (id?: string | null) => {
    const u = users?.find((x) => x.id === id);
    return u ? fullName(u) : id ? 'User' : '—';
  };

  const rows = data?.data ?? [];
  const meta = (data as Page<any> | undefined)?.meta;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight md:text-[28px]">Service Requests</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Track submissions, approvals, fulfilment and requester comments.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <select
            aria-label="Filter by status"
            value={status}
            onChange={(e) => { setStatus(e.target.value); setPage(1); }}
            className="h-10 rounded-xl border border-input bg-card px-3 text-[13px] font-semibold"
          >
            {STATUS_FILTERS.map((s) => (
              <option key={s} value={s}>{s ? s.replace(/_/g, ' ') : 'All statuses'}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="card overflow-hidden">
        {isLoading ? (
          <PageLoader label="Loading requests…" />
        ) : isError ? (
          <EmptyState icon={<Clock3 className="h-6 w-6" />} title="Could not load requests" description={errorMessage(error)} action={<Button variant="outline" size="sm" onClick={() => refetch()}>Retry</Button>} />
        ) : rows.length === 0 ? (
          <EmptyState icon={<PackageCheck className="h-6 w-6" />} title="No requests yet" description="Submit one from the Service Catalog." />
        ) : (
          <div className="table-wrap" role="region" aria-label="Service requests" tabIndex={0}>
            <table className="data-table">
              <thead>
                <tr><th>Request</th><th>Title</th><th>Status</th><th>Priority</th><th>Requester</th><th>Updated</th></tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} className="cursor-pointer" onClick={() => setActiveId(r.id)}>
                    <td className="font-mono text-[11.5px] font-bold text-primary">{r.number ?? r.id.slice(0, 8)}</td>
                    <td className="max-w-[320px] truncate font-semibold">{r.title}</td>
                    <td><StatusBadge status={r.status} /></td>
                    <td><PriorityBadge priority={r.priority} /></td>
                    <td className="text-[13px]">{userName(r.requesterId)}</td>
                    <td className="whitespace-nowrap text-[12px] text-muted-foreground">{formatDateTime(r.updatedAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {meta && meta.total > 0 && (
          <div className="border-t border-border/70">
            <Pagination page={page} totalPages={meta.totalPages} total={meta.total} pageSize={meta.pageSize} onPage={setPage} />
          </div>
        )}
      </div>

      {activeId && (
        <RequestDetail
          id={activeId}
          onClose={() => setActiveId(null)}
          canApprove={has(Permissions.REQUEST_APPROVE)}
          canFulfill={has(Permissions.REQUEST_FULFILL)}
          isStaff={['AGENT', 'TEAM_LEAD', 'MANAGER', 'ADMIN', 'SUPER_ADMIN'].includes(user?.role ?? '')}
          currentUserId={user?.id}
          userName={userName}
          onChanged={() => { qc.invalidateQueries({ queryKey: ['requests'] }); qc.invalidateQueries({ queryKey: ['request', activeId] }); }}
        />
      )}
    </div>
  );
}

function RequestDetail({
  id, onClose, canApprove, canFulfill, isStaff, currentUserId, userName, onChanged,
}: {
  id: string;
  onClose: () => void;
  canApprove: boolean;
  canFulfill: boolean;
  isStaff: boolean;
  currentUserId?: string;
  userName: (id?: string | null) => string;
  onChanged: () => void;
}) {
  const qc = useQueryClient();
  const [comment, setComment] = useState('');
  const [internal, setInternal] = useState(false);
  const [decisionNote, setDecisionNote] = useState('');

  const { data: req, isLoading } = useQuery({
    queryKey: ['request', id],
    queryFn: async () => (await api.get(`/requests/${id}`)).data,
  });

  const act = useMutation({
    mutationFn: async ({ url, body, method = 'post' }: { url: string; body?: any; method?: 'post' | 'patch' }) =>
      api[method](url, body),
    onSuccess: (_d, vars) => {
      toast.success('Request updated');
      setComment(''); setDecisionNote('');
      qc.invalidateQueries({ queryKey: ['request', id] });
      onChanged();
      void vars;
    },
    onError: (e) => toast.error(errorMessage(e, 'Action failed')),
  });

  const addComment = () => {
    if (!comment.trim()) return;
    act.mutate({ url: `/requests/${id}/comments`, body: { body: comment, visibility: internal ? 'INTERNAL' : 'PUBLIC' } });
  };

  const isOwner = req?.requesterId === currentUserId;
  const canSubmit = (isOwner || isStaff) && ['DRAFT', 'SUBMITTED'].includes(req?.status);
  const pendingApproval = req?.status === 'PENDING_APPROVAL' || req?.approvalStatus === 'PENDING';
  const canDecide = canApprove && pendingApproval;
  const canComplete = canFulfill && ['APPROVED', 'IN_FULFILLMENT'].includes(req?.status);

  return (
    <Modal open onClose={onClose} size="lg" title={req ? `${req.number ?? 'Request'} · ${req.title ?? ''}` : 'Request'}
      subtitle={req ? <span className="flex items-center gap-2"><StatusBadge status={req.status} /><PriorityBadge priority={req.priority} /></span> : undefined}
      footer={<Button variant="secondary" onClick={onClose}>Close</Button>}>
      {isLoading || !req ? <PageLoader label="Loading request…" /> : (
        <div className="space-y-5">
          {/* Workflow actions */}
          <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-border/70 bg-muted/30 p-3">
            {canSubmit && (
              <Button size="sm" variant="outline" loading={act.isPending}
                onClick={() => act.mutate({ url: `/requests/${id}/submit` })}>
                <Send className="h-4 w-4" /> Submit for approval
              </Button>
            )}
            {canDecide && (
              <>
                <Button size="sm" variant="success" loading={act.isPending}
                  onClick={() => act.mutate({ url: `/requests/${id}/approve`, body: { comment: decisionNote } })}>
                  <CheckCircle2 className="h-4 w-4" /> Approve
                </Button>
                <Button size="sm" variant="danger" loading={act.isPending}
                  onClick={() => act.mutate({ url: `/requests/${id}/reject`, body: { comment: decisionNote } })}>
                  <XCircle className="h-4 w-4" /> Reject
                </Button>
                <input
                  value={decisionNote}
                  onChange={(e) => setDecisionNote(e.target.value)}
                  placeholder="Approval note (optional)"
                  className="h-9 min-w-[200px] flex-1 rounded-lg border border-input bg-card px-3 text-[13px]"
                />
              </>
            )}
            {canComplete && (
              <Button size="sm" variant="primary" loading={act.isPending}
                onClick={() => act.mutate({ url: `/requests/${id}/fulfill`, body: {} })}>
                <PackageCheck className="h-4 w-4" /> Mark fulfilled
              </Button>
            )}
            {!canSubmit && !canDecide && !canComplete && (
              <p className="text-[12.5px] font-semibold text-muted-foreground">
                Current state: {req.status.replace(/_/g, ' ')}
                {req.approvalStatus ? ` · Approval ${req.approvalStatus.toLowerCase()}` : ''}
              </p>
            )}
          </div>

          {/* Meta */}
          <div className="grid grid-cols-2 gap-3 text-[13px] sm:grid-cols-3">
            <Meta label="Requester" value={userName(req.requesterId)} />
            <Meta label="Assignee" value={req.assigneeId ? userName(req.assigneeId) : 'Unassigned'} />
            <Meta label="Created" value={formatDateTime(req.createdAt)} />
            {req.approvedAt && <Meta label="Decided" value={formatDateTime(req.approvedAt)} />}
            {req.fulfilledAt && <Meta label="Fulfilled" value={formatDateTime(req.fulfilledAt)} />}
          </div>
          {req.approvalComment && (
            <div className="rounded-xl border border-border/70 bg-muted/30 p-3 text-[13px]">
              <p className="mb-0.5 text-[11px] font-extrabold uppercase tracking-wide text-muted-foreground">Approval note</p>
              {req.approvalComment}
            </div>
          )}
          {req.fulfillmentNotes && (
            <div className="rounded-xl border border-success/30 bg-success/5 p-3 text-[13px]">
              <p className="mb-0.5 text-[11px] font-extrabold uppercase tracking-wide text-success">Fulfilment notes</p>
              {req.fulfillmentNotes}
            </div>
          )}

          {/* Comments */}
          <div>
            <p className="mb-2 text-[12px] font-extrabold uppercase tracking-wide text-muted-foreground">
              Conversation ({req.comments?.length ?? 0})
            </p>
            <div className="max-h-64 space-y-2.5 overflow-y-auto pr-1">
              {(req.comments ?? []).length === 0 && <p className="text-[13px] text-muted-foreground">No comments yet.</p>}
              {req.comments?.map((c: any) => (
                <div key={c.id} className={`rounded-xl border p-3 text-[13px] ${c.visibility === 'INTERNAL' ? 'border-amber-500/25 bg-amber-500/[.06]' : 'border-border/70 bg-card'}`}>
                  <div className="mb-1 flex items-center gap-2 text-[11.5px] font-bold text-muted-foreground">
                    <span>{userName(c.authorId)}</span>
                    {c.visibility === 'INTERNAL' && <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400"><Lock className="h-3 w-3" /> Internal</span>}
                    <span className="ml-auto">{formatDateTime(c.createdAt)}</span>
                  </div>
                  <p className="whitespace-pre-wrap leading-relaxed">{c.body}</p>
                </div>
              ))}
            </div>
            <div className="mt-3 space-y-2">
              <Textarea rows={2} value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Write a comment…" />
              <div className="flex items-center justify-between gap-2">
                {isStaff ? (
                  <button type="button" onClick={() => setInternal((v) => !v)}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[12px] font-bold transition ${internal ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300' : 'text-muted-foreground hover:bg-muted'}`}>
                    <Lock className="h-3.5 w-3.5" /> {internal ? 'Internal note' : 'Public reply'}
                  </button>
                ) : <span />}
                <Button size="sm" disabled={!comment.trim()} loading={act.isPending} onClick={addComment}>
                  <MessageSquare className="h-4 w-4" /> Send
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </Modal>
  );
}

function Meta({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-muted/40 px-3 py-2">
      <p className="text-[10.5px] font-extrabold uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="mt-0.5 truncate font-bold">{value}</p>
    </div>
  );
}
