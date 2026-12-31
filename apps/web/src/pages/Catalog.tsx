import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AppWindow, Clock3, ShieldCheck, ArrowRight, Search, ListChecks } from 'lucide-react';
import { api, errorMessage } from '@/lib/api';
import { Button, EmptyState, Field, Input, Modal, PageLoader, Select, Textarea } from '@/components/ui';
import { toast } from '@/components/Toast';
import { useAuth } from '@/store/auth';

interface FormField { name: string; label: string; type?: string; required?: boolean; options?: string[] | { value: string; label: string }[] }

export default function Catalog() {
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [active, setActive] = useState<any | null>(null);

  const { data: services, isLoading } = useQuery({
    queryKey: ['catalog', 'services'],
    queryFn: async () => (await api.get('/resources/services', { params: { pageSize: 100, isActive: true } })).data.data as any[],
  });
  const { data: categories } = useQuery({
    queryKey: ['catalog', 'categories'],
    queryFn: async () => (await api.get('/resources/service-categories', { params: { pageSize: 100 } })).data.data as any[],
  });

  const catName = (id?: string) => categories?.find((c) => c.id === id)?.name;
  const filtered = useMemo(() => (services ?? []).filter((s) => !q || s.name.toLowerCase().includes(q.toLowerCase()) || (s.shortDescription ?? '').toLowerCase().includes(q.toLowerCase())), [services, q]);

  return (
    <div className="space-y-6">
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-600 via-violet-600 to-fuchsia-600 p-8 text-white md:p-10">
        <div className="pointer-events-none absolute inset-0 grid-bg opacity-20" />
        <div className="relative max-w-2xl">
          <p className="text-[12px] font-bold uppercase tracking-[0.2em] text-white/80">Service Catalog</p>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight md:text-4xl">How can we help you today?</h1>
          <p className="mt-2 text-sm text-white/85">Browse requestable services, submit a form, and track fulfilment with approvals and SLA.</p>
          <div className="relative mt-5 max-w-lg">
            <Search className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search services…" className="h-12 w-full rounded-2xl border-0 pl-12 pr-4 text-sm text-foreground shadow-lift outline-none" />
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between">
        <h2 className="text-lg font-extrabold">Available services <span className="text-muted-foreground">({filtered.length})</span></h2>
        <Button variant="outline" size="sm" onClick={() => navigate('/requests')}><ListChecks className="h-4 w-4" /> My requests</Button>
      </div>

      {isLoading ? <PageLoader /> : filtered.length === 0 ? (
        <div className="card"><EmptyState icon={<AppWindow className="h-6 w-6" />} title="No services found" description="Try a different search or ask an administrator to publish catalog items." /></div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((s) => (
            <button key={s.id} onClick={() => setActive(s)} className="group card flex flex-col p-5 text-left transition hover:-translate-y-1 hover:shadow-lift">
              <div className="mb-3 flex items-start justify-between">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500/15 to-violet-500/15 text-primary transition group-hover:from-indigo-500 group-hover:to-violet-500 group-hover:text-white">
                  <AppWindow className="h-6 w-6" />
                </div>
                {s.requiresApproval && <span className="chip bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300"><ShieldCheck className="h-3 w-3" /> Approval</span>}
              </div>
              <h3 className="text-[16px] font-extrabold">{s.name}</h3>
              <p className="mt-1 line-clamp-2 flex-1 text-[13px] leading-relaxed text-muted-foreground">{s.shortDescription ?? s.description}</p>
              <div className="mt-4 flex items-center justify-between border-t border-border/70 pt-3">
                <span className="flex items-center gap-1.5 text-[12px] font-semibold text-muted-foreground">
                  <Clock3 className="h-3.5 w-3.5" /> {s.slaMinutes ? `${Math.round(s.slaMinutes / 60)}h SLA` : 'Standard'} · {catName(s.categoryId) ?? 'General'}
                </span>
                <span className="flex items-center gap-1 text-[13px] font-bold text-primary opacity-0 transition group-hover:opacity-100">Request <ArrowRight className="h-4 w-4" /></span>
              </div>
            </button>
          ))}
        </div>
      )}

      {active && <RequestModal service={active} onClose={() => setActive(null)} />}
    </div>
  );
}

function RequestModal({ service, onClose }: { service: any; onClose: () => void }) {
  const qc = useQueryClient();
  const { user } = useAuth();
  const fields: FormField[] = useMemo(() => {
    try { return service.formSchema ? JSON.parse(service.formSchema) : []; } catch { return []; }
  }, [service]);
  const [values, setValues] = useState<Record<string, any>>({});
  const [title, setTitle] = useState(service.name);

  const mutation = useMutation({
    mutationFn: async () => {
      const formData: Record<string, any> = {};
      for (const f of fields) formData[f.name] = values[f.name] ?? '';
      return api.post('/resources/requests', {
        title: title || service.name,
        serviceId: service.id,
        priority: 'P3',
        formData,
      });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['resource', 'requests'] });
      toast.success('Request submitted — track it under Requests');
      onClose();
    },
    onError: (e) => toast.error(errorMessage(e, 'Submission failed')),
  });

  return (
    <Modal open onClose={onClose} size="lg" title={service.name} subtitle={service.shortDescription}
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button loading={mutation.isPending} onClick={() => mutation.mutate()}>Submit request</Button></>}>
      <div className="space-y-4">
        <Field label="Request title" required><Input value={title} onChange={(e) => setTitle(e.target.value)} /></Field>
        {fields.length === 0 && <p className="rounded-xl bg-muted/60 p-3 text-[13px] text-muted-foreground">This request has no additional questions.</p>}
        {fields.map((f) => (
          <Field key={f.name} label={f.label} required={f.required}>
            {f.type === 'textarea' ? (
              <Textarea value={values[f.name] ?? ''} onChange={(e) => setValues((v) => ({ ...v, [f.name]: e.target.value }))} />
            ) : f.type === 'select' ? (
              <Select value={values[f.name] ?? ''} onChange={(e) => setValues((v) => ({ ...v, [f.name]: e.target.value }))}>
                <option value="">Select…</option>
                {(f.options ?? []).map((o) => {
                  const val = typeof o === 'string' ? o : o.value;
                  const label = typeof o === 'string' ? o : o.label;
                  return <option key={val} value={val}>{label}</option>;
                })}
              </Select>
            ) : f.type === 'date' ? (
              <Input type="date" value={values[f.name] ?? ''} onChange={(e) => setValues((v) => ({ ...v, [f.name]: e.target.value }))} />
            ) : (
              <Input type={f.type === 'number' ? 'number' : 'text'} value={values[f.name] ?? ''} onChange={(e) => setValues((v) => ({ ...v, [f.name]: e.target.value }))} />
            )}
          </Field>
        ))}
        <p className="text-[11.5px] text-muted-foreground">Submitted as {user?.email}. You can track progress and approvals in Requests.</p>
      </div>
    </Modal>
  );
}
