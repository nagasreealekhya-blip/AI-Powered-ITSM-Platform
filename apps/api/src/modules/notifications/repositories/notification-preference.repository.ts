/**
 * NotificationPreferenceRepository — custom query methods for preferences.
 */
import { Repository, EntityRepository } from 'typeorm';
import { NotificationPreference } from '../entities/notification-preference.entity';

@EntityRepository(NotificationPreference)
export class NotificationPreferenceRepository extends Repository<NotificationPreference> {
  async findByUserAndType(
    userId: string,
    type: string,
    tenantId: string
  ): Promise<NotificationPreference | null> {
    return this.findOne({ where: { userId, type, tenantId } });
  }

  async findByUser(userId: string, tenantId: string): Promise<NotificationPreference[]> {
    return this.find({ where: { userId, tenantId } });
  }
}
