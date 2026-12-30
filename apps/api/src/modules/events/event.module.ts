/**
 * Events Module — RabbitMQ event bus for async inter-module communication.
 * Includes transactional outbox pattern for reliable event delivery.
 */
import { Module, Global } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { EventService } from './event.service';
import { OutboxEvent } from './entities/outbox-event.entity';
import { OutboxService } from './services/outbox.service';
import { OutboxPublisher } from './services/outbox-publisher.service';

@Global()
@Module({
  imports: [ConfigModule, TypeOrmModule.forFeature([OutboxEvent])],
  providers: [
    EventService,
    OutboxService,
    OutboxPublisher,
    {
      provide: 'EVENT_SERVICE',
      useExisting: EventService,
    },
  ],
  exports: [EventService, OutboxService, 'EVENT_SERVICE'],
})
export class EventModule {}
