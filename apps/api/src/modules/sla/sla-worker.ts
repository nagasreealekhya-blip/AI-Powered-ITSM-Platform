/**
 * SLA Breach Detection Worker — background job that runs periodically.
 * Detects SLA breaches, creates breach records, and escalates.
 *
 * Usage:
 *   - Called by a cron job every 5 minutes
 *   - Or run standalone: npx ts-node src/modules/sla/sla-worker.ts
 */
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../../app.module';
import { SLAService } from './services/sla.service';

async function bootstrap() {
  const app = await NestFactory.createApplicationContext(AppModule);
  const slaService = app.get(SLAService);

  // Detect breaches for all tenants — in production, iterate over tenants
  const tenants = ['00000000-0000-0000-0000-000000000001']; // default tenant

  for (const tenantId of tenants) {
    try {
      const breaches = await slaService.detectBreaches(tenantId);
      if (breaches.length > 0) {
        console.log(
          `[${new Date().toISOString()}] SLA Worker: Detected ${breaches.length} new breaches for tenant ${tenantId}`
        );
        for (const breach of breaches) {
          console.log(
            `[${new Date().toISOString()}]   Breach: ${breach.ticketNumber} at ${breach.breachedAt}`
          );
        }
      }
    } catch (error) {
      console.error(
        `[${new Date().toISOString()}] SLA Worker error for tenant ${tenantId}:`,
        error.message
      );
    }
  }

  await app.close();
}

bootstrap().catch((error) => {
  console.error('SLA Worker failed:', error);
  process.exit(1);
});
