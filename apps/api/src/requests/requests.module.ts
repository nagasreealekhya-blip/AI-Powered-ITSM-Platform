import { Module } from '@nestjs/common';
import { RequestsService } from './requests.service';
import { ApprovalsController, RequestsController } from './requests.controller';
import { NotificationsModule } from '../notifications/notifications.module';

@Module({
  imports: [NotificationsModule],
  providers: [RequestsService],
  controllers: [RequestsController, ApprovalsController],
  exports: [RequestsService],
})
export class RequestsModule {}
