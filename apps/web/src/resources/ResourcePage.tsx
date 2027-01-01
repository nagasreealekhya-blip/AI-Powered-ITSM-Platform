import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Download, Pencil, Plus, Trash2, Database, RefreshCw } from 'lucide-react';
import { Permissions } from '@resolveiq/shared';
import { api, errorMessage, getPage } from '@/lib/api';
import { useAuth } from '@/store/auth';
import { canWriteResource } from '@/lib/permissions';
import { cn, formatDate, formatDateTime, fullName } from '@/lib/utils';
import { Button, ConfirmDialog, EmptyState, Field, Input, Modal, PageLoader, Pagination, Select, StatusBadge, PriorityBadge, Switch, Textarea } from '@/components/ui';
import { toast } from '@/components/Toast';
import { getResourceConfig, type FieldDef, type ResourceConfig } from './config';

const HIDDEN_AUTO_COLUMNS = new Set([
  'description', 'content', 'body', 'systemPrompt', 'userPrompt', 'conditions', 'actions', 'metadata',
  'configuration', 'attributes', 'formSchema', 'formData', 'payload', 'value', 'rootCause', 'workaround',
  'implementationPlan', 'rollbackPlan', 'testPlan', 'postImplementationReview', 'lessonsLearned', 'symptoms',
  'searchText', 'preferences', 'tags', 'variables', 'recipients', 'config', 'headers', 'response', 'error',
  'lastError', 'passwordHash', 'mfaSecret',
]);

function toInputValue(field: FieldDef, value: any): any {
  if (value === null || value === undefined) return field.defaultValue ?? (field.type === 'boolean' ? false : '');
  if (field.type === 'json') return typeof value === 'string' ? value : JSON.stringify(value, null, 2);
  if (field.type === 'date') return String(value).slice(0, 10);
  if (field.type === 'datetime') {
    const d = new Date(value);
    return isNaN(d.getTime()) ? '' : d.toISOString().slice(0, 16);
  }
  if (field.type === 'boolean') return Boolean(value);
  return value;
}

function fromInputValue(field: FieldDef, value: any): any {
  if (field.type === 'json') {
    if (value === '' || value === undefined || value === null) return null;
    return JSON.parse(value); // validated by caller
  }
  if (field.type === 'number') return value === '' || value === null ? null : Number(value);
  if (field.type === 'boolean') return Boolean(value);
  if ((field.type === 'date' || field.type === 'datetime') && value) return new Date(value).toISOString();
  return value === '' ? null : value;
}

export default function ResourcePage({ resourceKey, embedded = false, config: configProp }: { resourceKey: string; embedded?: boolean; config?: ResourceConfig }) {
  const config = configProp ?? getResourceConfig(resourceKey);
  const qc = useQueryClient();
  const user = useAuth((s) => s.user);
  const has = useAuth((s) => s.has);
  const isStaff = ['AGENT', 'TEAM_LEAD', 'MANAGER', 'ADMIN', 'SUPER_ADMIN'].includes(user?.role ?? '');
  const canWrite = !config.readOnly && canWriteResource(resourceKey, has, isStaff);
  const canExport = has(Permissions.REPORTS_READ);

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [editing, setEditing] = useState<any | null>(null);
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState<any | null>(null);

  const filterFields = config.fields.filter((f) => f.filter && f.type === 'select');
  const dynamicUrls = useMemo(
    () => [...new Set(config.fields.filter((f) => f.optionsUrl).map((f) => f.optionsUrl!))],
    [config],
  );

  const optionsQueries = useQuery({
    queryKey: ['option-sources', dynamicUrls],
    queryFn: async () => {
      const entries = await Promise.all(
        dynamicUrls.map(async (url) => {
          const { data } = await api.get(url);
          return [url, Array.isArray(data) ? data : data?.data ?? []] as const;
        }),
      );
      return Object.fromEntries(entries);
    },
    enabled: dynamicUrls.length > 0,
    staleTime: 60_000,
  });
  const optionMap = optionsQueries.data ?? {};

  const params = useMemo(
    () => ({ page, pageSize: config.pageSize ?? 12, q: search || undefined, ...filters }),
    [page, search, filters, config.pageSize],
  );

  const { data, isLoading, isError, error, refetch, isFetching } = useQuery({
    queryKey: ['resource', resourceKey, params],
    queryFn: () => getPage<any>(`/resources/${resourceKey}`, params),
    placeholderData: (prev) => prev,
  });

  const rows: any[] = data?.data ?? [];
  const total = data?.meta.total ?? 0;
  const totalPages = data?.meta.totalPages ?? 1;

  const columns = useMemo(() => {
    if (config.columns?.length) return config.columns;
    const fromFields = config.fields.slice(0, 6).map((f) => f.name);
    if (fromFields.length) return fromFields;
    if (rows[0]) return Object.keys(rows[0]).filter((k) => !HIDDEN_AUTO_COLUMNS.has(k)).slice(0, 6);
    return ['id'];
  }, [config, rows]);

  const saveMutation = useMutation({
    mutationFn: async ({ id, payload }: { id?: string; payload: any }) => {
      if (id) return api.patch(`/resources/${resourceKey}/${id}`, payload);
      return api.post(`/resources/${resourceKey}`, payload);
    },
    onSuccess: (_d, vars) => {
      qc.invalidateQueries({ queryKey: ['resource', resourceKey] });
      toast.success(vars.id ? `${config.singular} updated` : `${config.singular} created`);
      setCreating(false);
      setEditing(null);
    },
    onError: (e) => toast.error(errorMessage(e, 'Save failed')),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/resources/${resourceKey}/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['resource', resourceKey] });
      toast.success(`${config.singular} deleted`);
      setDeleting(null);
    },
    onError: (e) => toast.error(errorMessage(e, 'Delete failed')),
  });

  const exportCsv = async () => {
    try {
      const res = await api.get(`/analytics/export/${resourceKey}`, { responseType: 'blob' });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${resourceKey}-${Date.now()}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success('Export started');
    } catch (e) {
      toast.error(errorMessage(e, 'Export failed (requires reports permission)'));
    }
  };

  const resolveOptionLabel = (field: FieldDef | undefined, value: any): string | null => {
    if (!field || value === null || value === undefined || value === '') return null;
    if (field.options) return field.options.find((o) => o.value === value)?.label ?? String(value);
    if (field.optionsUrl) {
      const rows = optionMap[field.optionsUrl] ?? [];
      const row = rows.find((r: any) => r[field.optionValue ?? 'id'] === value);
      if (!row) return String(value);
      return typeof field.optionLabel === 'function' ? field.optionLabel(row) : row[field.optionLabel ?? 'name'];
    }
    return null;
  };

  const renderCell = (key: string, row: any) => {
    const value = row[key];
    const field = config.fields.find((f) => f.name === key);
    if (value === null || value === undefined || value === '') return <span className="text-muted-foreground">—</span>;

    if (key === 'status') return <StatusBadge status={String(value)} />;
    if (key === 'priority') return <PriorityBadge priority={String(value)} />;
    if (typeof value === 'boolean') return <span className={value ? 'font-semibold text-success' : 'text-muted-foreground'}>{value ? 'Yes' : 'No'}</span>;

    if (field?.type === 'select') {
      const label = resolveOptionLabel(field, value);
      const isStatus = field.name === 'status';
      return isStatus ? <StatusBadge status={String(value)} /> : <span className="font-medium">{label ?? String(value)}</span>;
    }
    if (field?.type === 'date') return <span className="whitespace-nowrap text-[13px]">{formatDate(value)}</span>;
    if (field?.type === 'datetime' || key.endsWith('At')) return <span className="whitespace-nowrap text-[13px] text-muted-foreground">{formatDateTime(value)}</span>;

    if (field?.optionsUrl) {
      const label = resolveOptionLabel(field, value);
      return <span className="font-medium">{label ?? String(value)}</span>;
    }
    if (field?.type === 'json' || (typeof value === 'object')) {
      return <code className="block max-w-[260px] truncate rounded bg-muted px-1.5 py-0.5 text-[11.5px]" title={JSON.stringify(value)}>{JSON.stringify(value)}</code>;
    }
    if (Array.isArray(value)) return <span className="text-[13px]">{value.join(', ')}</span>;
    if (key === 'email') return <a href={`mailto:${value}`} className="text-primary hover:underline">{String(value)}</a>;
    if (key === 'url') return <a href={String(value)} target="_blank" rel="noreferrer" className="text-primary hover:underline">{String(value)}</a>;

    const str = String(value);
    return <span className={cn('text-[13.5px]', key === 'title' || key === 'name' || key === 'number' ? 'font-semibold' : '')} title={str}>{str.length > 60 ? `${str.slice(0, 60)}…` : str}</span>;
  };

  return (
    <div className={cn(!embedded && 'space-y-5')}>
      {!embedded && (
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight">{config.title}</h1>
            {config.description && <p className="mt-1 max-w-2xl text-sm text-muted-foreground">{config.description}</p>}
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => refetch()}><RefreshCw className={cn('h-4 w-4', isFetching && 'animate-spin')} /> Refresh</Button>
            {canExport && <Button variant="outline" size="sm" onClick={exportCsv}><Download className="h-4 w-4" /> Export</Button>}
            {canWrite && (
              <Button size="sm" onClick={() => setCreating(true)}><Plus className="h-4 w-4" /> New {config.singular}</Button>
            )}
          </div>
        </div>
      )}

      {embedded && canWrite && (
        <div className="mb-3 flex justify-end gap-2">
          {canExport && <Button variant="outline" size="sm" onClick={exportCsv}><Download className="h-4 w-4" /> Export</Button>}
          <Button size="sm" onClick={() => setCreating(true)}><Plus className="h-4 w-4" /> New</Button>
        </div>
      )}

      <div className="card overflow-hidden">
        {/* Toolbar */}
        <div className="flex flex-col gap-3 border-b border-border/70 p-3.5 lg:flex-row lg:items-center">
          <div className="flex-1">
            <Input
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              placeholder={config.searchPlaceholder ?? `Search ${config.title.toLowerCase()}…`}
              className="lg:max-w-sm"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {filterFields.map((f) => (
              <Select
                key={f.name}
                aria-label={`Filter by ${f.label}`}
                value={filters[f.name] ?? ''}
                onChange={(e) => { setFilters((p) => ({ ...p, [f.name]: e.target.value })); setPage(1); }}
                className="h-9 w-auto min-w-[130px] text-[13px]"
              >
                <option value="">All {f.label}</option>
                {(f.options ?? []).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </Select>
            ))}
          </div>
        </div>

        {/* Table */}
        {isLoading ? (
          <PageLoader label={`Loading ${config.title.toLowerCase()}…`} />
        ) : isError ? (
          <EmptyState icon={<Database className="h-6 w-6" />} title="Could not load records" description={errorMessage(error)} action={<Button variant="outline" size="sm" onClick={() => refetch()}>Retry</Button>} />
        ) : rows.length === 0 ? (
          <EmptyState icon={<Database className="h-6 w-6" />} title={`No ${config.title.toLowerCase()} yet`} description={config.readOnly ? 'Events will appear here as the system runs.' : 'Create the first record to get started.'}
            action={canWrite ? <Button size="sm" onClick={() => setCreating(true)}><Plus className="h-4 w-4" /> Create</Button> : undefined} />
        ) : (
          <div className="table-wrap" role="region" aria-label={`${config.title} table`} tabIndex={0}>
            <table className="data-table">
              <thead>
                <tr>
                  {columns.map((c) => <th key={c}>{c.replace(/([A-Z])/g, ' $1').replace(/^./, (x) => x.toUpperCase())}</th>)}
                  {canWrite && <th className="w-[90px] text-right">Actions</th>}
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id}>
                    {columns.map((c) => <td key={c}>{renderCell(c, row)}</td>)}
                    {canWrite && (
                      <td>
                        <div className="flex items-center justify-end gap-1">
                          <button aria-label={`Edit ${config.singular}`} onClick={() => setEditing(row)} className="rounded-lg p-1.5 text-muted-foreground transition hover:bg-primary/10 hover:text-primary" title="Edit">
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button aria-label={`Delete ${config.singular}`} onClick={() => setDeleting(row)} className="rounded-lg p-1.5 text-muted-foreground transition hover:bg-destructive/10 hover:text-destructive" title="Delete">
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {!isLoading && total > 0 && (
          <div className="border-t border-border/70">
            <Pagination page={page} totalPages={totalPages} total={total} pageSize={config.pageSize ?? 12} onPage={setPage} />
          </div>
        )}
      </div>

      {/* Create / Edit modal */}
      <RecordForm
        config={config}
        record={editing}
        open={creating || Boolean(editing)}
        onClose={() => { setCreating(false); setEditing(null); }}
        optionMap={optionMap}
        saving={saveMutation.isPending}
        onSubmit={(payload) => saveMutation.mutate({ id: editing?.id, payload })}
      />

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={() => deleteMutation.mutate(deleting.id)}
        loading={deleteMutation.isPending}
        title={`Delete ${config.singular.toLowerCase()}?`}
        message={`This will permanently delete "${deleting?.name ?? deleting?.title ?? deleting?.number ?? deleting?.id}". This action cannot be undone.`}
      />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Generated form
// ---------------------------------------------------------------------------
function RecordForm({ config, record, open, onClose, onSubmit, saving, optionMap }: {
  config: ResourceConfig;
  record: any | null;
  open: boolean;
  onClose: () => void;
  onSubmit: (payload: any) => void;
  saving: boolean;
  optionMap: Record<string, any[]>;
}) {
  const initial = useMemo(() => {
    const base: Record<string, any> = {};
    for (const f of config.fields) base[f.name] = toInputValue(f, record?.[f.name] ?? f.defaultValue);
    return base;
  }, [config, record, open]);

  const [values, setValues] = useState<Record<string, any>>(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  // Reset when opening a different record.
  const [lastKey, setLastKey] = useState('');
  const key = `${open}-${record?.id ?? 'new'}`;
  if (key !== lastKey) {
    setLastKey(key);
    setValues(initial);
    setErrors({});
  }

  const set = (name: string, v: any) => setValues((p) => ({ ...p, [name]: v }));

  const submit = () => {
    const payload: Record<string, any> = {};
    const errs: Record<string, string> = {};
    for (const f of config.fields) {
      let v = values[f.name];
      if (f.required && (v === '' || v === null || v === undefined)) {
        errs[f.name] = 'Required';
        continue;
      }
      try {
        v = fromInputValue(f, v);
      } catch {
        errs[f.name] = 'Invalid JSON';
        continue;
      }
      payload[f.name] = v;
    }
    if (Object.keys(errs).length) {
      setErrors(errs);
      return;
    }
    onSubmit(payload);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title={`${record ? 'Edit' : 'New'} ${config.singular}`}
      subtitle={config.title}
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button loading={saving} onClick={submit}>{record ? 'Save changes' : 'Create'}</Button></>}
    >
      {config.fields.length === 0 ? (
        <p className="text-sm text-muted-foreground">This is a read-only system resource.</p>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {config.fields.map((f) => (
            <Field key={f.name} label={f.label} required={f.required} error={errors[f.name]} hint={f.help} className={cn(f.full || f.type === 'textarea' || f.type === 'json' ? 'sm:col-span-2' : '')}>
              {f.type === 'textarea' ? (
                <Textarea rows={f.rows ?? 4} value={values[f.name] ?? ''} onChange={(e) => set(f.name, e.target.value)} placeholder={f.placeholder} />
              ) : f.type === 'json' ? (
                <Textarea rows={6} className="font-mono text-[12px]" value={values[f.name] ?? ''} onChange={(e) => set(f.name, e.target.value)} placeholder={f.placeholder ?? '{ }'} />
              ) : f.type === 'boolean' ? (
                <div className="flex h-10 items-center"><Switch checked={Boolean(values[f.name])} onChange={(v) => set(f.name, v)} /></div>
              ) : f.type === 'select' ? (
                <Select value={values[f.name] ?? ''} onChange={(e) => set(f.name, e.target.value)}>
                  <option value="">Select…</option>
                  {(f.options ?? (optionMap[f.optionsUrl!] ?? []).map((r) => ({
                    value: r[f.optionValue ?? 'id'],
                    label: typeof f.optionLabel === 'function' ? f.optionLabel(r) : r[f.optionLabel ?? 'name'],
                  }))).map((o: any) => <option key={o.value} value={o.value}>{o.label}</option>)}
                </Select>
              ) : (
                <Input
                  type={f.type === 'number' ? 'number' : f.type === 'date' ? 'date' : f.type === 'datetime' ? 'datetime-local' : 'text'}
                  step={f.step}
                  min={f.min}
                  value={values[f.name] ?? ''}
                  onChange={(e) => set(f.name, e.target.value)}
                  placeholder={f.placeholder}
                />
              )}
            </Field>
          ))}
        </div>
      )}
    </Modal>
  );
}
