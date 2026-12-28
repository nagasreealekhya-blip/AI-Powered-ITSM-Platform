/**
 * WebhookEndpointRepository — custom query methods for webhook endpoints.
 */
import { Repository, EntityRepository } from 'typeorm';
import { WebhookEndpoint } from '../entities/webhook-endpoint.entity';

@EntityRepository(WebhookEndpoint)
export class WebhookEndpointRepository extends Repository<WebhookEndpoint> {
  async findByTenantAndEvent(
    tenantId: string,
    event: string,
  ): Promise<WebhookEndpoint[]> {
    return this.createQueryBuilder('webhook')
      .where('webhook.tenantId = :tenantId', { tenantId })
      .andWhere('webhook.isActive = :isActive', { isActive: true })
      .andWhere(`:event = ANY(webhook.events)`, { event })
      .getMany();
  }

  async findByTenant(tenantId: string): Promise<WebhookEndpoint[]> {
    return this.find({
      where: { tenantId, deletedAt: null },
      order: { createdAt: 'DESC' },
    });
  }
}
