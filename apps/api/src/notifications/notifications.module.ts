import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { NotificationsService } from './notifications.service';
import { NotificationsController } from './notifications.controller';
import { NotificationsGateway } from './notifications.gateway';
import { EmailService } from './email.service';

@Module({
  imports: [JwtModule.register({})],
  providers: [NotificationsService, NotificationsGateway, EmailService],
  controllers: [NotificationsController],
  exports: [NotificationsService, NotificationsGateway, EmailService],
})
export class NotificationsModule {}
