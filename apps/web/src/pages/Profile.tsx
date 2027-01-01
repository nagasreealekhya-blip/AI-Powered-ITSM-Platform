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

        <MfaCard />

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

function MfaCard() {
  const { user } = useAuth();
  const [setup, setSetup] = useState<{ secret: string; otpauthUrl: string } | null>(null);
  const [recovery, setRecovery] = useState<string[] | null>(null);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const enabled = Boolean(user?.mfaEnabled);

  const syncUser = (mfaEnabled: boolean) =>
    useAuth.setState((s) => ({ user: s.user ? { ...s.user, mfaEnabled } : s.user }));

  const startSetup = async () => {
    setBusy(true);
    try {
      const { data } = await api.post('/auth/mfa/setup');
      setSetup({ secret: data.secret, otpauthUrl: data.otpauthUrl });
      toast.success('Secret generated - add it to your authenticator app');
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const enable = async () => {
    setBusy(true);
    try {
      const { data } = await api.post('/auth/mfa/enable', { code });
      syncUser(true);
      setSetup(null);
      setCode('');
      setRecovery(Array.isArray(data.recoveryCodes) ? data.recoveryCodes : null);
      toast.success('Two-factor authentication enabled');
    } catch (e) {
      toast.error(errorMessage(e, 'Invalid code'));
    } finally {
      setBusy(false);
    }
  };

  const disable = async () => {
    setBusy(true);
    try {
      await api.post('/auth/mfa/disable', { code });
      syncUser(false);
      setCode('');
      toast.success('Two-factor authentication disabled');
    } catch (e) {
      toast.error(errorMessage(e, 'Invalid code'));
    } finally {
      setBusy(false);
    }
  };

  const codeInput = (maxLength: number) => (
    <Input
      value={code}
      onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, maxLength))}
      placeholder={enabled ? 'TOTP or recovery code' : '123456'}
      inputMode="text"
      autoCapitalize="characters"
      maxLength={maxLength}
      className="w-[200px] text-center font-bold tracking-[0.3em]"
    />
  );

  return (
    <Card>
      <CardHeader title="Two-factor authentication" subtitle="TOTP authenticator app (RFC 6238)" icon={<ShieldCheck className="h-5 w-5" />} />
      <CardContent className="space-y-4">
        <div className="flex items-center gap-2.5">
          <span className={`h-2.5 w-2.5 rounded-full ${enabled ? 'bg-success' : 'bg-border'}`} />
          <p className="text-[13.5px] font-bold">{enabled ? 'Enabled - sign-in requires a 6-digit code or a recovery code.' : 'Not enabled.'}</p>
        </div>

        {!enabled && !setup && (
          <Button variant="outline" loading={busy} onClick={startSetup}>
            <KeyRound className="h-4 w-4" /> Set up authenticator
          </Button>
        )}

        {!enabled && setup && (
          <div className="space-y-3 rounded-xl border border-border/70 bg-muted/30 p-4">
            <div>
              <p className="text-[11px] font-extrabold uppercase tracking-wide text-muted-foreground">1 - Add this secret</p>
              <code className="mt-1 block select-all break-all rounded-lg bg-card px-3 py-2 font-mono text-[13px] font-bold tracking-widest">{setup.secret}</code>
              <a href={setup.otpauthUrl} className="mt-1.5 inline-block text-[12.5px] font-bold text-primary hover:underline">
                Or open the otpauth link in your authenticator app
              </a>
            </div>
            <div>
              <p className="mb-1 text-[11px] font-extrabold uppercase tracking-wide text-muted-foreground">2 - Enter the 6-digit code</p>
              <Input value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} placeholder="123456" inputMode="numeric" maxLength={6} className="max-w-[200px] text-center font-bold tracking-[0.4em]" />
            </div>
            <div className="flex gap-2">
              <Button size="sm" loading={busy} disabled={code.length !== 6} onClick={enable}>Verify &amp; enable</Button>
              <Button size="sm" variant="ghost" onClick={() => { setSetup(null); setCode(''); }}>Cancel</Button>
            </div>
          </div>
        )}

        {recovery && (
          <div className="animate-fade-in space-y-2 rounded-xl border border-amber-500/40 bg-amber-500/[.06] p-4">
            <p className="text-[12px] font-extrabold uppercase tracking-wide text-amber-700 dark:text-amber-300">Save your recovery codes now</p>
            <p className="text-[12.5px] text-muted-foreground">Each code works once if you lose your authenticator. They are shown only this time.</p>
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-5">
              {recovery.map((rc) => (
                <code key={rc} className="rounded-lg bg-card px-2 py-1 text-center font-mono text-[12.5px] font-bold">{rc}</code>
              ))}
            </div>
            <Button
              size="sm"
              variant="outline"
              onClick={() => { void navigator.clipboard?.writeText(recovery.join('\n')); toast.success('Recovery codes copied'); }}
            >
              Copy codes
            </Button>
          </div>
        )}

        {enabled && (
          <div className="flex flex-wrap items-end gap-2">
            <Field label="Confirm with a TOTP or recovery code to disable">
              {codeInput(9)}
            </Field>
            <Button variant="danger" size="sm" loading={busy} disabled={code.length < 6} onClick={disable}>Disable MFA</Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
