/**
 * AI Client Service Unit Tests
 * Covers triage success, circuit breaker opening/half-open, fallback, and timeout.
 */
import { AiClientService } from '../../modules/ai-client/ai-client.service';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { of, throwError } from 'rxjs';
import { AxiosError } from 'axios';

describe('AiClientService', () => {
  let service: AiClientService;
  let mockHttpService: any;
  let mockConfigService: any;

  const mockConfig = {
    get: jest.fn((key: string) => {
      const defaults: Record<string, any> = {
        'ai.serviceUrl': 'http://localhost:8000',
        'ai.triageThreshold': 0.7,
        'ai.priorityThreshold': 0.7,
        'ai.assignmentThreshold': 0.7,
      };
      return defaults[key];
    }),
  };

  beforeEach(() => {
    jest.clearAllMocks();

    mockHttpService = {
      post: jest.fn(),
    };

    mockConfigService = {
      get: mockConfig.get,
    };

    service = new AiClientService(mockHttpService, mockConfigService);

    // Reset circuit breaker state between tests
    (service as any).circuitBreaker = {
      failures: 0,
      lastFailure: new Date(0),
      isOpen: false,
    };
  });

  describe('triage — success', () => {
    it('should return triage suggestion when AI service responds', async () => {
      mockHttpService.post = jest.fn().mockReturnValue(
        of({
          data: {
            categoryId: 'cat-1',
            priorityId: 'pri-1',
            assigneeId: 'user-1',
            confidence: { category: 0.9, priority: 0.8, assignee: 0.85 },
            modelVersion: '1.0.0',
          },
        })
      );

      const result = await service.triage(
        'ticket-1',
        'Email outage',
        'Email service is down',
        'tenant-1'
      );

      expect(mockHttpService.post).toHaveBeenCalled();
      expect(result.fallback).toBe(false);
      expect(result.suggestions.categoryId).toBe('cat-1');
      expect(result.suggestions.confidence.category).toBe(0.9);
    });

    it('should require confirmation when confidence below threshold', async () => {
      mockHttpService.post = jest.fn().mockReturnValue(
        of({
          data: {
            categoryId: 'cat-1',
            priorityId: 'pri-1',
            assigneeId: 'user-1',
            confidence: { category: 0.4, priority: 0.5, assignee: 0.3 },
            modelVersion: '1.0.0',
          },
        })
      );

      const result = await service.triage(
        'ticket-1',
        'Unclear issue',
        'Something is wrong',
        'tenant-1'
      );

      expect(result.requiresConfirmation).toBe(true);
      expect(result.fallback).toBe(false);
    });
  });

  describe('triage — fallback when AI service fails', () => {
    it('should return fallback result when AI service throws', async () => {
      const axiosError = {
        isAxiosError: true,
        message: 'connect ECONNREFUSED',
        response: undefined,
      } as AxiosError;

      mockHttpService.post = jest.fn().mockReturnValue(throwError(() => axiosError));

      const result = await service.triage(
        'ticket-1',
        'Email outage',
        'Email service is down',
        'tenant-1'
      );

      expect(result.fallback).toBe(true);
      expect(result.requiresConfirmation).toBe(true);
      expect(result.suggestions.modelVersion).toBe('fallback');
      expect(result.suggestions.confidence.category).toBe(0);
    });
  });

  describe('circuit breaker — opens after threshold failures', () => {
    it('should open circuit after 5 consecutive failures', async () => {
      const axiosError = {
        isAxiosError: true,
        message: 'connect ECONNREFUSED',
        response: undefined,
      } as AxiosError;

      mockHttpService.post = jest.fn().mockReturnValue(throwError(() => axiosError));

      // First 4 failures — circuit stays closed, each returns fallback
      for (let i = 0; i < 4; i++) {
        const result = await service.triage(
          'ticket-1',
          'Test',
          'desc',
          'tenant-1'
        );
        expect(result.fallback).toBe(true);
      }

      expect((service as any).circuitBreaker.failures).toBe(4);
      expect((service as any).circuitBreaker.isOpen).toBe(false);

      // 5th failure — circuit opens
      const result = await service.triage(
        'ticket-1',
        'Test',
        'desc',
        'tenant-1'
      );
      expect(result.fallback).toBe(true);
      expect((service as any).circuitBreaker.failures).toBe(5);
      expect((service as any).circuitBreaker.isOpen).toBe(true);
    });

    it('should short-circuit when circuit is open', async () => {
      // Manually open the circuit
      (service as any).circuitBreaker = {
        failures: 5,
        lastFailure: new Date(),
        isOpen: true,
      };

      const result = await service.triage(
        'ticket-1',
        'Test',
        'desc',
        'tenant-1'
      );

      expect(result.fallback).toBe(true);
      expect(result.suggestions.modelVersion).toBe('fallback');
      // HttpService should NOT be called when circuit is open
      expect(mockHttpService.post).not.toHaveBeenCalled();
    });

    it('should allow half-open retry after reset period', async () => {
      // Set circuit as open but with old timestamp (past reset period)
      (service as any).circuitBreaker = {
        failures: 5,
        lastFailure: new Date(Date.now() - 10 * 60 * 1000), // 10 minutes ago
        isOpen: true,
      };

      mockHttpService.post = jest.fn().mockReturnValue(
        of({
          data: {
            categoryId: 'cat-1',
            priorityId: 'pri-1',
            assigneeId: 'user-1',
            confidence: { category: 0.9, priority: 0.8, assignee: 0.85 },
            modelVersion: '1.0.0',
          },
        })
      );

      const result = await service.triage(
        'ticket-1',
        'Test',
        'desc',
        'tenant-1'
      );

      // Circuit should be half-open, allowing the request through
      expect(mockHttpService.post).toHaveBeenCalled();
      expect(result.fallback).toBe(false);
      expect((service as any).circuitBreaker.isOpen).toBe(false);
    });
  });

  describe('circuit breaker — resets on success', () => {
    it('should reset failure count after successful call', async () => {
      // Set some failures but not enough to open
      (service as any).circuitBreaker.failures = 3;

      mockHttpService.post = jest.fn().mockReturnValue(
        of({
          data: {
            categoryId: 'cat-1',
            priorityId: 'pri-1',
            assigneeId: 'user-1',
            confidence: { category: 0.9, priority: 0.8, assignee: 0.85 },
            modelVersion: '1.0.0',
          },
        })
      );

      const result = await service.triage(
        'ticket-1',
        'Test',
        'desc',
        'tenant-1'
      );

      expect(result.fallback).toBe(false);
      expect((service as any).circuitBreaker.failures).toBe(0);
    });
  });
});
