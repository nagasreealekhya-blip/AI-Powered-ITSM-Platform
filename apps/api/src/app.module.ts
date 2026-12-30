import { Module } from '@nestjs/common';
import { IncidentModule } from './modules/incident/incident.module';
import { CmdbModule } from './modules/cmdb/cmdb.module';
import { AiModule } from './ai/ai.module';
import { AuthModule } from './auth/auth.module';
import { SQLiteService } from './database/sqlite.service';

@Module({
  imports: [
    IncidentModule,
    CmdbModule,
    AiModule,
    AuthModule,
  ],
  providers: [SQLiteService],
})
export class AppModule {}
