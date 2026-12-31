import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function initials(first?: string | null, last?: string | null, email?: string) {
  const a = (first?.[0] ?? '').toUpperCase();
  const b = (last?.[0] ?? '').toUpperCase();
  if (a || b) return `${a}${b}`.trim();
  return (email?.[0] ?? 'U').toUpperCase();
}

export function fullName(u?: { firstName?: string | null; lastName?: string | null; email?: string } | null) {
  if (!u) return 'Unassigned';
  const n = `${u.firstName ?? ''} ${u.lastName ?? ''}`.trim();
  return n || u.email || 'Unknown';
}

export function formatDate(d?: string | Date | null) {
  if (!d) return '—';
  const date = typeof d === 'string' ? new Date(d) : d;
  if (isNaN(date.getTime())) return '—';
  return date.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}

export function formatDateTime(d?: string | Date | null) {
  if (!d) return '—';
  const date = typeof d === 'string' ? new Date(d) : d;
  if (isNaN(date.getTime())) return '—';
  return date.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

export function timeAgo(d?: string | Date | null) {
  if (!d) return '—';
  const date = typeof d === 'string' ? new Date(d) : d;
  const seconds = Math.round((date.getTime() - Date.now()) / 1000);
  const rtf = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' });
  const ranges: [number, Intl.RelativeTimeFormatUnit][] = [
    [60, 'second'], [3600, 'minute'], [86400, 'hour'], [2592000, 'day'], [31536000, 'month'], [Infinity, 'year'],
  ];
  const abs = Math.abs(seconds);
  for (const [limit, unit] of ranges) {
    if (abs < limit) {
      const divisor = unit === 'second' ? 1 : unit === 'minute' ? 60 : unit === 'hour' ? 3600 : unit === 'day' ? 86400 : unit === 'month' ? 2592000 : 31536000;
      return rtf.format(-Math.round(seconds / divisor), unit);
    }
  }
  return formatDate(date);
}

export function daysUntil(d?: string | Date | null) {
  if (!d) return null;
  const date = new Date(d);
  return Math.ceil((date.getTime() - Date.now()) / 86400000);
}

type Tone = 'gray' | 'blue' | 'green' | 'amber' | 'red' | 'violet' | 'emerald' | 'rose' | 'indigo';

const TONE_CLASSES: Record<Tone, string> = {
  gray: 'bg-slate-100 text-slate-600 dark:bg-slate-500/15 dark:text-slate-300',
  blue: 'bg-blue-100 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300',
  green: 'bg-green-100 text-green-700 dark:bg-green-500/15 dark:text-green-300',
  emerald: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300',
  amber: 'bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300',
  red: 'bg-red-100 text-red-700 dark:bg-red-500/15 dark:text-red-300',
  rose: 'bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300',
  violet: 'bg-violet-100 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300',
  indigo: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300',
};

export function toneClass(tone: Tone | string | undefined | null) {
  return TONE_CLASSES[(tone as Tone) ?? 'gray'] ?? TONE_CLASSES.gray;
}

const STATUS_TONE: Record<string, Tone> = {
  // Incident
  NEW: 'indigo', TRIAGED: 'violet', IN_PROGRESS: 'blue', PENDING: 'amber',
  RESOLVED: 'emerald', CLOSED: 'gray', REOPENED: 'rose',
  // Generic workflows
  DRAFT: 'gray', SUBMITTED: 'indigo', PENDING_APPROVAL: 'amber', APPROVED: 'green',
  REJECTED: 'red', IN_FULFILLMENT: 'blue', FULFILLED: 'emerald', COMPLETED: 'emerald',
  CANCELLED: 'gray', SCHEDULED: 'violet', FAILED: 'red', ROLLED_BACK: 'rose',
  OPEN: 'blue', INVESTIGATING: 'amber', KNOWN_ERROR: 'violet',
  PUBLISHED: 'emerald', IN_REVIEW: 'amber', ARCHIVED: 'gray',
  ACTIVE: 'emerald', INACTIVE: 'gray', SUSPENDED: 'red',
  IN_STOCK: 'blue', DEPLOYED: 'green', IN_REPAIR: 'amber', RETIRED: 'gray', DISPOSED: 'gray',
  PLANNED: 'violet', MAINTENANCE: 'amber',
  PENDING_NOTIF: 'amber', SENT: 'blue', READ: 'gray',
};

export function statusTone(status?: string | null): Tone {
  return STATUS_TONE[status ?? ''] ?? 'gray';
}

export function priorityTone(p?: string | null): Tone {
  switch (p) {
    case 'P1': return 'red';
    case 'P2': return 'amber';
    case 'P3': return 'blue';
    case 'P4': return 'gray';
    default: return 'gray';
  }
}

export function priorityLabel(p?: string | null) {
  return { P1: 'P1 · Critical', P2: 'P2 · High', P3: 'P3 · Medium', P4: 'P4 · Low' }[p ?? ''] ?? p ?? '—';
}

export function formatBytes(bytes?: number) {
  if (!bytes) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  return `${(bytes / 1024 ** i).toFixed(i ? 1 : 0)} ${units[i]}`;
}

export function downloadCsv(filename: string, csv: string) {
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function initialsAvatarColor(seed?: string) {
  const palette = [
    'from-indigo-500 to-violet-500', 'from-sky-500 to-cyan-500', 'from-emerald-500 to-teal-500',
    'from-amber-500 to-orange-500', 'from-rose-500 to-pink-500', 'from-fuchsia-500 to-purple-500',
  ];
  let h = 0;
  for (let i = 0; i < (seed ?? '').length; i++) h = (h * 31 + (seed ?? '').charCodeAt(i)) >>> 0;
  return palette[h % palette.length];
}
