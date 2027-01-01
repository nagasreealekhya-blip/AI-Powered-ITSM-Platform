import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BookOpen, Search, Plus, Sparkles, ThumbsUp, ThumbsDown, Pencil, ArrowLeft, FileText, Loader2, Send, History,
} from 'lucide-react';
import { api, errorMessage } from '@/lib/api';
import { useAuth } from '@/store/auth';
import { Button, EmptyState, Field, Input, Modal, PageLoader, Select, Textarea } from '@/components/ui';
import { Markdown } from '@/components/Markdown';
import { toast } from '@/components/Toast';
import { cn, formatDate } from '@/lib/utils';

export default function Knowledge() {
  const { id: routeId } = useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { user } = useAuth();
  const isStaff = ['AGENT', 'TEAM_LEAD', 'MANAGER', 'ADMIN', 'SUPER_ADMIN'].includes(user?.role ?? '');

  const [q, setQ] = useState('');
  const [category, setCategory] = useState('');
  const [manage, setManage] = useState(false);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState<any | null>(null);

  const { data: categories } = useQuery({
    queryKey: ['kb-categories'],
    queryFn: async () => (await api.get('/resources/kb-categories', { params: { pageSize: 100 } })).data.data as any[],
  });

  const { data, isLoading } = useQuery({
    queryKey: ['kb-articles', q, category, manage],
    queryFn: async () => (await api.get('/resources/articles', { params: { pageSize: 100, q: q || undefined, categoryId: category || undefined } })).data,
  });
  const articles: any[] = data?.data ?? [];
  const visible = useMemo(() => articles.filter((a) => manage || a.status === 'PUBLISHED'), [articles, manage]);

  const selectedId = routeId ?? null;
  const { data: selected } = useQuery({
    queryKey: ['kb-article', selectedId],
    queryFn: async () => (await api.get(`/resources/articles/${selectedId}`)).data,
    enabled: Boolean(selectedId),
  });

  useEffect(() => { if (routeId) window.scrollTo({ top: 0 }); }, [routeId]);

  const openArticle = (id: string) => navigate(`/knowledge/${id}`);
  const closeArticle = () => navigate('/knowledge');

  const feedback = useMutation({
    mutationFn: ({ articleId, helpful }: { articleId: string; helpful: boolean }) => api.post('/resources/kb-feedback', { articleId, helpful }),
    onSuccess: () => toast.success('Thanks for your feedback!'),
    onError: (e) => toast.error(errorMessage(e)),
  });

  const catName = (id?: string) => categories?.find((c) => c.id === id)?.name;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2.5 text-2xl font-extrabold tracking-tight md:text-[28px]"><BookOpen className="h-7 w-7 text-primary" /> Knowledge Base</h1>
          <p className="mt-1 text-sm text-muted-foreground">Search verified articles, run the RAG assistant, and turn resolutions into knowledge.</p>
        </div>
        <div className="flex items-center gap-2">
          {isStaff && (
            <>
              <Button variant={manage ? 'primary' : 'outline'} size="sm" onClick={() => setManage((m) => !m)}>{manage ? 'Manage mode' : 'Manage'}</Button>
              <Button size="sm" onClick={() => { setEditing(null); setEditorOpen(true); }}><Plus className="h-4 w-4" /> New article</Button>
            </>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[380px_1fr]">
        {/* List */}
        <div className={cn('space-y-3', selectedId && 'hidden lg:block')}>
          <div className="card space-y-3 p-3.5">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search articles…" className="pl-9" />
            </div>
            <Select aria-label="Filter articles by category" value={category} onChange={(e) => setCategory(e.target.value)}>
              <option value="">All categories</option>
              {categories?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Select>
          </div>

          <div className="space-y-2.5">
            {isLoading ? <div className="card p-8"><PageLoader /></div> : visible.length === 0 ? (
              <div className="card"><EmptyState icon={<BookOpen className="h-6 w-6" />} title="No articles" description="Try another search or create the first article." /></div>
            ) : visible.map((a) => (
              <button key={a.id} onClick={() => openArticle(a.id)} className={cn('card w-full p-4 text-left transition hover:-translate-y-0.5 hover:shadow-card', selectedId === a.id && 'ring-2 ring-primary/40')}>
                <div className="mb-1 flex items-center gap-2">
                  <FileText className="h-4 w-4 shrink-0 text-primary" />
                  <p className="line-clamp-1 text-[14.5px] font-extrabold">{a.title}</p>
                </div>
                <p className="line-clamp-2 text-[12.5px] leading-relaxed text-muted-foreground">{a.summary ?? a.content?.replace(/[#*`]/g, '').slice(0, 140)}</p>
                <div className="mt-2.5 flex items-center justify-between">
                  <span className="rounded-lg bg-muted px-2 py-0.5 text-[10.5px] font-bold">{catName(a.categoryId) ?? 'General'}</span>
                  <span className="flex items-center gap-2 text-[10.5px] font-semibold text-muted-foreground">
                    {a.status !== 'PUBLISHED' && <span className="chip bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300">{a.status}</span>}
                    {formatDate(a.publishedAt ?? a.createdAt)}
                  </span>
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Reader */}
        <div className={cn(!selectedId && 'hidden lg:block')}>
          {selected ? (
            <ArticleReader
              article={selected}
              categoryName={catName(selected.categoryId)}
              isStaff={isStaff}
              onBack={closeArticle}
              onEdit={() => { setEditing(selected); setEditorOpen(true); }}
              onFeedback={(helpful) => feedback.mutate({ articleId: selected.id, helpful })}
            />
          ) : (
            <div className="card flex min-h-[60vh] flex-col items-center justify-center gap-3 p-10 text-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-3xl bg-primary/10 text-primary"><BookOpen className="h-8 w-8" /></div>
              <h3 className="text-lg font-extrabold">Select an article</h3>
              <p className="max-w-sm text-sm text-muted-foreground">Choose a knowledge article from the list, or ask the AI assistant for a cited answer.</p>
              <AiSearch onOpen={openArticle} />
            </div>
          )}
        </div>
      </div>

      {editorOpen && (
        <ArticleEditor
          article={editing}
          categories={categories ?? []}
          onClose={() => setEditorOpen(false)}
          onSaved={() => { setEditorOpen(false); qc.invalidateQueries({ queryKey: ['kb-articles'] }); qc.invalidateQueries({ queryKey: ['kb-article'] }); }}
        />
      )}
    </div>
  );
}

function ArticleReader({ article, categoryName, isStaff, onBack, onEdit, onFeedback }: any) {
  return (
    <article className="card animate-fade-in overflow-hidden">
      <div className="border-b border-border/70 bg-gradient-to-br from-primary/[.06] to-violet-500/[.05] p-6 md:p-8">
        <button onClick={onBack} className="mb-3 flex items-center gap-1.5 text-[13px] font-bold text-muted-foreground hover:text-primary lg:hidden"><ArrowLeft className="h-4 w-4" /> Back</button>
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <span className="chip bg-primary/10 text-primary">{categoryName ?? 'General'}</span>
          <span className="chip bg-muted text-muted-foreground">v{article.version}</span>
          <span className="text-[11.5px] text-muted-foreground">Updated {formatDate(article.updatedAt)}</span>
        </div>
        <h1 className="text-[26px] font-extrabold leading-tight tracking-tight md:text-[32px]">{article.title}</h1>
        {article.summary && <p className="mt-2 max-w-3xl text-[15px] leading-relaxed text-muted-foreground">{article.summary}</p>}
      </div>
      <div className="p-6 md:p-8">
        <Markdown content={article.content} />
        {isStaff && <VersionHistory articleId={article.id} />}
        <div className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
          <p className="text-[13px] font-bold text-muted-foreground">Was this helpful?</p>
          <div className="flex items-center gap-2">
            <Button size="sm" variant="outline" onClick={() => onFeedback(true)}><ThumbsUp className="h-4 w-4" /> Yes ({article.helpfulCount})</Button>
            <Button size="sm" variant="outline" onClick={() => onFeedback(false)}><ThumbsDown className="h-4 w-4" /> No ({article.notHelpfulCount})</Button>
            {isStaff && <Button size="sm" onClick={onEdit}><Pencil className="h-4 w-4" /> Edit</Button>}
          </div>
        </div>
      </div>
    </article>
  );
}

function AiSearch({ onOpen }: { onOpen: (id: string) => void }) {
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(false);
  const [res, setRes] = useState<any>(null);
  const ask = async () => {
    if (!q.trim()) return;
    setLoading(true);
    try {
      const { data } = await api.post('/ai/knowledge-chat', { message: q });
      setRes(data);
    } catch (e) { toast.error(errorMessage(e)); } finally { setLoading(false); }
  };
  return (
    <div className="mt-4 w-full max-w-md space-y-3">
      <div className="flex gap-2">
        <Input value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && ask()} placeholder="Ask the knowledge assistant…" />
        <Button aria-label="Ask knowledge assistant" onClick={ask} loading={loading}><Send className="h-4 w-4" /></Button>
      </div>
      {res && (
        <div className="rounded-xl border border-violet-500/25 bg-violet-500/[.05] p-4 text-left">
          <Markdown content={res.answer} className="md-body !text-[13px]" />
          {res.citations?.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {res.citations.map((c: any) => (
                <button key={c.id} onClick={() => onOpen(c.id)} className="rounded-full bg-primary/10 px-2.5 py-1 text-[11px] font-bold text-primary hover:bg-primary/20">{c.title}</button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function ArticleEditor({ article, categories, onClose, onSaved }: { article: any; categories: any[]; onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = useState({
    title: article?.title ?? '', summary: article?.summary ?? '', content: article?.content ?? '',
    categoryId: article?.categoryId ?? '', status: article?.status ?? 'DRAFT', tags: Array.isArray(article?.tags) ? article.tags.join(', ') : '',
  });
  const [aiLoading, setAiLoading] = useState(false);
  const set = (k: string, v: any) => setForm((f) => ({ ...f, [k]: v }));

  const save = useMutation({
    mutationFn: async () => {
      const payload = { ...form, tags: form.tags.split(',').map((t) => t.trim()).filter(Boolean) };
      if (article) return api.patch(`/knowledge/articles/${article.id}`, payload);
      return api.post('/resources/articles', payload);
    },
    onSuccess: () => { toast.success('Article saved'); onSaved(); },
    onError: (e) => toast.error(errorMessage(e, 'Save failed')),
  });

  const aiDraft = async () => {
    if (!form.title) { toast.error('Add a title/topic first'); return; }
    setAiLoading(true);
    try {
      const { data } = await api.post('/ai/generate-kb', { topic: form.title });
      setForm((f) => ({ ...f, title: data.title || f.title, content: data.content, categoryId: data.category ?? f.categoryId }));
      toast.success('AI draft generated — review and publish');
    } catch (e) { toast.error(errorMessage(e)); } finally { setAiLoading(false); }
  };

  return (
    <Modal open onClose={onClose} size="xl" title={article ? 'Edit article' : 'New knowledge article'}
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button loading={save.isPending} onClick={() => save.mutate()}>Save article</Button></>}>
      <div className="space-y-4">
        <div className="flex justify-end">
          <Button type="button" size="sm" variant="secondary" loading={aiLoading} onClick={aiDraft}><Sparkles className="h-4 w-4" /> Generate with AI</Button>
        </div>
        <Field label="Title" required><Input value={form.title} onChange={(e) => set('title', e.target.value)} /></Field>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Field label="Category"><Select value={form.categoryId} onChange={(e) => set('categoryId', e.target.value)}><option value="">None</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></Field>
          <Field label="Status"><Select value={form.status} onChange={(e) => set('status', e.target.value)}>{['DRAFT', 'IN_REVIEW', 'PUBLISHED', 'ARCHIVED'].map((s) => <option key={s}>{s}</option>)}</Select></Field>
          <Field label="Tags (comma separated)"><Input value={form.tags} onChange={(e) => set('tags', e.target.value)} placeholder="vpn, network" /></Field>
        </div>
        <Field label="Summary"><Input value={form.summary} onChange={(e) => set('summary', e.target.value)} /></Field>
        <Field label="Content (Markdown)" required><Textarea rows={14} className="font-mono text-[12.5px]" value={form.content} onChange={(e) => set('content', e.target.value)} placeholder="# Title&#10;Steps…" /></Field>
      </div>
    </Modal>
  );
}

function VersionHistory({ articleId }: { articleId: string }) {
  const { data: versions } = useQuery({
    queryKey: ['kb-versions', articleId],
    queryFn: async () => (await api.get(`/knowledge/articles/${articleId}/versions`)).data as any[],
  });
  if (!versions?.length) return null;
  return (
    <div className="mt-8 rounded-2xl border border-border/70 bg-muted/20 p-4">
      <p className="mb-2 flex items-center gap-1.5 text-[12px] font-extrabold uppercase tracking-wide text-muted-foreground">
        <History className="h-3.5 w-3.5" /> Version history ({versions.length})
      </p>
      <ol className="space-y-1.5">
        {versions.map((v) => (
          <li key={v.id} className="flex items-center gap-2 text-[12.5px]">
            <span className="chip bg-primary/10 text-primary">v{v.version}</span>
            <span className="truncate font-semibold">{v.title}</span>
            {v.changeNote && <span className="truncate text-muted-foreground">— {v.changeNote}</span>}
            <span className="ml-auto whitespace-nowrap text-[11px] text-muted-foreground">{formatDate(v.createdAt)}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
