import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, BellOff, CheckCheck, ChevronRight } from 'lucide-react';
import { api } from '@/lib/api';
import { Button, EmptyState, PageLoader } from '@/components/ui';
import { cn, formatDateTime } from '@/lib/utils';

export default function Notifications() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const { data, isLoading } = useQuery({
    queryKey: ['notifications', 'page'],
    queryFn: async () => (await api.get('/notifications', { params: { pageSize: 50 } })).data,
  });
  const readAll = useMutation({
    mutationFn: () => api.post('/notifications/read-all'),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['notifications'] }),
  });
  const open = async (n: any) => {
    if (!n.readAt) await api.post(`/notifications/${n.id}/read`);
    qc.invalidateQueries({ queryKey: ['notifications'] });
    if (n.link) navigate(n.link);
  };

  const items = data?.data ?? [];
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">Notifications</h1>
          <p className="mt-1 text-sm text-muted-foreground">Assignment, SLA, approval and workflow alerts.</p>
        </div>
        <Button variant="outline" size="sm" onClick={() => readAll.mutate()}><CheckCheck className="h-4 w-4" /> Mark all read</Button>
      </div>

      <div className="card overflow-hidden">
        {isLoading ? <PageLoader /> : items.length === 0 ? (
          <EmptyState icon={<BellOff className="h-6 w-6" />} title="No notifications" description="You're all caught up." />
        ) : (
          items.map((n: any) => (
            <button key={n.id} onClick={() => open(n)} className={cn('flex w-full items-start gap-3 border-b border-border/60 px-5 py-4 text-left transition hover:bg-accent/40', !n.readAt && 'bg-primary/[.04]')}>
              <div className={cn('mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl', n.readAt ? 'bg-muted text-muted-foreground' : 'bg-primary/10 text-primary')}>
                <Bell className="h-5 w-5" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <p className="truncate text-[14px] font-bold">{n.title}</p>
                  {!n.readAt && <span className="h-2 w-2 shrink-0 rounded-full bg-primary" />}
                </div>
                <p className="mt-0.5 line-clamp-2 text-[13px] text-muted-foreground">{n.body}</p>
                <p className="mt-1 text-[11.5px] font-medium text-muted-foreground">{formatDateTime(n.createdAt)}</p>
              </div>
              {n.link && <ChevronRight className="mt-2 h-4 w-4 shrink-0 text-muted-foreground" />}
            </button>
          ))
        )}
      </div>
    </div>
  );
}
