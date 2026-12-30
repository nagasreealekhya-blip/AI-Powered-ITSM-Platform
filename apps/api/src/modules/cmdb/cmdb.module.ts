import { Module } from '@nestjs/common';
import { CmdbService } from './cmdb.service';
import { CmdbController } from './cmdb.controller';

@Module({
  providers: [CmdbService],
  controllers: [CmdbController],
  exports: [CmdbService],
})
export class CmdbModule {}
