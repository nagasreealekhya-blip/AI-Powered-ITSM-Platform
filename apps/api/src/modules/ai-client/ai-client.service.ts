/**
 * AI Client Service — calls the FastAPI AI microservice for triage.
 * Implements circuit breaker, timeout, and graceful fallback.
 */
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom, timeout, catchError } from 'rxjs';
import { AxiosError } from 'axios';

export interface AITriageSuggestion {
  categoryId: string;
  priorityId: string;
  assigneeId: string;
  confidence: {
    category: number;
    priority: number;
    assignee: number;
  };
  modelVersion: string;
}

export interface AITriageResult {
  suggestions: AITriageSuggestion;
  requiresConfirmation: boolean;
  fallback: boolean;
}

interface CircuitBreakerState {
  failures: number;
  lastFailure: Date;
  isOpen: boolean;
}

@Injectable()
export class AiClientService {
  private readonly logger = new Logger(AiClientService.name);
  private readonly circuitBreaker: CircuitBreakerState = {
    failures: 0,
    lastFailure: new Date(0),
    isOpen: false,
  };
  private readonly CIRCUIT_THRESHOLD = 5;
  private readonly CIRCUIT_RESET_MS = 5 * 60 * 1000; // 5 minutes
  private readonly REQUEST_TIMEOUT_MS = 3000;

  constructor(
    private http: HttpService,
    private config: ConfigService
  ) {}

  async triage(
    ticketId: string,
    title: string,
    description: string,
    tenantId: string
  ): Promise<AITriageResult> {
    // Check circuit breaker
    if (this.isCircuitOpen()) {
      this.logger.warn('AI circuit breaker OPEN — returning fallback');
      return this.fallbackResult();
    }

    const aiUrl = this.config.get('ai.serviceUrl');
    const serviceToken = this.config.get<string>('ai.serviceToken');
    const headers: Record<string, string> = {
      'X-Tenant-Id': tenantId,
    };
    if (serviceToken) {
      headers['X-AI-Service-Token'] = serviceToken;
    }
    const thresholds = {
      category: this.config.get('ai.triageThreshold'),
      priority: this.config.get('ai.priorityThreshold'),
      assignment: this.config.get('ai.assignmentThreshold'),
    };

    try {
      const response = await firstValueFrom(
        this.http
          .post(
            `${aiUrl}/api/v1/ai/triage`,
            {
              ticketId,
              title,
              description,
              tenantId,
              thresholds,
            },
            { headers }
          )
          .pipe(
            timeout(this.REQUEST_TIMEOUT_MS),
            catchError((err: AxiosError) => {
              this.recordFailure();
              throw err;
            })
          )
      );

      this.circuitBreaker.failures = 0; // reset on success
      this.circuitBreaker.isOpen = false;

      const data = response.data;
      const requiresConfirmation =
        data.confidence.category < thresholds.category ||
        data.confidence.priority < thresholds.priority ||
        data.confidence.assignee < thresholds.assignment;

      return {
        suggestions: {
          categoryId: data.categoryId,
          priorityId: data.priorityId,
          assigneeId: data.assigneeId,
          confidence: data.confidence,
          modelVersion: data.modelVersion,
        },
        requiresConfirmation,
        fallback: false,
      };
    } catch (error) {
      this.logger.error(`AI triage failed: ${error.message}`);
      return this.fallbackResult();
    }
  }

  private isCircuitOpen(): boolean {
    if (!this.circuitBreaker.isOpen) return false;
    const sinceLastFailure = Date.now() - this.circuitBreaker.lastFailure.getTime();
    if (sinceLastFailure > this.CIRCUIT_RESET_MS) {
      // Half-open: allow one request to test
      this.circuitBreaker.isOpen = false;
      this.circuitBreaker.failures = 0;
      return false;
    }
    return true;
  }

  private recordFailure(): void {
    this.circuitBreaker.failures++;
    this.circuitBreaker.lastFailure = new Date();
    if (this.circuitBreaker.failures >= this.CIRCUIT_THRESHOLD) {
      this.circuitBreaker.isOpen = true;
      this.logger.warn('AI circuit breaker opened due to repeated failures');
    }
  }

  private fallbackResult(): AITriageResult {
    return {
      suggestions: {
        categoryId: '',
        priorityId: '',
        assigneeId: '',
        confidence: { category: 0, priority: 0, assignee: 0 },
        modelVersion: 'fallback',
      },
      requiresConfirmation: true,
      fallback: true,
    };
  }
}
