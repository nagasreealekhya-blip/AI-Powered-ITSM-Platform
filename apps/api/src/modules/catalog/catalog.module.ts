/**
 * Catalog Module — service catalog domain.
 * Entities: Service, ServiceRequest.
 * Dependencies: Auth (User).
 */
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CatalogController } from './catalog.controller';
import { CatalogService } from './services/catalog.service';
import { ServiceRepository } from './repositories/service.repository';
import { ServiceRequestRepository } from './repositories/service-request.repository';
import { Service, ServiceRequest } from './entities';
import { User } from '../auth/entities/user.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([Service, ServiceRequest, User]),
  ],
  controllers: [CatalogController],
  providers: [CatalogService, ServiceRepository, ServiceRequestRepository],
  exports: [CatalogService],
})
export class CatalogModule {}
