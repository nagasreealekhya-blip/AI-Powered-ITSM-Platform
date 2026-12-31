import { create } from 'zustand';
import { CheckCircle2, AlertTriangle, Info, X } from 'lucide-react';
import { cn } from '@/lib/utils';

type ToastKind = 'success' | 'error' | 'info';
interface ToastItem { id: number; kind: ToastKind; message: string }

interface ToastState {
  toasts: ToastItem[];
  push: (kind: ToastKind, message: string) => void;
  dismiss: (id: number) => void;
}

let id = 0;
export const useToast = create<ToastState>((set) => ({
  toasts: [],
  push: (kind, message) => {
    const tid = ++id;
    set((s) => ({ toasts: [...s.toasts, { id: tid, kind, message }] }));
    setTimeout(() => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== tid) })), 4200);
  },
  dismiss: (tid) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== tid) })),
}));

export const toast = {
  success: (m: string) => useToast.getState().push('success', m),
  error: (m: string) => useToast.getState().push('error', m),
  info: (m: string) => useToast.getState().push('info', m),
};

const ICONS = {
  success: <CheckCircle2 className="h-5 w-5 text-success" />,
  error: <AlertTriangle className="h-5 w-5 text-destructive" />,
  info: <Info className="h-5 w-5 text-primary" />,
};

export function Toaster() {
  const { toasts, dismiss } = useToast();
  return (
    <div className="pointer-events-none fixed bottom-5 right-5 z-[120] flex w-[min(92vw,380px)] flex-col gap-2">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={cn(
            'pointer-events-auto flex animate-fade-up items-start gap-3 rounded-xl border bg-card px-4 py-3 shadow-lift',
            t.kind === 'error' ? 'border-destructive/30' : 'border-border',
          )}
        >
          <div className="mt-0.5 shrink-0">{ICONS[t.kind]}</div>
          <p className="flex-1 text-[13.5px] font-medium leading-snug">{t.message}</p>
          <button onClick={() => dismiss(t.id)} className="rounded p-0.5 text-muted-foreground hover:bg-muted">
            <X className="h-4 w-4" />
          </button>
        </div>
      ))}
    </div>
  );
}
