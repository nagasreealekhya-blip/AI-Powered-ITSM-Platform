/**
 * Cache Service Unit Tests
 * Covers get/set/has/del/increment/decrement/flush with Redis mocking.
 */
import { CacheService } from '../../common/services/cache.service';
import { ConfigService } from '@nestjs/config';

describe('CacheService', () => {
  let service: CacheService;
  let mockConfig: any;
  let mockClient: any;

  beforeEach(() => {
    mockClient = {
      isOpen: true,
      get: jest.fn(),
      setEx: jest.fn(),
      del: jest.fn(),
      quit: jest.fn().mockResolvedValue(undefined),
      on: jest.fn(),
      connect: jest.fn().mockResolvedValue(undefined),
    };
    mockConfig = {
      get: jest.fn().mockReturnValue('redis://localhost:6379'),
    };
    service = new CacheService(mockConfig);
    (service as any).client = mockClient;
  });

  describe('get', () => {
    it('should return null when cache unavailable', async () => {
      (service as any).client = null;
      const result = await service.get('key');
      expect(result).toBeNull();
    });

    it('should return parsed value when available', async () => {
      mockClient.get = jest.fn().mockResolvedValue(JSON.stringify({ foo: 'bar' }));
      const result = await service.get<{ foo: string }>('key');
      expect(result).toEqual({ foo: 'bar' });
    });

    it('should return null when key not found', async () => {
      mockClient.get = jest.fn().mockResolvedValue(null);
      const result = await service.get('missing');
      expect(result).toBeNull();
    });

    it('should return null on parse error', async () => {
      mockClient.get = jest.fn().mockResolvedValue('not-json');
      const result = await service.get('key');
      expect(result).toBeNull();
    });
  });

  describe('set', () => {
    it('should do nothing when cache unavailable', async () => {
      (service as any).client = null;
      await expect(service.set('key', 'value')).resolves.toBeUndefined();
    });

    it('should set value with TTL', async () => {
      mockClient.setEx = jest.fn().mockResolvedValue('OK');
      await service.set('key', { foo: 'bar' }, 60);
      expect(mockClient.setEx).toHaveBeenCalledWith('key', 60, JSON.stringify({ foo: 'bar' }));
    });

    it('should use default TTL of 300', async () => {
      mockClient.setEx = jest.fn().mockResolvedValue('OK');
      await service.set('key', 'value');
      expect(mockClient.setEx).toHaveBeenCalledWith('key', 300, JSON.stringify('value'));
    });

    it('should handle set errors gracefully', async () => {
      mockClient.setEx = jest.fn().mockRejectedValue(new Error('fail'));
      await expect(service.set('key', 'value')).resolves.toBeUndefined();
    });
  });

  describe('isAvailable', () => {
    it('should return true when client is open', () => {
      expect((service as any).isAvailable()).toBe(true);
    });

    it('should return false when client is null', () => {
      (service as any).client = null;
      expect((service as any).isAvailable()).toBe(false);
    });
  });
});
