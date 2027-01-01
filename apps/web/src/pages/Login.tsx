import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Sparkles, ShieldCheck, BrainCircuit, LineChart, Loader2, Eye, EyeOff, ArrowRight, Wand2 } from 'lucide-react';
import { useAuth } from '@/store/auth';
import { api, errorMessage } from '@/lib/api';
import { Button, Input } from '@/components/ui';
import { toast } from '@/components/Toast';

const DEMO = [
  { label: 'Administrator', email: 'admin@resolveiq.local', tone: 'from-indigo-500 to-violet-500' },
  { label: 'Agent', email: 'agent@resolveiq.local', tone: 'from-sky-500 to-cyan-500' },
  { label: 'End user', email: 'user@resolveiq.local', tone: 'from-emerald-500 to-teal-500' },
];
const PASSWORD = 'Resolve@123';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('admin@resolveiq.local');
  const [password, setPassword] = useState(PASSWORD);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [mfaRequired, setMfaRequired] = useState(false);
  const [mfaCode, setMfaCode] = useState('');

  const submit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (mode === 'register') {
        await api.post('/auth/register', { email, password, firstName, lastName });
        toast.success('Account created — signing you in');
      }
      const result = await login(email.trim().toLowerCase(), password, mfaRequired ? mfaCode : undefined);
      if (result?.mfaRequired) {
        setMfaRequired(true);
        setLoading(false);
        return;
      }
      toast.success(`Welcome back, ${result?.user?.firstName ?? result?.user?.email ?? ''}`);
      navigate(params.get('redirect') || '/');
    } catch (err) {
      setError(errorMessage(err, 'Unable to sign in'));
    } finally {
      setLoading(false);
    }
  };

  const quick = async (demoEmail: string) => {
    setEmail(demoEmail);
    setPassword(PASSWORD);
    setError('');
    setLoading(true);
    try {
      const user = await login(demoEmail, PASSWORD);
      navigate(params.get('redirect') || '/');
      toast.success(`Signed in as ${user.role.replace(/_/g, ' ')}`);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
      {/* Brand panel */}
      <div className="relative hidden overflow-hidden bg-[#141332] p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="pointer-events-none absolute inset-0 opacity-70">
          <div className="absolute -left-24 -top-24 h-96 w-96 rounded-full bg-indigo-600/40 blur-3xl" />
          <div className="absolute bottom-0 right-0 h-[28rem] w-[28rem] rounded-full bg-fuchsia-600/25 blur-3xl" />
          <div className="absolute inset-0 grid-bg opacity-[.12]" />
        </div>
        <div className="relative flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-400 via-violet-400 to-fuchsia-400 shadow-glow">
            <Sparkles className="h-6 w-6 text-white" />
          </div>
          <div>
            <p className="text-2xl font-extrabold tracking-tight">ResolveIQ</p>
            <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-indigo-200/80">AI ITSM Platform</p>
          </div>
        </div>

        <div className="relative space-y-8">
          <h1 className="text-[44px] font-extrabold leading-[1.08] tracking-tight">
            Resolve incidents <span className="gradient-text">10× faster</span> with an AI service desk.
          </h1>
          <p className="max-w-lg text-[15.5px] leading-relaxed text-indigo-100/80">
            Incident, problem, change, knowledge, CMDB, SLA and service catalog — unified with RAG assistants,
            duplicate detection, root-cause analysis and real-time operations.
          </p>
          <div className="grid max-w-lg grid-cols-3 gap-3">
            {[
              { icon: BrainCircuit, t: '8 AI features', d: 'RAG + local LLM' },
              { icon: ShieldCheck, t: 'RBAC + tenants', d: 'Audit-ready' },
              { icon: LineChart, t: 'Live SLA', d: 'Dashboards' },
            ].map((f) => (
              <div key={f.t} className="rounded-2xl border border-white/10 bg-white/[.06] p-4 backdrop-blur">
                <f.icon className="mb-2 h-5 w-5 text-indigo-300" />
                <p className="text-[13px] font-bold">{f.t}</p>
                <p className="text-[11.5px] text-indigo-100/70">{f.d}</p>
              </div>
            ))}
          </div>
        </div>

        <p className="relative text-[12px] text-indigo-200/60">© 2026 ResolveIQ · ITIL-aligned · Built for industry-grade service operations</p>
      </div>

      {/* Form panel */}
      <div className="flex items-center justify-center bg-background px-5 py-10">
        <div className="w-full max-w-[430px] animate-fade-up">
          <div className="mb-7 flex items-center gap-2.5 lg:hidden">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 to-fuchsia-500">
              <Sparkles className="h-5 w-5 text-white" />
            </div>
            <p className="text-2xl font-extrabold">ResolveIQ</p>
          </div>

          <h2 className="text-[28px] font-extrabold tracking-tight">{mode === 'login' ? 'Welcome back' : 'Create your account'}</h2>
          <p className="mt-1.5 text-sm text-muted-foreground">
            {mode === 'login' ? 'Sign in to the service operations workspace.' : 'Self-service accounts get the end-user role.'}
          </p>

          <form onSubmit={submit} className="mt-7 space-y-4">
            {mode === 'register' && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label" htmlFor="firstName">First name</label>
                  <Input id="firstName" value={firstName} onChange={(e) => setFirstName(e.target.value)} placeholder="Sam" />
                </div>
                <div>
                  <label className="label" htmlFor="lastName">Last name</label>
                  <Input id="lastName" value={lastName} onChange={(e) => setLastName(e.target.value)} placeholder="Reed" />
                </div>
              </div>
            )}
            <div>
              <label className="label" htmlFor="email">Work email</label>
              <Input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@acme.local" autoComplete="email" />
            </div>
            <div>
              <label className="label" htmlFor="password">Password</label>
              <div className="relative">
                <Input
                  id="password"
                  type={showPw ? 'text' : 'password'}
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  className="pr-11"
                />
                <button type="button" onClick={() => setShowPw((s) => !s)} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
                  {showPw ? <EyeOff className="h-4.5 w-4.5" /> : <Eye className="h-4.5 w-4.5" />}
                </button>
              </div>
            </div>

            {mode === 'login' && mfaRequired && (
              <div className="animate-fade-in">
                <label className="label" htmlFor="mfaCode">Authenticator code</label>
                <Input
                  id="mfaCode"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  value={mfaCode}
                  onChange={(e) => setMfaCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="123456"
                  autoFocus
                  className="text-center text-lg font-bold tracking-[0.5em]"
                />
                <button
                  type="button"
                  onClick={() => { setMfaRequired(false); setMfaCode(''); }}
                  className="mt-1.5 text-[12px] font-semibold text-muted-foreground hover:text-primary"
                >
                  Use a different account
                </button>
              </div>
            )}

            {error && <div className="animate-fade-in rounded-xl border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-[13px] font-medium text-destructive">{error}</div>}

            <Button type="submit" size="lg" className="w-full" loading={loading} disabled={mfaRequired && mfaCode.length !== 6}>
              {mfaRequired ? 'Verify code' : mode === 'login' ? 'Sign in' : 'Create account'} <ArrowRight className="h-4 w-4" />
            </Button>
          </form>

          <button onClick={() => setMode((m) => (m === 'login' ? 'register' : 'login'))} className="mt-4 w-full text-center text-[13px] font-semibold text-muted-foreground hover:text-primary">
            {mode === 'login' ? "Don't have an account? Create one" : 'Already have an account? Sign in'}
          </button>

          <div className="my-6 flex items-center gap-3 text-[11px] font-bold uppercase tracking-wider text-muted-foreground/70">
            <span className="h-px flex-1 bg-border" /> One-click demo access <span className="h-px flex-1 bg-border" />
          </div>
          <div className="grid grid-cols-3 gap-2.5">
            {DEMO.map((d) => (
              <button
                key={d.email}
                onClick={() => quick(d.email)}
                disabled={loading}
                className="group rounded-xl border border-border bg-card p-3 text-center shadow-soft transition hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-card disabled:opacity-60"
              >
                <span className={`mx-auto mb-1.5 flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br ${d.tone} text-white`}>
                  {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wand2 className="h-4 w-4" />}
                </span>
                <span className="block text-[12px] font-bold">{d.label}</span>
                <span className="block truncate text-[10px] text-muted-foreground">{d.email.split('@')[0]}</span>
              </button>
            ))}
          </div>
          <p className="mt-5 text-center text-[11.5px] text-muted-foreground">Demo password for every account: <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-[11px]">Resolve@123</code></p>
        </div>
      </div>
    </div>
  );
}
