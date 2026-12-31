import { useEffect, useRef, useState } from 'react';
import { Sparkles, Send, X, Bot, User, FileText, Loader2 } from 'lucide-react';
import { api, errorMessage } from '@/lib/api';
import { Markdown } from './Markdown';
import { cn } from '@/lib/utils';
import { toast } from './Toast';

interface Msg {
  role: 'user' | 'assistant';
  content: string;
  citations?: { id: string; title: string }[];
}

const SUGGESTIONS = [
  'Summarize current operational health',
  'How do I fix a VPN connection?',
  'Draft a status update for a P1 outage',
  'What are the top recurring issues?',
];

export default function AiCopilot() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Msg[]>([
    {
      role: 'assistant',
      content: "Hi! I'm **ResolveIQ Copilot** 🤖 — your AI service-desk assistant. Ask me about incidents, knowledge articles, SLA risk, or how to resolve common issues.",
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = () => setOpen(true);
    window.addEventListener('riq:open-copilot', handler);
    return () => window.removeEventListener('riq:open-copilot', handler);
  }, []);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, loading]);

  const send = async (text?: string) => {
    const message = (text ?? input).trim();
    if (!message || loading) return;
    setInput('');
    setMessages((m) => [...m, { role: 'user', content: message }]);
    setLoading(true);
    try {
      const history = messages.slice(-8).map((m) => ({ role: m.role, content: m.content }));
      const { data } = await api.post('/ai/copilot', { message, history });
      setMessages((m) => [...m, { role: 'assistant', content: data.reply, citations: data.citations }]);
    } catch (e) {
      toast.error(errorMessage(e, 'Copilot is unavailable'));
      setMessages((m) => [...m, { role: 'assistant', content: '⚠️ I could not reach the AI service. The local engine is still available in the Incident AI panels.' }]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      {/* Floating launcher */}
      <button
        id="copilot-fab"
        onClick={() => setOpen(true)}
        className="group fixed bottom-6 right-6 z-[70] flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 via-violet-500 to-fuchsia-500 text-white shadow-glow transition-transform hover:scale-105 active:scale-95"
        title="Open AI Copilot"
      >
        <Sparkles className="h-6 w-6 transition-transform group-hover:rotate-12" />
        <span className="absolute -right-0.5 -top-0.5 flex h-3.5 w-3.5">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-fuchsia-400 opacity-75" />
          <span className="relative inline-flex h-3.5 w-3.5 rounded-full border-2 border-white bg-fuchsia-500" />
        </span>
      </button>

      {/* Drawer */}
      <div className={cn('fixed inset-0 z-[90] transition', open ? 'pointer-events-auto' : 'pointer-events-none')}>
        <div className={cn('absolute inset-0 bg-slate-950/40 backdrop-blur-sm transition-opacity', open ? 'opacity-100' : 'opacity-0')} onClick={() => setOpen(false)} />
        <aside
          className={cn(
            'absolute right-0 top-0 flex h-full w-[min(94vw,440px)] flex-col border-l border-border bg-card shadow-2xl transition-transform duration-300 ease-[cubic-bezier(.16,1,.3,1)]',
            open ? 'translate-x-0' : 'translate-x-full',
          )}
        >
          <header className="flex items-center justify-between gap-3 bg-gradient-to-r from-indigo-600 via-violet-600 to-fuchsia-600 px-5 py-4 text-white">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15 backdrop-blur">
                <Bot className="h-6 w-6" />
              </div>
              <div>
                <h2 className="text-[15px] font-extrabold leading-tight">ResolveIQ Copilot</h2>
                <p className="flex items-center gap-1.5 text-[11.5px] text-white/80">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-300" /> Local AI · RAG · ITSM tools
                </p>
              </div>
            </div>
            <button aria-label="Close AI assistant" onClick={() => setOpen(false)} className="rounded-lg p-1.5 text-white/80 transition hover:bg-white/15 hover:text-white">
              <X className="h-5 w-5" />
            </button>
          </header>

          <div ref={scrollRef} className="flex-1 space-y-4 overflow-y-auto bg-background/60 px-4 py-5 scroll-thin">
            {messages.map((m, i) => (
              <div key={i} className={cn('flex gap-2.5', m.role === 'user' && 'flex-row-reverse')}>
                <div className={cn('flex h-8 w-8 shrink-0 items-center justify-center rounded-lg', m.role === 'assistant' ? 'bg-gradient-to-br from-indigo-500 to-violet-500 text-white' : 'bg-secondary text-secondary-foreground')}>
                  {m.role === 'assistant' ? <Bot className="h-4.5 w-4.5" /> : <User className="h-4 w-4" />}
                </div>
                <div className={cn('max-w-[82%] rounded-2xl px-3.5 py-2.5 text-[13.5px] shadow-soft', m.role === 'user' ? 'rounded-tr-sm bg-primary text-primary-foreground' : 'rounded-tl-sm border border-border bg-card')}>
                  {m.role === 'assistant' ? <Markdown content={m.content} className="md-body !text-[13.5px]" /> : <p className="whitespace-pre-wrap">{m.content}</p>}
                  {m.citations && m.citations.length > 0 && (
                    <div className="mt-2 space-y-1 border-t border-border/70 pt-2">
                      {m.citations.map((c) => (
                        <span key={c.id} className="flex items-center gap-1.5 rounded-lg bg-accent/60 px-2 py-1 text-[11.5px] font-semibold text-accent-foreground">
                          <FileText className="h-3 w-3" /> {c.title}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}
            {loading && (
              <div className="flex gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-500 to-violet-500 text-white"><Bot className="h-4 w-4" /></div>
                <div className="flex items-center gap-2 rounded-2xl rounded-tl-sm border border-border bg-card px-4 py-3 text-sm text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin text-primary" /> Thinking…
                </div>
              </div>
            )}
          </div>

          {messages.length <= 1 && (
            <div className="flex flex-wrap gap-1.5 px-4 pb-2">
              {SUGGESTIONS.map((s) => (
                <button key={s} onClick={() => send(s)} className="rounded-full border border-border bg-card px-3 py-1.5 text-[12px] font-medium text-foreground/80 transition hover:border-primary/40 hover:bg-accent hover:text-accent-foreground">
                  {s}
                </button>
              ))}
            </div>
          )}

          <div className="border-t border-border bg-card p-3.5">
            <div className="flex items-end gap-2 rounded-2xl border border-input bg-background p-1.5 focus-within:border-primary focus-within:ring-4 focus-within:ring-primary/15">
              <textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }}
                rows={1}
                placeholder="Ask the service desk…"
                className="max-h-28 flex-1 resize-none bg-transparent px-2.5 py-2 text-sm outline-none placeholder:text-muted-foreground"
              />
              <button aria-label="Send message" onClick={() => send()} disabled={!input.trim() || loading} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground transition hover:brightness-110 disabled:opacity-40">
                <Send className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-1.5 text-center text-[10.5px] text-muted-foreground">AI can make mistakes. Verify critical actions.</p>
          </div>
        </aside>
      </div>
    </>
  );
}
