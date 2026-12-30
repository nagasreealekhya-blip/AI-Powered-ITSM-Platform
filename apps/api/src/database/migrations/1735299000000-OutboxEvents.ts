import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Migration: Create outbox_events table for transactional outbox pattern.
 *
 * The outbox pattern ensures reliable event publishing by storing events in
 * the same database transaction as the business logic. A separate publisher
 * reads from the outbox and publishes to RabbitMQ, marking events as
 * processed after successful delivery.
 *
 * This prevents event loss when RabbitMQ is temporarily unavailable and
 * ensures events are only published when the corresponding business data
 * is committed.
 */
export class OutboxEvents1735299000000 implements MigrationInterface {
  name = 'OutboxEvents1735299000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE outbox_events (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        aggregate_type VARCHAR(100) NOT NULL,
        aggregate_id UUID NOT NULL,
        event_type VARCHAR(100) NOT NULL,
        payload JSONB NOT NULL,
        tenant_id UUID,
        status VARCHAR(20) NOT NULL DEFAULT 'pending',
        attempts INT NOT NULL DEFAULT 0,
        max_attempts INT NOT NULL DEFAULT 10,
        last_error TEXT,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW(),
        published_at TIMESTAMPTZ
      );
    `);

    await queryRunner.query(`
      CREATE INDEX idx_outbox_events_status_created
        ON outbox_events(status, created_at);
    `);

    await queryRunner.query(`
      CREATE INDEX idx_outbox_events_tenant
        ON outbox_events(tenant_id, created_at);
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS outbox_events;`);
  }
}
