/**
 * Events Module — RabbitMQ event bus for async inter-module communication.
 */
import { Module, Global } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { EventService } from './event.service';

@Global()
@Module({
  imports: [ConfigModule],
  providers: [
    EventService,
    {
      provide: 'EVENT_SERVICE',
      useExisting: EventService,
    },
  ],
  exports: [EventService, 'EVENT_SERVICE'],
})
export class EventModule {}