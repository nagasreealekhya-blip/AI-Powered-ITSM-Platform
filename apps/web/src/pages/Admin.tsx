import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Users, Building2, Workflow, AppWindow, Webhook, Bot, ScrollText, Settings2, Plus, Pencil, Trash2, ShieldCheck, Cpu,
} from 'lucide-react';
import { api, errorMessage } from '@/lib/api';
import ResourcePage from '@/resources/ResourcePage';
import { Avatar, Button, ConfirmDialog, Field, Input, Modal, PageLoader, Select, StatusBadge, Tabs } from '@/components/ui';
import { toast } from '@/components/Toast';
import { fullName } from '@/lib/utils';

const TABS = [
  { key: 'users', label: 'Users', icon: Users },
  { key: 'teams', label: 'Teams', icon: Users },
  { key: 'departments', label: 'Departments', icon: Building2 },
  { key: 'workflow', label: 'Workflow Rules', icon: Workflow },
  { key: 'catalog', label: 'Catalog', icon: AppWindow },
  { key: 'webhooks', label: 'Webhooks', icon: Webhook },
  { key: 'ai', label: 'AI Governance', icon: Bot },
  { key: 'audit', label: 'Audit Logs', icon: ScrollText },
  { key: 'settings', label: 'Settings', icon: Settings2 },
];

export default function Admin() {
  const [tab, setTab] = useState('users');
  return (
    <div className="space-y-5">
      <div>
        <h1 className="flex items-center gap-2.5 text-2xl font-extrabold tracking-tight md:text-[28px]"><ShieldCheck className="h-7 w-7 text-primary" /> Administration</h1>
        <p className="mt-1 text-sm text-muted-foreground">Identity, teams, automation, catalog, integrations, AI governance, audit and system settings.</p>
      </div>
      <div className="overflow-x-auto"><Tabs active={tab} onChange={setTab} tabs={TABS.map((t) => ({ key: t.key, label: <span className="flex items-center gap-1.5"><t.icon className="h-4 w-4" />{t.label}</span> }))} /></div>

      {tab === 'users' && <UserAdmin />}
      {tab === 'teams' && <ResourcePage resourceKey="teams" embedded />}
      {tab === 'departments' && <ResourcePage resourceKey="departments" embedded />}
      {tab === 'workflow' && <ResourcePage resourceKey="workflow-rules" embedded />}
      {tab === 'catalog' && <ResourcePage resourceKey="services" embedded />}
      {tab === 'webhooks' && <ResourcePage resourceKey="webhooks" embedded />}
      {tab === 'ai' && <AiGovernance />}
      {tab === 'audit' && <ResourcePage resourceKey="audit-logs" embedded />}
      {tab === 'settings' && <ResourcePage resourceKey="settings" embedded />}
    </div>
  );
}

// ---------------------------------------------------------------------------
function UserAdmin() {
  const qc = useQueryClient();
  const { data: users, isLoading } = useQuery({ queryKey: ['admin-users'], queryFn: async () => (await api.get('/users')).data as any[] });
  const { data: teams } = useQuery({ queryKey: ['admin-teams'], queryFn: async () => (await api.get('/resources/teams', { params: { pageSize: 100 } })).data.data as any[] });
  const { data: departments } = useQuery({ queryKey: ['admin-depts'], queryFn: async () => (await api.get('/resources/departments', { params: { pageSize: 100 } })).data.data as any[] });

  const [editing, setEditing] = useState<any | null>(null);
  const [open, setOpen] = useState(false);
  const [deleting, setDeleting] = useState<any | null>(null);

  const save = useMutation({
    mutationFn: async (payload: any) => {
      if (editing?.id) return api.patch(`/users/${editing.id}`, payload);
      return api.post('/users', payload);
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['admin-users'] }); toast.success('User saved'); setOpen(false); setEditing(null); },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const remove = useMutation({
    mutationFn: (id: string) => api.delete(`/users/${id}`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['admin-users'] }); toast.success('User deactivated'); setDeleting(null); },
    onError: (e) => toast.error(errorMessage(e)),
  });

  return (
    <div className="card overflow-hidden">
      <div className="flex items-center justify-between border-b border-border/70 p-4">
        <div>
          <h2 className="text-[15px] font-extrabold">Users & roles</h2>
          <p className="text-[12.5px] text-muted-foreground">{users?.length ?? 0} accounts · role-based access control</p>
        </div>
        <Button size="sm" onClick={() => { setEditing(null); setOpen(true); }}><Plus className="h-4 w-4" /> Add user</Button>
      </div>
      {isLoading ? <PageLoader /> : (
        <div className="table-wrap" role="region" aria-label="Users" tabIndex={0}>
          <table className="data-table">
            <thead><tr><th>User</th><th>Role</th><th>Status</th><th>Team</th><th className="text-right">Actions</th></tr></thead>
            <tbody>
              {users?.map((u) => (
                <tr key={u.id}>
                  <td>
                    <div className="flex items-center gap-3">
                      <Avatar user={u} size={36} />
                      <div><p className="font-bold">{fullName(u)}</p><p className="text-[12px] text-muted-foreground">{u.email}</p></div>
                    </div>
                  </td>
                  <td><span className="chip bg-primary/10 text-primary">{u.role.replace(/_/g, ' ')}</span></td>
                  <td><StatusBadge status={u.status} /></td>
                  <td className="text-[13px]">{teams?.find((t) => t.id === u.teamId)?.name ?? '—'}</td>
                  <td>
                    <div className="flex justify-end gap-1">
                      <button aria-label={`Edit ${fullName(u)}`} className="rounded-lg p-2 text-muted-foreground hover:bg-primary/10 hover:text-primary" onClick={() => { setEditing(u); setOpen(true); }}><Pencil className="h-4 w-4" /></button>
                      <button aria-label={`Delete ${fullName(u)}`} className="rounded-lg p-2 text-muted-foreground hover:bg-destructive/10 hover:text-destructive" onClick={() => setDeleting(u)}><Trash2 className="h-4 w-4" /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {open && (
        <UserModal
          user={editing}
          teams={teams ?? []}
          departments={departments ?? []}
          onClose={() => { setOpen(false); setEditing(null); }}
          saving={save.isPending}
          onSubmit={(payload) => save.mutate(payload)}
        />
      )}
      <ConfirmDialog open={Boolean(deleting)} onClose={() => setDeleting(null)} onConfirm={() => remove.mutate(deleting.id)} loading={remove.isPending} title="Deactivate user?" message={`${fullName(deleting)} will be soft-deleted and unable to sign in.`} confirmLabel="Deactivate" />
    </div>
  );
}

function UserModal({ user, teams, departments, onClose, onSubmit, saving }: any) {
  const [form, setForm] = useState({
    email: user?.email ?? '', password: '', firstName: user?.firstName ?? '', lastName: user?.lastName ?? '',
    role: user?.role ?? 'AGENT', status: user?.status ?? 'ACTIVE', jobTitle: user?.jobTitle ?? '',
    teamId: user?.teamId ?? '', departmentId: user?.departmentId ?? '',
  });
  const set = (k: string, v: any) => setForm((f) => ({ ...f, [k]: v }));
  return (
    <Modal open onClose={onClose} size="lg" title={user ? 'Edit user' : 'Create user'}
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button loading={saving} onClick={() => onSubmit(form)}>{user ? 'Save changes' : 'Create user'}</Button></>}>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="First name"><Input value={form.firstName} onChange={(e) => set('firstName', e.target.value)} /></Field>
        <Field label="Last name"><Input value={form.lastName} onChange={(e) => set('lastName', e.target.value)} /></Field>
        <Field label="Email" required><Input type="email" value={form.email} onChange={(e) => set('email', e.target.value)} disabled={Boolean(user)} /></Field>
        <Field label={user ? 'New password (leave blank to keep)' : 'Temporary password'} required={!user}><Input type="password" value={form.password} onChange={(e) => set('password', e.target.value)} placeholder="Min 8 characters" /></Field>
        <Field label="Role">
          <Select value={form.role} onChange={(e) => set('role', e.target.value)}>
            {['END_USER', 'AGENT', 'TEAM_LEAD', 'MANAGER', 'ADMIN', 'SUPER_ADMIN'].map((r) => <option key={r}>{r}</option>)}
          </Select>
        </Field>
        <Field label="Status">
          <Select value={form.status} onChange={(e) => set('status', e.target.value)}>{['ACTIVE', 'INACTIVE', 'SUSPENDED'].map((s) => <option key={s}>{s}</option>)}</Select>
        </Field>
        <Field label="Job title"><Input value={form.jobTitle} onChange={(e) => set('jobTitle', e.target.value)} /></Field>
        <Field label="Team">
          <Select value={form.teamId} onChange={(e) => set('teamId', e.target.value)}><option value="">None</option>{teams.map((t: any) => <option key={t.id} value={t.id}>{t.name}</option>)}</Select>
        </Field>
        <Field label="Department">
          <Select value={form.departmentId} onChange={(e) => set('departmentId', e.target.value)}><option value="">None</option>{departments.map((d: any) => <option key={d.id} value={d.id}>{d.name}</option>)}</Select>
        </Field>
      </div>
    </Modal>
  );
}

function AiGovernance() {
  const { data: providers } = useQuery({ queryKey: ['ai-providers'], queryFn: async () => (await api.get('/ai/providers')).data as any[] });
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {(providers ?? []).map((p) => (
          <div key={p.id} className="card flex items-center gap-3 p-4">
            <span className={`flex h-11 w-11 items-center justify-center rounded-xl ${p.available ? 'bg-success/15 text-success' : 'bg-muted text-muted-foreground'}`}><Cpu className="h-5 w-5" /></span>
            <div className="min-w-0">
              <p className="truncate text-[14px] font-extrabold">{p.label}</p>
              <p className="truncate text-[11.5px] text-muted-foreground">{p.model} · {p.available ? 'Available' : 'Unavailable'}</p>
            </div>
            <span className={`ml-auto h-2.5 w-2.5 rounded-full ${p.available ? 'bg-success' : 'bg-border'}`} />
          </div>
        ))}
      </div>
      <ResourcePage resourceKey="ai-prompts" embedded />
      <ResourcePage resourceKey="ai-interactions" embedded />
    </div>
  );
}
