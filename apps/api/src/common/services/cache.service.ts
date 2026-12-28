/**
 * Cache Service — Redis-backed caching for frequently accessed data.
 * Used for incident list caching, user profile caching, and RBAC lookups.
 */
import { Injectable, Logger, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createClient, RedisClientType } from 'redis';

@Injectable()
export class CacheService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(CacheService.name);
  private client: RedisClientType | null = null;

  constructor(private config: ConfigService) {}

  async onModuleInit() {
    try {
      this.client = createClient({
        url: this.config.get('redis.url'),
      });
      this.client.on('error', (err) => {
        this.logger.warn(`Redis client error: ${err.message}`);
      });
      await this.client.connect();
      this.logger.log('🔴 Redis cache connected');
    } catch (error) {
      this.logger.warn(
        `Redis not available — caching disabled: ${(error as Error).message}`,
      );
    }
  }

  async onModuleDestroy() {
    if (this.client) {
      await this.client.quit();
    }
  }

  private isAvailable(): boolean {
    return this.client?.isOpen ?? false;
  }

  async get<T>(key: string): Promise<T | null> {
    if (!this.isAvailable()) return null;
    try {
      const value = await this.client!.get(key);
      if (!value) return null;
      return JSON.parse(value) as T;
    } catch (error) {
      this.logger.warn(`Cache get failed for ${key}: ${(error as Error).message}`);
      return null;
    }
  }

  async set(
    key: string,
    value: unknown,
    ttlSeconds: number = 300,
  ): Promise<void> {
    if (!this.isAvailable()) return;
    try {
      await this.client!.setEx(key, ttlSeconds, JSON.stringify(value));
    } catch (error) {
      this.logger.warn(`Cache set failed for ${key}: ${(error as Error).message}`);
    }
  }

  async del(key: string): Promise<void> {
    if (!this.isAvailable()) return;
    try {
      await this.client!.del(key);
    } catch (error) {
      this.logger.warn(`Cache delete failed for ${key}: ${(error as Error).message}`);
    }
  }

  async delPattern(pattern: string): Promise<void> {
    if (!this.isAvailable()) return;
    try {
      const keys = await this.client!.keys(pattern);
      if (keys.length > 0) {
        await this.client!.del(keys);
      }
    } catch (error) {
      this.logger.warn(`Cache delete pattern failed for ${pattern}: ${(error as Error).message}`);
    }
  }

  /**
   * Cache a value with a getter function (cache-aside pattern).
   */
  async getOrSet<T>(
    key: string,
    getter: () => Promise<T>,
    ttlSeconds: number = 300,
  ): Promise<T> {
    const cached = await this.get<T>(key);
    if (cached !== null) {
      return cached;
    }

    const value = await getter();
    await this.set(key, value, ttlSeconds);
    return value;
  }
}