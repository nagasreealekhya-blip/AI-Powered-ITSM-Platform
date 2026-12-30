import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Migration: Add token family tracking columns to sessions table.
 *
 * Adds token_family_id and jti columns to support JWT token family tracking.
 * This enables detection of refresh token reuse across different sessions
 * (possible token theft) — if a refresh token from one family is presented
 * against a session belonging to another family, all sessions for that user
 * are revoked.
 */
export class SessionTokenFamily1735300000000 implements MigrationInterface {
  name = 'SessionTokenFamily1735300000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE sessions
        ADD COLUMN IF NOT EXISTS token_family_id UUID,
      ALTER TABLE sessions
        ADD COLUMN IF NOT EXISTS jti VARCHAR(255);
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS idx_sessions_token_family_id
        ON sessions(token_family_id);
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS idx_sessions_jti
        ON sessions(jti);
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE sessions DROP COLUMN IF EXISTS jti;`);
    await queryRunner.query(`ALTER TABLE sessions DROP COLUMN IF EXISTS token_family_id;`);
  }
}
