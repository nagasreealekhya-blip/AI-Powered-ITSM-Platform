import { Module } from '@nestjs/common';
import { SlaService } from './sla.service';
import { NotificationsModule } from '../notifications/notifications.module';
import { OutboxModule } from '../outbox/outbox.module';

@Module({
  imports: [NotificationsModule, OutboxModule],
  providers: [SlaService],
  exports: [SlaService],
})
export class SlaModule {}
