import { Suspense, useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { io } from 'socket.io-client';
import {
  Bell, ChevronRight, LogOut, Menu, Plus, Search, Settings, Sparkles, UserRound, X, CheckCheck,
} from 'lucide-react';
import { NAV_GROUPS } from '@/resources/config';
import { filterNavGroups } from '@/lib/permissions';
import { useAuth } from '@/store/auth';
import { api, tokenStore } from '@/lib/api';
import { cn, formatDateTime, fullName, initialsAvatarColor } from '@/lib/utils';
import { Avatar, Button, PageLoader } from './ui';
import { ThemeToggle, useTheme } from './Theme';
import AiCopilot from './AiCopilot';
import { Toaster, toast } from './Toast';

export default function Layout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [query, setQuery] = useState('');
  const { dark, toggle } = useTheme();
  const { user, logout } = useAuth();
  const has = useAuth((s) => s.has);
  const navigate = useNavigate();
  const location = useLocation();
  const qc = useQueryClient();
  const notifRef = useRef<HTMLDivElement>(null);
  const navGroups = filterNavGroups(NAV_GROUPS, has);

  useEffect(() => setMobileOpen(false), [location.pathname]);

  // Realtime notifications
  useEffect(() => {
    const token = tokenStore.getAccess();
    if (!token) return;
    const socket = io('/', { path: '/socket.io', auth: { token }, transports: ['websocket', 'polling'] });
    socket.on('notification:new', (n: any) => {
      qc.invalidateQueries({ queryKey: ['notifications'] });
      toast.info(n.title ?? 'New notification');
    });
    return () => { socket.disconnect(); };
  }, [qc]);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) setNotifOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  const { data: unread } = useQuery({
    queryKey: ['notifications', 'unread'],
    queryFn: async () => (await api.get('/notifications/unread-count')).data.count as number,
    refetchInterval: 30000,
  });
  const { data: notifs } = useQuery({
    queryKey: ['notifications', 'recent'],
    queryFn: async () => (await api.get('/notifications', { params: { pageSize: 8 } })).data.data,
    enabled: notifOpen,
  });

  const submitSearch = (e: React.FormEvent) => {
    e.preventDefault();
    navigate(`/incidents?q=${encodeURIComponent(query)}`);
  };

  const initials = `${user?.firstName?.[0] ?? ''}${user?.lastName?.[0] ?? ''}` || user?.email?.[0]?.toUpperCase();

  const sidebar = (
    <div className="flex h-full flex-col bg-sidebar text-sidebar-foreground">
      <div className="flex items-center gap-2.5 px-5 pb-5 pt-5">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 via-violet-500 to-fuchsia-500 shadow-glow">
          <Sparkles className="h-5.5 w-5.5 text-white" />
        </div>
        <div>
          <p className="text-[17px] font-extrabold leading-none text-white">ResolveIQ</p>
          <p className="mt-1 text-[10.5px] font-semibold uppercase tracking-[0.14em] text-sidebar-foreground/70">AI ITSM Platform</p>
        </div>
        <button aria-label="Close navigation menu" className="ml-auto rounded-lg p-1.5 text-sidebar-foreground lg:hidden" onClick={() => setMobileOpen(false)}>
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 space-y-5 overflow-y-auto px-3 pb-4 scroll-thin">
        {navGroups.map((group) => (
          <div key={group.label}>
            <p className="px-3 pb-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-sidebar-foreground/50">{group.label}</p>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.to === '/'}
                    className={({ isActive }) => cn('nav-link', isActive && 'nav-link-active')}
                  >
                    <Icon className="h-[18px] w-[18px] shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </NavLink>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="border-t border-sidebar-border p-3">
        <div className="flex items-center gap-2.5 rounded-xl px-2 py-2">
          <div className={cn('flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br text-sm font-bold text-white', initialsAvatarColor(user?.email))}>{initials}</div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-bold text-white">{fullName(user)}</p>
            <p className="truncate text-[11px] font-semibold uppercase tracking-wide text-sidebar-foreground/70">{user?.role?.replace(/_/g, ' ')}</p>
          </div>
          <button onClick={() => navigate('/profile')} className="rounded-lg p-1.5 text-sidebar-foreground transition hover:bg-white/10 hover:text-white" title="Profile">
            <UserRound className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-background">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[268px] border-r border-sidebar-border lg:block">{sidebar}</aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-[100] lg:hidden">
          <div className="absolute inset-0 bg-slate-950/50 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-[280px] animate-slide-in-right" style={{ animationName: 'fade-in' }}>{sidebar}</aside>
        </div>
      )}

      <div className="lg:pl-[268px]">
        {/* Topbar */}
        <header className="sticky top-0 z-30 flex h-16 items-center gap-2.5 border-b border-border bg-background/80 px-4 backdrop-blur-xl md:px-6">
          <button aria-label="Open navigation menu" className="rounded-xl p-2 text-muted-foreground hover:bg-muted lg:hidden" onClick={() => setMobileOpen(true)}>
            <Menu className="h-5 w-5" />
          </button>

          <form onSubmit={submitSearch} className="relative hidden max-w-md flex-1 sm:block">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search incidents, tickets…  (press Enter)"
              className="h-10 w-full rounded-xl border border-input bg-card pl-10 pr-4 text-sm shadow-soft transition focus:border-primary focus:outline-none focus:ring-4 focus:ring-primary/15"
            />
          </form>

          <div className="ml-auto flex items-center gap-1.5">
            <Button size="sm" className="hidden md:inline-flex" onClick={() => navigate('/incidents?new=1')}>
              <Plus className="h-4 w-4" /> New Incident
            </Button>
            <button onClick={() => window.dispatchEvent(new CustomEvent('riq:open-copilot'))} className="flex h-9 items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-500 to-violet-500 px-3 text-[13px] font-bold text-white shadow-soft transition hover:shadow-lift sm:hidden" title="AI Copilot">
              <Sparkles className="h-4 w-4" />
            </button>
            <button onClick={() => window.dispatchEvent(new CustomEvent('riq:open-copilot'))} className="hidden h-9 items-center gap-1.5 rounded-xl border border-primary/25 bg-primary/5 px-3 text-[13px] font-bold text-primary transition hover:bg-primary/10 sm:flex" title="AI Copilot">
              <Sparkles className="h-4 w-4" /> Ask AI
            </button>

            <ThemeToggle dark={dark} onToggle={toggle} />

            {/* Notifications */}
            <div className="relative" ref={notifRef}>
              <button
                aria-label={unread > 0 ? `Notifications, ${unread > 9 ? '9+' : unread} unread` : 'Notifications'}
                onClick={() => setNotifOpen((v) => !v)}
                className="relative flex h-9 w-9 items-center justify-center rounded-xl text-muted-foreground transition hover:bg-muted hover:text-foreground"
              >
                <Bell className="h-[18px] w-[18px]" aria-hidden="true" />
                {unread > 0 && <span aria-hidden="true" className="absolute right-1.5 top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[9.5px] font-extrabold text-white">{unread > 9 ? '9+' : unread}</span>}
              </button>
              {notifOpen && (
                <div className="absolute right-0 mt-2 w-[min(92vw,380px)] animate-scale-in overflow-hidden rounded-2xl border border-border bg-popover shadow-lift">
                  <div className="flex items-center justify-between border-b border-border px-4 py-3">
                    <p className="text-sm font-extrabold">Notifications</p>
                    <button
                      onClick={async () => { await api.post('/notifications/read-all'); qc.invalidateQueries({ queryKey: ['notifications'] }); }}
                      className="flex items-center gap-1 text-[12px] font-bold text-primary hover:underline"
                    >
                      <CheckCheck className="h-3.5 w-3.5" /> Mark all read
                    </button>
                  </div>
                  <div className="max-h-[420px] overflow-y-auto scroll-thin">
                    {(notifs ?? []).length === 0 ? (
                      <p className="px-4 py-10 text-center text-sm text-muted-foreground">You're all caught up 🎉</p>
                    ) : (
                      notifs.map((n: any) => (
                        <button
                          key={n.id}
                          onClick={async () => {
                            if (!n.readAt) await api.post(`/notifications/${n.id}/read`);
                            qc.invalidateQueries({ queryKey: ['notifications'] });
                            setNotifOpen(false);
                            if (n.link) navigate(n.link);
                          }}
                          className={cn('flex w-full gap-3 border-b border-border/60 px-4 py-3 text-left transition hover:bg-accent/50', !n.readAt && 'bg-primary/[.04]')}
                        >
                          <span className={cn('mt-1.5 h-2 w-2 shrink-0 rounded-full', n.readAt ? 'bg-border' : 'bg-primary')} />
                          <span className="min-w-0">
                            <span className="block text-[13px] font-bold leading-snug">{n.title}</span>
                            <span className="mt-0.5 block truncate text-[12.5px] text-muted-foreground">{n.body}</span>
                            <span className="mt-1 block text-[11px] font-medium text-muted-foreground">{formatDateTime(n.createdAt)}</span>
                          </span>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* User menu */}
            <div className="relative">
              <button aria-label="Open profile" onClick={() => navigate('/profile')} className="ml-0.5 hidden items-center gap-2 rounded-xl p-1 pr-2 transition hover:bg-muted sm:flex">
                <Avatar user={user} size={32} />
                <ChevronRight className="h-3.5 w-3.5 rotate-90 text-muted-foreground" />
              </button>
              <button aria-label="Sign out" onClick={async () => { await logout(); navigate('/login'); }} className="flex h-9 w-9 items-center justify-center rounded-xl text-muted-foreground transition hover:bg-destructive/10 hover:text-destructive" title="Sign out">
                <LogOut className="h-[18px] w-[18px]" />
              </button>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1500px] p-4 md:p-6 lg:p-8">
          <Suspense fallback={<PageLoader label="Loading module…" />}>
            <Outlet />
          </Suspense>
        </main>
      </div>

      <AiCopilot />
      <Toaster />
    </div>
  );
}
