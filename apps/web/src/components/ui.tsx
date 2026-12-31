import {
  ButtonHTMLAttributes,
  cloneElement,
  type InputHTMLAttributes,
  isValidElement,
  type ReactElement,
  type ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
  useEffect,
  useId,
  useRef,
  useState,
} from 'react';
import { Dialog, Menu, Transition } from '@headlessui/react';
import { Check, ChevronDown, Loader2, Search, X } from 'lucide-react';
import { cn, initials, initialsAvatarColor, priorityTone, statusTone, toneClass } from '@/lib/utils';

// ---------------------------------------------------------------------------
// Button
// ---------------------------------------------------------------------------
type Variant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger' | 'success';
type Size = 'xs' | 'sm' | 'md' | 'lg' | 'icon';

const VARIANT: Record<Variant, string> = {
  primary: 'bg-primary text-primary-foreground shadow-soft hover:brightness-110 hover:shadow-lift',
  secondary: 'border border-border bg-secondary text-secondary-foreground hover:bg-secondary/70',
  outline: 'border border-input bg-card text-foreground hover:border-primary/50 hover:bg-accent hover:text-accent-foreground',
  ghost: 'text-foreground/75 hover:bg-muted hover:text-foreground',
  danger: 'bg-destructive text-destructive-foreground shadow-soft hover:brightness-110',
  success: 'bg-success text-success-foreground shadow-soft hover:brightness-110',
};
const SIZE: Record<Size, string> = {
  xs: 'h-7 rounded-md px-2 text-xs gap-1',
  sm: 'h-8 rounded-lg px-3 text-[13px] gap-1.5',
  md: 'h-10 rounded-xl px-4 text-sm gap-2',
  lg: 'h-11 rounded-xl px-5 text-[15px] gap-2',
  icon: 'h-9 w-9 rounded-xl',
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
}

export function Button({ variant = 'primary', size = 'md', loading, className, children, disabled, ...props }: ButtonProps) {
  return (
    <button
      className={cn(
        'inline-flex select-none items-center justify-center whitespace-nowrap font-semibold transition-all duration-150',
        'focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/25 active:scale-[.98]',
        'disabled:pointer-events-none disabled:opacity-55',
        VARIANT[variant],
        SIZE[size],
        className,
      )}
      disabled={disabled || loading}
      {...props}
    >
      {loading && <Loader2 className="h-4 w-4 animate-spin" />}
      {children}
    </button>
  );
}

// ---------------------------------------------------------------------------
// Badges
// ---------------------------------------------------------------------------
export function Badge({ children, className, tone }: { children: ReactNode; className?: string; tone?: string }) {
  return <span className={cn('chip', toneClass(tone), className)}>{children}</span>;
}

export function StatusBadge({ status, className }: { status?: string | null; className?: string }) {
  return (
    <span className={cn('chip', toneClass(statusTone(status)), className)}>
      <span className="h-1.5 w-1.5 rounded-full bg-current opacity-80" />
      {(status ?? '—').replace(/_/g, ' ')}
    </span>
  );
}

export function PriorityBadge({ priority, className }: { priority?: string | null; className?: string }) {
  return <span className={cn('chip', toneClass(priorityTone(priority)), className)}>{priority ?? '—'}</span>;
}

// ---------------------------------------------------------------------------
// Card
// ---------------------------------------------------------------------------
export function Card({ className, children, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn('rounded-2xl border border-border bg-card text-card-foreground shadow-card', className)} {...props}>
      {children}
    </div>
  );
}
export function CardHeader({ title, subtitle, action, icon }: { title: ReactNode; subtitle?: ReactNode; action?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3 border-b border-border/70 px-5 py-4">
      <div className="flex items-start gap-3">
        {icon && <div className="mt-0.5 flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary">{icon}</div>}
        <div>
          <h3 className="text-[15px] font-bold leading-tight">{title}</h3>
          {subtitle && <p className="mt-0.5 text-[13px] text-muted-foreground">{subtitle}</p>}
        </div>
      </div>
      {action}
    </div>
  );
}
export function CardContent({ className, children, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  const ref = useRef<HTMLDivElement>(null);
  const hidden = props['aria-hidden'] === true || props['aria-hidden'] === 'true';
  useEffect(() => {
    // Charts are marked aria-hidden (their data is available in KPIs/tables);
    // make the subtree inert so Recharts' focusable SVG sectors don't violate aria-hidden-focus.
    if (ref.current && hidden) (ref.current as HTMLElement).inert = true;
  }, [hidden]);
  return <div ref={ref} className={cn('p-5', className)} {...props}>{children}</div>;
}

// ---------------------------------------------------------------------------
// Forms
// ---------------------------------------------------------------------------
export function Label({ children, required, className, htmlFor }: { children: ReactNode; required?: boolean; className?: string; htmlFor?: string }) {
  return (
    <label htmlFor={htmlFor} className={cn('mb-1.5 block text-[13px] font-semibold text-foreground/90', className)}>
      {children} {required && <span className="text-destructive">*</span>}
    </label>
  );
}

export function Field({ label, required, error, hint, children, className }: { label?: string; required?: boolean; error?: string; hint?: string; children: ReactNode; className?: string }) {
  const autoId = useId();
  let control = children;
  if (isValidElement(children)) {
    const child = children as ReactElement<any>;
    control = cloneElement(child, { id: child.props.id ?? autoId });
  }
  return (
    <div className={className}>
      {label && <Label htmlFor={autoId} required={required}>{label}</Label>}
      {control}
      {error ? <p className="mt-1 text-xs font-medium text-destructive">{error}</p> : hint ? <p className="mt-1 text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn('input-base', className)} {...props} />;
}

export function Textarea({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cn('input-base h-auto min-h-[92px] py-2.5 leading-relaxed', className)} {...props} />;
}

export function Select({ className, children, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <div className="relative">
      <select className={cn('input-base appearance-none pr-9', className)} {...props}>
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
    </div>
  );
}

export function SearchInput({ value, onChange, placeholder = 'Search…', className, onSubmit }: { value: string; onChange: (v: string) => void; placeholder?: string; className?: string; onSubmit?: () => void }) {
  return (
    <div className={cn('relative', className)}>
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && onSubmit?.()}
        placeholder={placeholder}
        className="input-base pl-9"
      />
      {value && (
        <button onClick={() => onChange('')} className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground">
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Avatar
// ---------------------------------------------------------------------------
export function Avatar({ user, size = 34, className }: { user?: { firstName?: string | null; lastName?: string | null; email?: string } | null; size?: number; className?: string }) {
  const seed = user?.email ?? user?.firstName ?? 'U';
  return (
    <div
      className={cn('flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br font-bold text-white shadow-soft', initialsAvatarColor(seed), className)}
      style={{ width: size, height: size, fontSize: size * 0.38 }}
      title={user?.email ?? undefined}
    >
      {initials(user?.firstName, user?.lastName, user?.email)}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Spinner / states
// ---------------------------------------------------------------------------
export function Spinner({ className }: { className?: string }) {
  return <Loader2 className={cn('h-5 w-5 animate-spin text-primary', className)} />;
}
export function PageLoader({ label = 'Loading…' }: { label?: string }) {
  return (
    <div className="flex h-[60vh] flex-col items-center justify-center gap-3 text-muted-foreground">
      <Spinner className="h-8 w-8" />
      <p className="text-sm font-medium">{label}</p>
    </div>
  );
}
export function EmptyState({ icon, title, description, action }: { icon?: ReactNode; title: string; description?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 px-6 py-16 text-center">
      {icon && <div className="mb-1 flex h-14 w-14 items-center justify-center rounded-2xl bg-muted text-muted-foreground">{icon}</div>}
      <h3 className="text-base font-bold">{title}</h3>
      {description && <p className="max-w-sm text-sm text-muted-foreground">{description}</p>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Modal
// ---------------------------------------------------------------------------
export function Modal({ open, onClose, title, subtitle, children, footer, size = 'md' }: { open: boolean; onClose: () => void; title: ReactNode; subtitle?: ReactNode; children: ReactNode; footer?: ReactNode; size?: 'sm' | 'md' | 'lg' | 'xl' }) {
  const widths = { sm: 'max-w-md', md: 'max-w-xl', lg: 'max-w-3xl', xl: 'max-w-5xl' };
  return (
    <Transition show={open} appear>
      <Dialog as="div" className="relative z-[80]" onClose={onClose}>
        <Transition.Child
          enter="ease-out duration-200" enterFrom="opacity-0" enterTo="opacity-100"
          leave="ease-in duration-150" leaveFrom="opacity-100" leaveTo="opacity-0"
        >
          <div className="fixed inset-0 bg-slate-950/45 backdrop-blur-sm" />
        </Transition.Child>
        <div className="fixed inset-0 overflow-y-auto">
          <div className="flex min-h-full items-center justify-center p-4">
            <Transition.Child
              enter="ease-out duration-200" enterFrom="opacity-0 scale-95 translate-y-2" enterTo="opacity-100 scale-100 translate-y-0"
              leave="ease-in duration-150" leaveFrom="opacity-100 scale-100" leaveTo="opacity-0 scale-95"
            >
              <Dialog.Panel className={cn('w-full overflow-hidden rounded-2xl border border-border bg-card shadow-2xl', widths[size])}>
                <div className="flex items-start justify-between gap-4 border-b border-border/70 px-6 py-4">
                  <div>
                    <Dialog.Title className="text-lg font-extrabold leading-tight">{title}</Dialog.Title>
                    {subtitle && <p className="mt-0.5 text-[13px] text-muted-foreground">{subtitle}</p>}
                  </div>
                  <button aria-label="Close dialog" onClick={onClose} className="rounded-lg p-1.5 text-muted-foreground transition hover:bg-muted hover:text-foreground">
                    <X className="h-5 w-5" />
                  </button>
                </div>
                <div className="max-h-[72vh] overflow-y-auto px-6 py-5 scroll-thin">{children}</div>
                {footer && <div className="flex items-center justify-end gap-2 border-t border-border/70 bg-muted/30 px-6 py-3.5">{footer}</div>}
              </Dialog.Panel>
            </Transition.Child>
          </div>
        </div>
      </Dialog>
    </Transition>
  );
}

export function ConfirmDialog({ open, onClose, onConfirm, title, message, confirmLabel = 'Delete', loading }: { open: boolean; onClose: () => void; onConfirm: () => void; title: string; message: string; confirmLabel?: string; loading?: boolean }) {
  return (
    <Modal open={open} onClose={onClose} title={title} size="sm"
      footer={<>
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button variant="danger" loading={loading} onClick={onConfirm}>{confirmLabel}</Button>
      </>}>
      <p className="text-sm leading-relaxed text-muted-foreground">{message}</p>
    </Modal>
  );
}

// ---------------------------------------------------------------------------
// Tabs (controlled)
// ---------------------------------------------------------------------------
export function Tabs({ tabs, active, onChange, className }: { tabs: { key: string; label: ReactNode; count?: number }[]; active: string; onChange: (k: string) => void; className?: string }) {
  return (
    <div className={cn('flex items-center gap-1 overflow-x-auto rounded-xl bg-muted p-1 scroll-thin', className)}>
      {tabs.map((t) => (
        <button
          key={t.key}
          onClick={() => onChange(t.key)}
          className={cn(
            'flex shrink-0 items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-[13px] font-semibold transition-all',
            active === t.key ? 'bg-card text-primary shadow-soft' : 'text-muted-foreground hover:text-foreground',
          )}
        >
          {t.label}
          {typeof t.count === 'number' && (
            <span className={cn('rounded-full px-1.5 text-[10px] font-bold', active === t.key ? 'bg-primary/10 text-primary' : 'bg-border text-muted-foreground')}>{t.count}</span>
          )}
        </button>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Switch
// ---------------------------------------------------------------------------
export function Switch({ checked, onChange, label, ariaLabel }: { checked: boolean; onChange: (v: boolean) => void; label?: string; ariaLabel?: string }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={ariaLabel ?? label} onClick={() => onChange(!checked)} className="flex items-center gap-2.5">
      <span className={cn('relative h-6 w-11 rounded-full transition-colors', checked ? 'bg-primary' : 'bg-input')}>
        <span className={cn('absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all', checked ? 'left-[22px]' : 'left-0.5')} />
      </span>
      {label && <span className="text-sm font-medium">{label}</span>}
    </button>
  );
}

// ---------------------------------------------------------------------------
// Menu (dropdown)
// ---------------------------------------------------------------------------
export function MenuDropdown({ trigger, items, align = 'right' }: { trigger: ReactNode; items: { label: string; icon?: ReactNode; onClick?: () => void; danger?: boolean; divider?: boolean }[]; align?: 'left' | 'right' }) {
  return (
    <Menu as="div" className="relative inline-block text-left">
      <Menu.Button as="div" className="cursor-pointer">{trigger}</Menu.Button>
      <Transition enter="transition duration-150 ease-out" enterFrom="opacity-0 scale-95" enterTo="opacity-100 scale-100" leave="transition duration-100" leaveFrom="opacity-100" leaveTo="opacity-0">
        <Menu.Items className={cn('absolute z-50 mt-2 w-52 origin-top overflow-hidden rounded-xl border border-border bg-popover p-1 shadow-lift focus:outline-none', align === 'right' ? 'right-0' : 'left-0')}>
          {items.map((item, i) =>
            item.divider ? (
              <div key={i} className="my-1 h-px bg-border" />
            ) : (
              <Menu.Item key={i}>
                {({ active }) => (
                  <button
                    onClick={item.onClick}
                    className={cn(
                      'flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] font-medium transition',
                      active ? 'bg-accent text-accent-foreground' : 'text-popover-foreground',
                      item.danger && 'text-destructive',
                    )}
                  >
                    {item.icon}
                    {item.label}
                  </button>
                )}
              </Menu.Item>
            ),
          )}
        </Menu.Items>
      </Transition>
    </Menu>
  );
}

// ---------------------------------------------------------------------------
// Pagination
// ---------------------------------------------------------------------------
export function Pagination({ page, totalPages, total, pageSize, onPage }: { page: number; totalPages: number; total: number; pageSize: number; onPage: (p: number) => void }) {
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);
  return (
    <div className="flex flex-col items-center justify-between gap-3 px-4 py-3 sm:flex-row">
      <p className="text-[13px] text-muted-foreground">
        Showing <span className="font-semibold text-foreground">{from}–{to}</span> of <span className="font-semibold text-foreground">{total}</span>
      </p>
      <div className="flex items-center gap-1.5">
        <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => onPage(page - 1)}>Prev</Button>
        <span className="px-2 text-[13px] font-semibold">{page} / {Math.max(1, totalPages)}</span>
        <Button size="sm" variant="outline" disabled={page >= totalPages} onClick={() => onPage(page + 1)}>Next</Button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Progress bar
// ---------------------------------------------------------------------------
export function Progress({ value, className, tone = 'bg-primary' }: { value: number; className?: string; tone?: string }) {
  return (
    <div className={cn('h-2 w-full overflow-hidden rounded-full bg-muted', className)}>
      <div className={cn('h-full rounded-full transition-all duration-500', tone)} style={{ width: `${Math.min(100, Math.max(0, value))}%` }} />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Count-up number
// ---------------------------------------------------------------------------
export function CountUp({ value, duration = 900, className }: { value: number; duration?: number; className?: string }) {
  const [display, setDisplay] = useState(0);
  const ref = useRef<number>();
  useEffect(() => {
    const start = performance.now();
    const from = 0;
    const tick = (t: number) => {
      const p = Math.min(1, (t - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setDisplay(Math.round(from + (value - from) * eased));
      if (p < 1) ref.current = requestAnimationFrame(tick);
    };
    ref.current = requestAnimationFrame(tick);
    return () => { if (ref.current) cancelAnimationFrame(ref.current); };
  }, [value, duration]);
  return <span className={className}>{display.toLocaleString()}</span>;
}

export function CheckBadge({ ok }: { ok: boolean }) {
  return <span className={cn('inline-flex h-5 w-5 items-center justify-center rounded-full', ok ? 'bg-success/15 text-success' : 'bg-destructive/15 text-destructive')}><Check className="h-3 w-3" /></span>;
}
