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
  ): Promise<NotificationPreference | null> {
    return this.findOne({ where: { userId, type } });
  }

  async findByUser(userId: string): Promise<NotificationPreference[]> {
    return this.find({ where: { userId } });
  }
}
