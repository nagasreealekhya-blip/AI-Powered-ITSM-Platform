/**
 * Metrics Service — Prometheus metrics for the ITSM API.
 * Tracks HTTP request duration, error rates, AI inference time, queue length,
 * SLA breaches, and active tickets.
 */
import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  Counter,
  Histogram,
  Gauge,
  Registry,
  collectDefaultMetrics,
} from 'prom-client';

@Injectable()
export class MetricsService implements OnModuleInit {
  private readonly logger = new Logger(MetricsService.name);
  private readonly registry: Registry;

  // HTTP metrics
  readonly httpRequestsTotal: Counter;
  readonly httpRequestDuration: Histogram;
  readonly httpRequestsErrors: Counter;

  // AI metrics
  readonly aiTriageRequestsTotal: Counter;
  readonly aiTriageDuration: Histogram;
  readonly aiTriageConfidence: Histogram;
  readonly aiFallbackTotal: Counter;

  // SLA metrics
  readonly slaBreachesTotal: Counter;
  readonly slaCompliancePercent: Gauge;

  // Ticket metrics
  readonly ticketsTotal: Counter;
  readonly ticketsOpen: Gauge;
  readonly ticketsByStatus: Gauge;

  // Queue metrics
  readonly queueLength: Gauge;

  constructor(private config: ConfigService) {
    this.registry = new Registry();

    // HTTP metrics
    this.httpRequestsTotal = new Counter({
      name: 'itsm_http_requests_total',
      help: 'Total HTTP requests',
      labelNames: ['method', 'route', 'status'],
      registers: [this.registry],
    });
    this.httpRequestDuration = new Histogram({
      name: 'itsm_http_request_duration_seconds',
      help: 'HTTP request duration in seconds',
      labelNames: ['method', 'route'],
      buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2, 5],
      registers: [this.registry],
    });
    this.httpRequestsErrors = new Counter({
      name: 'itsm_http_requests_errors_total',
      help: 'Total HTTP error requests',
      labelNames: ['method', 'route', 'status'],
      registers: [this.registry],
    });

    // AI metrics
    this.aiTriageRequestsTotal = new Counter({
      name: 'itsm_ai_triage_requests_total',
      help: 'Total AI triage requests',
      registers: [this.registry],
    });
    this.aiTriageDuration = new Histogram({
      name: 'itsm_ai_triage_duration_seconds',
      help: 'AI triage inference duration in seconds',
      buckets: [0.1, 0.25, 0.5, 1, 2, 5, 10],
      registers: [this.registry],
    });
    this.aiTriageConfidence = new Histogram({
      name: 'itsm_ai_triage_confidence',
      help: 'AI triage confidence scores',
      buckets: [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1.0],
      registers: [this.registry],
    });
    this.aiFallbackTotal = new Counter({
      name: 'itsm_ai_fallback_total',
      help: 'Total AI fallback events',
      registers: [this.registry],
    });

    // SLA metrics
    this.slaBreachesTotal = new Counter({
      name: 'itsm_sla_breaches_total',
      help: 'Total SLA breaches',
      labelNames: ['priority'],
      registers: [this.registry],
    });
    this.slaCompliancePercent = new Gauge({
      name: 'itsm_sla_compliance_percent',
      help: 'SLA compliance percentage',
      registers: [this.registry],
    });

    // Ticket metrics
    this.ticketsTotal = new Counter({
      name: 'itsm_tickets_created_total',
      help: 'Total tickets created',
      registers: [this.registry],
    });
    this.ticketsOpen = new Gauge({
      name: 'itsm_tickets_open',
      help: 'Number of open tickets',
      registers: [this.registry],
    });
    this.ticketsByStatus = new Gauge({
      name: 'itsm_tickets_by_status',
      help: 'Tickets by status',
      labelNames: ['status'],
      registers: [this.registry],
    });

    // Queue metrics
    this.queueLength = new Gauge({
      name: 'itsm_queue_length',
      help: 'RabbitMQ queue length',
      labelNames: ['queue'],
      registers: [this.registry],
    });
  }

  onModuleInit() {
    // Collect default Node.js metrics (CPU, memory, event loop, etc.)
    collectDefaultMetrics({ register: this.registry, prefix: 'itsm_' });
    this.logger.log('📊 Prometheus metrics initialized');
  }

  getRegistry(): Registry {
    return this.registry;
  }

  async getMetrics(): Promise<string> {
    return this.registry.metrics();
  }

  // ------------------------------------------------------------------
  // Helper methods
  // ------------------------------------------------------------------

  recordHttpRequest(method: string, route: string, status: number, duration: number) {
    this.httpRequestsTotal.inc({ method, route, status: String(status) });
    this.httpRequestDuration.observe({ method, route }, duration);
    if (status >= 500) {
      this.httpRequestsErrors.inc({ method, route, status: String(status) });
    }
  }

  recordAiTriage(durationSeconds: number, confidence: number, isFallback: boolean) {
    this.aiTriageRequestsTotal.inc();
    this.aiTriageDuration.observe(durationSeconds);
    this.aiTriageConfidence.observe(confidence);
    if (isFallback) {
      this.aiFallbackTotal.inc();
    }
  }

  recordSlaBreach(priority: string) {
    this.slaBreachesTotal.inc({ priority });
  }

  setSlaCompliance(percent: number) {
    this.slaCompliancePercent.set(percent);
  }

  recordTicketCreated() {
    this.ticketsTotal.inc();
  }

  setTicketsOpen(count: number) {
    this.ticketsOpen.set(count);
  }

  setTicketsByStatus(status: string, count: number) {
    this.ticketsByStatus.set({ status }, count);
  }

  setQueueLength(queue: string, length: number) {
    this.queueLength.set({ queue }, length);
  }
}