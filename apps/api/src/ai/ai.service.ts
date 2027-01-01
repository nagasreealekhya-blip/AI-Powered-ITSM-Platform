import { ForbiddenException, Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { env } from '../config/env';
import {
  assessSeverity,
  classifyText,
  cosineSimilarity,
  jaccardSimilarity,
  runbookFor,
  scoreDocuments,
  summarize,
  tokens,
} from './local.engine';
import { OllamaProvider, OpenAiProvider } from './providers';
import type { AiProvider, ChatMessage, Citation, ScoredDocument } from './ai.types';
import type { AuthUser } from '../common/auth-user';
import { IncidentAccessService } from '../incidents/incident-access.service';

interface TrackResult<T> {
  result: T;
  provider: string;
  model?: string;
}

@Injectable()
export class AiService {
  private readonly logger = new Logger(AiService.name);
  private readonly ollama = env.OLLAMA_BASE_URL ? new OllamaProvider() : null;
  private readonly openai = env.OPENAI_API_KEY ? new OpenAiProvider() : null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly access: IncidentAccessService,
  ) {}

  // ---------------------------------------------------------------------------
  // Telemetry wrapper
  // ---------------------------------------------------------------------------
  private async track<T>(
    feature: string,
    input: unknown,
    fn: () => Promise<TrackResult<T>>,
    userId?: string,
  ): Promise<T & { provider?: string }> {
    const started = Date.now();
    let provider = 'local';
    let model: string | undefined;
    let success = true;
    let error: string | undefined;
    let result: T | undefined;
    try {
      const out = await fn();
      result = out.result;
      provider = out.provider;
      model = out.model;
      return { ...(result as object), provider } as T & { provider?: string };
    } catch (e) {
      success = false;
      error = (e as Error).message;
      this.logger.warn(`AI feature ${feature} failed: ${error}`);
      throw e;
    } finally {
      this.prisma.aiInteraction
        .create({
          data: {
            feature,
            provider,
            model: model ?? null,
            latencyMs: Date.now() - started,
            success,
            error: error?.slice(0, 1000) ?? null,
            input: this.truncate(JSON.stringify(input ?? {}), 4000),
            output: this.truncate(JSON.stringify(result ?? {}), 8000),
            userId: userId ?? null,
          },
        })
        .catch(() => undefined);
    }
  }

  private truncate(s: string, n: number): string {
    return s.length > n ? s.slice(0, n) : s;
  }

  /** Try configured remote LLMs in chain order; return empty when none succeed. */
  private async remoteChat(system: string, user: string, json = false): Promise<{ text: string; provider: string; model?: string }> {
    const messages: ChatMessage[] = [
      { role: 'system', content: system },
      { role: 'user', content: user },
    ];
    const chain = env.AI_FALLBACK_CHAIN.split(',').map((s) => s.trim());
    for (const name of chain) {
      try {
        const p: AiProvider | null = name === 'ollama' ? this.ollama : name === 'openai' ? this.openai : null;
        if (!p) continue;
        const text = await p.chat(messages, { json, timeoutMs: 30000 });
        if (text) return { text, provider: p.id, model: p.model };
      } catch (e) {
        this.logger.warn(`${name} chat failed, trying next: ${(e as Error).message}`);
      }
    }
    return { text: '', provider: 'local' };
  }

  // ---------------------------------------------------------------------------
  // Retrieval (RAG)
  // ---------------------------------------------------------------------------
  private async retrieveArticles(query: string, limit = 4): Promise<ScoredDocument[]> {
    const articles = await this.prisma.kbArticle.findMany({
      where: { status: 'PUBLISHED', deletedAt: null },
      take: 300,
    });
    const docs: ScoredDocument[] = articles.map((a) => ({
      id: a.id,
      title: a.title,
      content: `${a.summary ?? ''}\n${a.content}\n${a.tags ?? ''}`,
      score: 0,
      meta: { categoryId: a.categoryId },
    }));
    return scoreDocuments(query, docs, limit);
  }

  private toCitations(docs: ScoredDocument[]): Citation[] {
    return docs.map((d) => ({ id: d.id, title: d.title, type: 'KB', score: d.score }));
  }

  private async retrieveIncidents(query: string, limit = 5, excludeId?: string, user?: AuthUser) {
    const incidents = await this.prisma.incident.findMany({
      where: {
        ...(user ? await this.access.scopeWhere(user) : { deletedAt: null }),
        ...(excludeId ? { id: { not: excludeId } } : {}),
      },
      orderBy: { createdAt: 'desc' },
      take: 300,
    });
    const docs: ScoredDocument[] = incidents.map((i) => ({
      id: i.id,
      title: `${i.number ?? ''} ${i.title}`,
      content: `${i.title}\n${i.description ?? ''}\n${i.category ?? ''}`,
      score: 0,
      meta: { number: i.number, status: i.status, priority: i.priority },
    }));
    return scoreDocuments(query, docs, limit);
  }

  // ---------------------------------------------------------------------------
  // 1. TRIAGE
  // ---------------------------------------------------------------------------
  async triage(input: { title?: string; description?: string; impact?: any; urgency?: any }, user?: AuthUser) {
    return this.track('TRIAGE', input, async () => {
      const text = `${input.title ?? ''}\n${input.description ?? ''}`;
      const classification = classifyText(text);
      const severity = assessSeverity(text);
      const impact = input.impact ?? severity.impact;
      const urgency = input.urgency ?? severity.urgency;
      const matrix: any = {
        HIGH: { HIGH: 'P1', MEDIUM: 'P1', LOW: 'P2' },
        MEDIUM: { HIGH: 'P1', MEDIUM: 'P2', LOW: 'P3' },
        LOW: { HIGH: 'P2', MEDIUM: 'P3', LOW: 'P4' },
      };
      const priority = matrix[impact]?.[urgency] ?? severity.priority;

      // Least-loaded agent recommendation.
      const agents = await this.prisma.user.findMany({
        where: { role: { in: ['AGENT', 'TEAM_LEAD'] }, status: 'ACTIVE', deletedAt: null },
        select: { id: true, firstName: true, lastName: true, email: true },
      });
      const openCounts = await this.prisma.incident.groupBy({
        by: ['assigneeId'],
        where: { status: { in: ['NEW', 'TRIAGED', 'IN_PROGRESS', 'PENDING', 'REOPENED'] }, assigneeId: { not: null } },
        _count: { _all: true },
      });
      const load = new Map(openCounts.map((c) => [c.assigneeId, c._count._all]));
      const suggested = agents
        .map((a) => ({ ...a, open: load.get(a.id) ?? 0 }))
        .sort((a, b) => a.open - b.open)[0];

      const result = {
        category: classification.category,
        priority,
        impact,
        urgency,
        confidence: classification.confidence,
        reasoning: `${severity.reasons.join('; ')}. Category signals: ${classification.category} (score ${classification.scores[classification.category] ?? 0}).`,
        suggestedAssignee: suggested ? { id: suggested.id, name: `${suggested.firstName ?? ''} ${suggested.lastName ?? ''}`.trim() || suggested.email, openTickets: suggested.open } : null,
        provider: 'local',
      };
      await this.prisma.aiSuggestion.create({
        data: { feature: 'TRIAGE', suggestion: JSON.stringify(result), confidence: classification.confidence, createdById: user?.id ?? null },
      }).catch(() => undefined);
      return { result, provider: 'local' };
    }, user?.id);
  }

  // ---------------------------------------------------------------------------
  // 2. TROUBLESHOOTING ASSISTANT
  // ---------------------------------------------------------------------------
  async troubleshoot(input: { incidentId?: string; title?: string; description?: string; category?: string }, user?: AuthUser) {
    return this.track('TROUBLESHOOT', input, async () => {
      let { title, description, category } = input;
      if (input.incidentId) {
        if (!user) throw new ForbiddenException('Authentication required');
        const inc = await this.access.loadViewable(input.incidentId, user);
        {
          title = inc.title;
          description = inc.description ?? '';
          category = inc.category ?? category;
        }
      }
      const query = `${title ?? ''} ${description ?? ''}`;
      const articles = await this.retrieveArticles(query);
      const steps = runbookFor(category);
      const localAnswer = [
        `Based on the symptoms, this is most likely a **${category ?? 'general IT'}** issue.`,
        '',
        'Recommended diagnostic steps:',
        ...steps.map((s, i) => `${i + 1}. ${s}`),
        articles.length ? `\nRelevant knowledge: ${articles.map((a) => `“${a.title}”`).join(', ')}.` : '',
      ].join('\n');

      const llm = await this.remoteChat(
        'You are a senior IT support engineer. Produce a concise, numbered troubleshooting guide. Use only the provided context and do not invent internal systems.',
        `Issue: ${title}\nDetails: ${description}\nCategory: ${category}\nRunbook:\n${steps.join('\n')}\nKnowledge excerpts:\n${articles.map((a) => `- ${a.title}: ${a.content.slice(0, 500)}`).join('\n')}`,
      );
      const answer = llm.text || localAnswer;
      return {
        result: { summary: summarize(description ?? title ?? '', 2), answer, steps, citations: this.toCitations(articles) },
        provider: llm.provider, model: llm.model,
      };
    }, user?.id);
  }

  // ---------------------------------------------------------------------------
  // 3. ROOT CAUSE ANALYSIS
  // ---------------------------------------------------------------------------
  async rootCause(input: { problemId?: string; incidentIds?: string[]; category?: string }, user?: AuthUser) {
    return this.track('ROOT_CAUSE', input, async () => {
      let incidents: any[] = [];
      let problem: any = null;
      const scope = user ? await this.access.scopeWhere(user) : { deletedAt: null };
      if (input.problemId) {
        problem = await this.prisma.problem.findUnique({ where: { id: input.problemId } });
        const links = await this.prisma.problemIncidentLink.findMany({ where: { problemId: input.problemId } });
        const ids = links.map((l) => l.incidentId);
        incidents = await this.prisma.incident.findMany({ where: { id: { in: ids }, ...scope } });
      } else if (input.incidentIds?.length) {
        incidents = await this.prisma.incident.findMany({ where: { id: { in: input.incidentIds }, ...scope } });
      }
      if (!incidents.length) {
        incidents = await this.prisma.incident.findMany({
          where: { ...scope, ...(input.category ? { category: input.category } : {}) },
          orderBy: { createdAt: 'desc' }, take: 25,
        });
      }

      const categoryCount = new Map<string, number>();
      const termCount = new Map<string, number>();
      for (const inc of incidents) {
        if (inc.category) categoryCount.set(inc.category, (categoryCount.get(inc.category) ?? 0) + 1);
        for (const t of tokens(`${inc.title} ${inc.description ?? ''}`)) {
          if (t.length > 3) termCount.set(t, (termCount.get(t) ?? 0) + 1);
        }
      }
      const topCategories = [...categoryCount.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3);
      const topTerms = [...termCount.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([t]) => t);
      const rootCause =
        problem?.rootCause ||
        `Analysis of ${incidents.length} related incident(s) shows concentration in ${topCategories.map(([c, n]) => `${c} (${n})`).join(', ') || 'multiple categories'}, with recurring terms: ${topTerms.join(', ') || 'none'}. This pattern suggests a shared underlying component or process rather than isolated failures.`;
      const contributingFactors = [
        topCategories[0] ? `Repeated ${topCategories[0][0]} incidents (${topCategories[0][1]} occurrences)` : 'Insufficient incident volume for strong correlation',
        topTerms.length ? `Recurring symptoms/terms: ${topTerms.slice(0, 6).join(', ')}` : 'No dominant shared symptoms',
        'Possible recent change or configuration drift (verify related change records)',
      ];
      const recommendedActions = [
        'Open a Problem record and attach all related incidents',
        'Identify the shared CI/service and inspect monitoring and recent changes',
        'Publish a Known Error with a workaround to reduce incident volume',
        'Implement a permanent fix and track it through Change Management',
      ];

      const llm = await this.remoteChat(
        'You are an IT problem manager. Given correlated incident data, write a concise root-cause hypothesis and 3 actions. Do not claim certainty without evidence.',
        `Incident count: ${incidents.length}\nTop categories: ${JSON.stringify(topCategories)}\nTop terms: ${topTerms.join(', ')}\nExisting notes: ${problem?.rootCause ?? 'none'}`,
      );

      return {
        result: {
          rootCause: llm.text || rootCause,
          contributingFactors,
          recommendedActions,
          affectedCount: incidents.length,
          topCategories: topCategories.map(([category, count]) => ({ category, count })),
          recurringTerms: topTerms,
        },
        provider: llm.provider, model: llm.model,
      };
    }, user?.id);
  }

  // ---------------------------------------------------------------------------
  // 4. KNOWLEDGE ASSISTANT (RAG CHAT)
  // ---------------------------------------------------------------------------
  async knowledgeChat(input: { message: string; history?: { role: string; content: string }[] }, user?: AuthUser) {
    return this.track('KNOWLEDGE_CHAT', input, async () => {
      const docs = await this.retrieveArticles(input.message, 4);
      const context = docs.map((d, i) => `[${i + 1}] ${d.title}\n${d.content.slice(0, 1200)}`).join('\n\n');
      const local = docs.length
        ? `${docs[0].content.slice(0, 700)}\n\nSources: ${docs.map((d, i) => `[${i + 1}] ${d.title}`).join(' · ')}`
        : 'I could not find a published knowledge article matching that. Try different keywords, or ask an agent to create an article from the resolution.';
      const llm = await this.remoteChat(
        `You are the ResolveIQ knowledge assistant. Answer ONLY from the provided knowledge context. Cite sources as [1], [2]. If the answer is not in the context, say so and suggest contacting the service desk.\n\nCONTEXT:\n${context}`,
        input.message,
      );
      return {
        result: { answer: llm.text || local, citations: this.toCitations(docs) },
        provider: llm.provider, model: llm.model,
      };
    }, user?.id);
  }

  // ---------------------------------------------------------------------------
  // 5. RESPONSE DRAFTING
  // ---------------------------------------------------------------------------
  async draftReply(input: { incidentId: string; tone?: string }, user?: AuthUser) {
    return this.track('DRAFT_REPLY', input, async () => {
      if (!user) throw new ForbiddenException('Authentication required');
      const inc = await this.access.loadViewable(input.incidentId, user);
      const requester = await this.prisma.user.findUnique({ where: { id: inc.requesterId } });
      const name = requester?.firstName || 'there';
      const localBody = [
        `Hi ${name},`,
        '',
        `Thank you for the details regarding "${inc.title}" (${inc.number}).`,
        inc.category ? `Our team is treating this as a ${inc.category} issue with priority ${inc.priority}.` : `This is currently prioritized as ${inc.priority}.`,
        'We are actively investigating and will update you as soon as we have more information. In the meantime, please let us know if the issue affects additional users.',
        '',
        'Best regards,',
        'IT Service Desk',
      ].join('\n');
      const llm = await this.remoteChat(
        `You are a support agent writing a ${input.tone ?? 'professional and empathetic'} customer update. Keep it under 160 words and do not invent technical facts.`,
        `Ticket ${inc.number}: ${inc.title}\nDescription: ${inc.description ?? ''}\nStatus: ${inc.status}, Priority: ${inc.priority}\nResolution notes: ${inc.resolutionSummary ?? 'none yet'}`,
      );
      return {
        result: { subject: `Re: ${inc.title} [${inc.number}]`, body: llm.text || localBody },
        provider: llm.provider, model: llm.model,
      };
    }, user?.id);
  }

  // ---------------------------------------------------------------------------
  // 6. DUPLICATE DETECTION
  // ---------------------------------------------------------------------------
  async detectDuplicates(input: { incidentId?: string; title?: string; description?: string }, user?: AuthUser) {
    return this.track('DUPLICATE_DETECTION', input, async () => {
      let self: any = null;
      let text = `${input.title ?? ''} ${input.description ?? ''}`;
      if (input.incidentId) {
        if (!user) throw new ForbiddenException('Authentication required');
        self = await this.access.loadViewable(input.incidentId, user);
        text = `${self.title} ${self.description ?? ''}`;
      }
      const candidates = await this.prisma.incident.findMany({
        where: {
          ...(user ? await this.access.scopeWhere(user) : { deletedAt: null }),
          status: { not: 'CLOSED' },
          ...(input.incidentId ? { id: { not: input.incidentId } } : {}),
        },
        orderBy: { createdAt: 'desc' }, take: 200,
      });
      const duplicates = candidates
        .map((c) => {
          const other = `${c.title} ${c.description ?? ''}`;
          const score = Math.max(cosineSimilarity(text, other), jaccardSimilarity(text, other));
          return {
            incidentId: c.id, number: c.number, title: c.title, status: c.status,
            priority: c.priority, similarity: Math.round(score * 100) / 100,
          };
        })
        .filter((d) => d.similarity >= 0.12)
        .sort((a, b) => b.similarity - a.similarity)
        .slice(0, 5);

      if (input.incidentId && duplicates.length) {
        await this.prisma.aiSuggestion.create({
          data: { incidentId: input.incidentId, feature: 'DUPLICATE_DETECTION', suggestion: JSON.stringify(duplicates), confidence: duplicates[0]?.similarity ?? null, createdById: user?.id ?? null },
        }).catch(() => undefined);
      }
      return { result: { duplicates }, provider: 'local' };
    }, user?.id);
  }

  // ---------------------------------------------------------------------------
  // 7. OPERATIONAL INSIGHTS
  // ---------------------------------------------------------------------------
  async insights(_input: Record<string, never>, user?: AuthUser) {
    return this.track('INSIGHTS', {}, async () => {
      const since = new Date(Date.now() - 90 * 24 * 3600 * 1000);
      const incidents = await this.prisma.incident.findMany({
        where: { createdAt: { gte: since }, ...(user ? await this.access.scopeWhere(user) : {}) },
      });
      const total = incidents.length;
      const open = incidents.filter((i) => !['RESOLVED', 'CLOSED'].includes(i.status)).length;
      const breached = incidents.filter((i) => i.slaBreached).length;
      const resolved = incidents.filter((i) => i.resolvedAt);
      const avgResolutionHours = resolved.length
        ? Math.round((resolved.reduce((s, i) => s + (new Date(i.resolvedAt!).getTime() - new Date(i.createdAt).getTime()), 0) / resolved.length / 3600000) * 10) / 10
        : 0;

      const byCategory = this.countBy(incidents, (i) => i.category ?? 'Uncategorized');
      const byPriority = this.countBy(incidents, (i) => i.priority);
      const byStatus = this.countBy(incidents, (i) => i.status);

      // 14-day trend
      const trend: { date: string; created: number; resolved: number }[] = [];
      for (let d = 13; d >= 0; d--) {
        const day = new Date(); day.setHours(0, 0, 0, 0); day.setDate(day.getDate() - d);
        const next = new Date(day); next.setDate(day.getDate() + 1);
        trend.push({
          date: day.toISOString().slice(5, 10),
          created: incidents.filter((i) => new Date(i.createdAt) >= day && new Date(i.createdAt) < next).length,
          resolved: incidents.filter((i) => i.resolvedAt && new Date(i.resolvedAt) >= day && new Date(i.resolvedAt) < next).length,
        });
      }

      const termCount = new Map<string, number>();
      for (const i of incidents) for (const t of tokens(`${i.title} ${i.description ?? ''}`)) if (t.length > 3) termCount.set(t, (termCount.get(t) ?? 0) + 1);
      const topTerms = [...termCount.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([term, count]) => ({ term, count }));

      const recommendations: string[] = [];
      const topCat = Object.entries(byCategory).sort((a, b) => b[1] - a[1])[0];
      if (topCat && topCat[1] >= 3) recommendations.push(`Create a Problem for the recurring ${topCat[0]} category (${topCat[1]} incidents) and publish a Known Error.`);
      if (breached / Math.max(total, 1) > 0.15) recommendations.push('SLA breach rate is above 15% — review staffing, escalation rules and priority definitions.');
      if (avgResolutionHours > 24) recommendations.push('Average resolution time exceeds 24h — enable AI draft replies and knowledge suggestions to reduce handling time.');
      if (!recommendations.length) recommendations.push('Operations look healthy. Keep knowledge articles up to date to sustain low resolution times.');

      const localSummary = `Last 90 days: ${total} incidents, ${open} open, ${breached} SLA breaches, average resolution ${avgResolutionHours}h. Top category: ${topCat?.[0] ?? 'n/a'}.`;
      const llm = await this.remoteChat(
        'You are an IT operations analyst. Write a 4-bullet executive summary from the metrics, then one recommended focus. Be concrete and concise.',
        JSON.stringify({ total, open, breached, avgResolutionHours, byCategory, byPriority, trend: trend.slice(-7), topTerms }),
      );

      return {
        result: {
          summary: llm.text || localSummary,
          metrics: { total, open, breached, resolved: resolved.length, avgResolutionHours, slaCompliance: total ? Math.round(((total - breached) / total) * 100) : 100 },
          byCategory, byPriority, byStatus, trend, topTerms, recommendations,
        },
        provider: llm.provider, model: llm.model,
      };
    }, user?.id);
  }

  private countBy<T>(arr: T[], key: (item: T) => string): Record<string, number> {
    const out: Record<string, number> = {};
    for (const item of arr) {
      const k = key(item);
      out[k] = (out[k] ?? 0) + 1;
    }
    return out;
  }

  // ---------------------------------------------------------------------------
  // 8. KNOWLEDGE ARTICLE GENERATION
  // ---------------------------------------------------------------------------
  async generateKb(input: { incidentId?: string; topic?: string }, user?: AuthUser) {
    return this.track('KB_GENERATION', input, async () => {
      let title = input.topic ?? 'Knowledge article';
      let context = input.topic ?? '';
      let category: string | null = null;
      if (input.incidentId) {
        if (!user) throw new ForbiddenException('Authentication required');
        const inc = await this.access.loadViewable(input.incidentId, user);
        {
          title = input.topic ?? inc.title;
          context = `${inc.title}\n${inc.description ?? ''}\nResolution: ${inc.resolutionSummary ?? ''}`;
          category = inc.category;
        }
      }
      const local = `# ${title}\n\n## Overview\n${summarize(context, 2) || 'This article documents a known issue and its resolution.'}\n\n## Symptoms\n- ${title}\n\n## Cause\nDescribe the underlying cause here.\n\n## Resolution Steps\n1. Reproduce and confirm the symptoms.\n2. Apply the documented fix or workaround.\n3. Verify service is restored.\n\n## Verification\n- Confirm the affected workflow completes successfully.\n\n## Related\n- Category: ${category ?? 'General'}\n`;
      const llm = await this.remoteChat(
        'You are a knowledge manager. Produce a well-structured Markdown knowledge article with Overview, Symptoms, Cause, Resolution Steps and Verification sections. Do not invent specific internal system names.',
        context || title,
      );
      return { result: { title, content: llm.text || local, category }, provider: llm.provider, model: llm.model };
    }, user?.id);
  }

  // ---------------------------------------------------------------------------
  // 9. SERVICE DESK COPILOT
  // ---------------------------------------------------------------------------
  async copilot(input: { message: string; history?: { role: string; content: string }[] }, user?: AuthUser) {
    return this.track('COPILOT', input, async () => {
      const openStatus = { in: ['NEW', 'TRIAGED', 'IN_PROGRESS', 'PENDING', 'REOPENED'] };
      const scope = user ? await this.access.scopeWhere(user) : { deletedAt: null };
      const [articles, similar, openCount, myOpen] = await Promise.all([
        this.retrieveArticles(input.message, 3),
        this.retrieveIncidents(input.message, 3, undefined, user),
        this.prisma.incident.count({ where: { ...scope, status: openStatus } }),
        user?.id
          ? this.prisma.incident.count({ where: { assigneeId: user.id, status: openStatus, deletedAt: null } })
          : Promise.resolve(0),
      ]);

      const stats = `Live service desk stats: ${openCount} open incidents; ${myOpen} assigned to the current user.`;
      const local = [
        stats,
        articles.length ? `\nKnowledge:\n${articles.map((a) => `• ${a.title}`).join('\n')}` : '',
        similar.length ? `\nSimilar incidents: ${similar.map((s) => `${(s.meta as any)?.number ?? ''} ${s.title}`).join('; ')}` : '',
        '\nYou can ask me to triage a ticket, find duplicates, draft a reply, explain an error, or summarize operations.',
      ].filter(Boolean).join('\n');

      const llm = await this.remoteChat(
        `You are ResolveIQ Copilot, an ITSM assistant inside the service desk. ${stats} Answer helpfully and concisely. Use the knowledge context when relevant and cite [n]. If the user wants to create an incident, tell them to use "New Incident" and offer the details to fill.`,
        `User: ${input.message}\n\nKnowledge context:\n${articles.map((a, i) => `[${i + 1}] ${a.title}: ${a.content.slice(0, 600)}`).join('\n')}\n\nSimilar tickets:\n${similar.map((s) => `- ${s.title} (${(s.meta as any)?.number})`).join('\n')}`,
      );

      const suggestedActions = [
        { type: 'NAVIGATE', label: 'Open Incidents', to: '/incidents' },
        { type: 'NAVIGATE', label: 'Search Knowledge', to: '/knowledge' },
      ];
      return {
        result: { reply: llm.text || local, citations: this.toCitations(articles), suggestedActions },
        provider: llm.provider, model: llm.model,
      };
    }, user?.id);
  }

  // ---------------------------------------------------------------------------
  // Provider status
  // ---------------------------------------------------------------------------
  async providers() {
    const ollamaHealthy = this.ollama ? await (this.ollama as OllamaProvider).health().catch(() => false) : false;
    return [
      { id: 'local', label: 'Local intelligence engine', available: true, model: 'deterministic-v1' },
      { id: 'ollama', label: 'Ollama (local LLM)', available: Boolean(this.ollama) && ollamaHealthy, model: env.OLLAMA_MODEL },
      { id: 'openai', label: 'OpenAI', available: Boolean(env.OPENAI_API_KEY), model: env.OPENAI_MODEL },
    ];
  }
}
