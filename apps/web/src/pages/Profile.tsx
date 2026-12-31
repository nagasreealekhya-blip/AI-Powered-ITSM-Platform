import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { KeyRound, ShieldCheck, UserRound, Bell } from 'lucide-react';
import { api, errorMessage } from '@/lib/api';
import { useAuth } from '@/store/auth';
import { Avatar, Button, Card, CardContent, CardHeader, Field, Input, Switch } from '@/components/ui';
import { toast } from '@/components/Toast';
import { fullName } from '@/lib/utils';

export default function Profile() {
  const { user, logout } = useAuth();
  const qc = useQueryClient();
  const [currentPassword, setCurrent] = useState('');
  const [newPassword, setNew] = useState('');

  const { data: prefs } = useQuery({
    queryKey: ['notification-prefs'],
    queryFn: async () => (await api.get('/notifications/preferences')).data,
  });
  const [prefState, setPrefState] = useState<Record<string, boolean> | null>(null);
  const prefsValue = prefState ?? prefs;

  const savePref = useMutation({
    mutationFn: (patch: Record<string, boolean>) => api.patch('/notifications/preferences', patch),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['notification-prefs'] }); toast.success('Preferences saved'); },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const changePw = useMutation({
    mutationFn: () => api.post('/auth/change-password', { currentPassword, newPassword }),
    onSuccess: async () => { toast.success('Password changed — please sign in again'); await logout(); window.location.href = '/login'; },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const prefRows = [
    ['incidentAssigned', 'Assignment alerts'],
    ['statusChanged', 'Status changes'],
    ['slaWarning', 'SLA warnings'],
    ['approvalNeeded', 'Approval requests'],
    ['commentAdded', 'New comments'],
    ['emailEnabled', 'Email notifications'],
    ['inAppEnabled', 'In-app notifications'],
  ];

  return (
    <div className="mx-auto grid max-w-5xl grid-cols-1 gap-5 lg:grid-cols-[320px_1fr]">
      <Card className="h-fit p-6 text-center">
        <Avatar user={user} size={88} className="mx-auto text-2xl" />
        <h1 className="mt-4 text-xl font-extrabold">{fullName(user)}</h1>
        <p className="text-sm text-muted-foreground">{user?.email}</p>
        <div className="mt-3 flex flex-wrap justify-center gap-1.5">
          <span className="chip bg-primary/10 text-primary">{user?.role?.replace(/_/g, ' ')}</span>
          <span className="chip bg-muted text-muted-foreground">{user?.tenantId}</span>
        </div>
        <div className="mt-5 grid grid-cols-2 gap-2 text-left">
          <Info label="Job title" value={user?.jobTitle ?? '—'} />
          <Info label="Department" value={user?.departmentId ?? '—'} />
        </div>
      </Card>

      <div className="space-y-5">
        <Card>
          <CardHeader title="Security" subtitle="Change your password and manage sessions" icon={<ShieldCheck className="h-5 w-5" />} />
          <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Current password"><Input type="password" value={currentPassword} onChange={(e) => setCurrent(e.target.value)} /></Field>
            <Field label="New password (min 8 chars)"><Input type="password" value={newPassword} onChange={(e) => setNew(e.target.value)} /></Field>
            <div className="sm:col-span-2">
              <Button loading={changePw.isPending} disabled={!currentPassword || newPassword.length < 8} onClick={() => changePw.mutate()}>
                <KeyRound className="h-4 w-4" /> Update password
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader title="Notification preferences" subtitle="Choose what reaches you" icon={<Bell className="h-5 w-5" />} />
          <CardContent className="space-y-3">
            {prefRows.map(([key, label]) => (
              <div key={key} className="flex items-center justify-between rounded-xl border border-border/70 px-4 py-3">
                <span className="text-[13.5px] font-semibold">{label}</span>
                <Switch
                  ariaLabel={label}
                  checked={Boolean(prefsValue?.[key])}
                  onChange={(v) => {
                    const next = { ...(prefsValue ?? {}), [key]: v };
                    setPrefState(next);
                    savePref.mutate({ [key]: v });
                  }}
                />
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader title="Profile" subtitle="Account identity" icon={<UserRound className="h-5 w-5" />} />
          <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="First name"><Input defaultValue={user?.firstName ?? ''} disabled /></Field>
            <Field label="Last name"><Input defaultValue={user?.lastName ?? ''} disabled /></Field>
            <Field label="Email"><Input defaultValue={user?.email ?? ''} disabled /></Field>
            <Field label="Role"><Input defaultValue={user?.role ?? ''} disabled /></Field>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-muted/60 px-3 py-2">
      <p className="text-[10.5px] font-bold uppercase tracking-wider text-muted-foreground">{label}</p>
      <p className="truncate text-[13px] font-bold">{value}</p>
    </div>
  );
}
