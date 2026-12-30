import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Migration: Enable PostgreSQL Row-Level Security (RLS) for multi-tenant isolation.
 *
 * This migration:
 * 1. Adds tenant_id to child tables that reference a tenant-owned parent
 * 2. Populates tenant_id from parent relationships
 * 3. Enables ENABLE ROW LEVEL SECURITY + FORCE ROW LEVEL SECURITY on all tenant-owned tables
 * 4. Creates RLS policies keyed on current_setting('app.current_tenant_id', true)::uuid
 * 5. Creates app_runtime role (NOSUPERUSER NOBYPASSRLS) for API connections
 * 6. Grants table-level permissions to app_runtime
 *
 * The API must run each request with SET LOCAL app.current_tenant_id = <user's tenant_id>
 * so RLS policies automatically filter rows to the caller's tenant.
 *
 * Tables without tenant_id use a parent-join policy (e.g. ticket_comments filters
 * through tickets.tenant_id).
 */
export class RlsTenantIsolation1735298000000 implements MigrationInterface {
  name = 'RlsTenantIsolation1735298000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // ------------------------------------------------------------------
    // 1. Add tenant_id to child tables that lack it
    // ------------------------------------------------------------------

    // ticket_comments -> tenant_id from tickets
    await queryRunner.query(`
      ALTER TABLE ticket_comments
        ADD COLUMN IF NOT EXISTS tenant_id UUID NOT NULL
          DEFAULT '00000000-0000-0000-0000-000000000001';
    `);
    await queryRunner.query(`
      UPDATE ticket_comments tc
      SET tenant_id = t.tenant_id
      FROM tickets t
      WHERE tc.ticket_id = t.id;
    `);

    // ticket_attachments -> tenant_id from tickets
    await queryRunner.query(`
      ALTER TABLE ticket_attachments
        ADD COLUMN IF NOT EXISTS tenant_id UUID NOT NULL
          DEFAULT '00000000-0000-0000-0000-000000000001';
    `);
    await queryRunner.query(`
      UPDATE ticket_attachments ta
      SET tenant_id = t.tenant_id
      FROM tickets t
      WHERE ta.ticket_id = t.id;
    `);

    // ticket_audit -> tenant_id from tickets
    await queryRunner.query(`
      ALTER TABLE ticket_audit
        ADD COLUMN IF NOT EXISTS tenant_id UUID NOT NULL
          DEFAULT '00000000-0000-0000-0000-000000000001';
    `);
    await queryRunner.query(`
      UPDATE ticket_audit ta
      SET tenant_id = t.tenant_id
      FROM tickets t
      WHERE ta.ticket_id = t.id;
    `);

    // sla_breaches -> tenant_id from tickets
    await queryRunner.query(`
      ALTER TABLE sla_breaches
        ADD COLUMN IF NOT EXISTS tenant_id UUID NOT NULL
          DEFAULT '00000000-0000-0000-0000-000000000001';
    `);
    await queryRunner.query(`
      UPDATE sla_breaches sb
      SET tenant_id = t.tenant_id
      FROM tickets t
      WHERE sb.ticket_id = t.id;
    `);

    // known_errors -> tenant_id from problems
    await queryRunner.query(`
      ALTER TABLE known_errors
        ADD COLUMN IF NOT EXISTS tenant_id UUID NOT NULL
          DEFAULT '00000000-0000-0000-0000-000000000001';
    `);
    await queryRunner.query(`
      UPDATE known_errors ke
      SET tenant_id = p.tenant_id
      FROM problems p
      WHERE ke.problem_id = p.id;
    `);

    // problem_incident_links -> tenant_id from problems
    await queryRunner.query(`
      ALTER TABLE problem_incident_links
        ADD COLUMN IF NOT EXISTS tenant_id UUID NOT NULL
          DEFAULT '00000000-0000-0000-0000-000000000001';
    `);
    await queryRunner.query(`
      UPDATE problem_incident_links pil
      SET tenant_id = p.tenant_id
      FROM problems p
      WHERE pil.problem_id = p.id;
    `);

    // kb_feedback -> tenant_id from kb_articles
    await queryRunner.query(`
      ALTER TABLE kb_feedback
        ADD COLUMN IF NOT EXISTS tenant_id UUID NOT NULL
          DEFAULT '00000000-0000-0000-0000-000000000001';
    `);
    await queryRunner.query(`
      UPDATE kb_feedback kf
      SET tenant_id = ka.tenant_id
      FROM kb_articles ka
      WHERE kf.article_id = ka.id;
    `);

    // change_approvals -> tenant_id from change_requests
    await queryRunner.query(`
      ALTER TABLE change_approvals
        ADD COLUMN IF NOT EXISTS tenant_id UUID NOT NULL
          DEFAULT '00000000-0000-0000-0000-000000000001';
    `);
    await queryRunner.query(`
      UPDATE change_approvals ca
      SET tenant_id = cr.tenant_id
      FROM change_requests cr
      WHERE ca.change_request_id = cr.id;
    `);

    // webhook_deliveries -> tenant_id from webhook_endpoints
    await queryRunner.query(`
      ALTER TABLE webhook_deliveries
        ADD COLUMN IF NOT EXISTS tenant_id UUID NOT NULL
          DEFAULT '00000000-0000-0000-0000-000000000001';
    `);
    await queryRunner.query(`
      UPDATE webhook_deliveries wd
      SET tenant_id = we.tenant_id
      FROM webhook_endpoints we
      WHERE wd.webhook_endpoint_id = we.id;
    `);

    // sessions -> tenant_id from users
    await queryRunner.query(`
      ALTER TABLE sessions
        ADD COLUMN IF NOT EXISTS tenant_id UUID NOT NULL
          DEFAULT '00000000-0000-0000-0000-000000000001';
    `);
    await queryRunner.query(`
      UPDATE sessions s
      SET tenant_id = u.tenant_id
      FROM users u
      WHERE s.user_id = u.id;
    `);

    // ------------------------------------------------------------------
    // 2. Add FK constraints and indexes on new tenant_id columns
    // ------------------------------------------------------------------
    await queryRunner.query(`
      ALTER TABLE ticket_comments
        ADD CONSTRAINT fk_ticket_comments_tenant
        FOREIGN KEY (tenant_id) REFERENCES tenants(id);
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS idx_ticket_comments_tenant
        ON ticket_comments(tenant_id);
    `);

    await queryRunner.query(`
      ALTER TABLE ticket_attachments
        ADD CONSTRAINT fk_ticket_attachments_tenant
        FOREIGN KEY (tenant_id) REFERENCES tenants(id);
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS idx_ticket_attachments_tenant
        ON ticket_attachments(tenant_id);
    `);

    await queryRunner.query(`
      ALTER TABLE ticket_audit
        ADD CONSTRAINT fk_ticket_audit_tenant
        FOREIGN KEY (tenant_id) REFERENCES tenants(id);
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS idx_ticket_audit_tenant
        ON ticket_audit(tenant_id);
    `);

    await queryRunner.query(`
      ALTER TABLE sla_breaches
        ADD CONSTRAINT fk_sla_breaches_tenant
        FOREIGN KEY (tenant_id) REFERENCES tenants(id);
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS idx_sla_breaches_tenant
        ON sla_breaches(tenant_id);
    `);

    await queryRunner.query(`
      ALTER TABLE known_errors
        ADD CONSTRAINT fk_known_errors_tenant
        FOREIGN KEY (tenant_id) REFERENCES tenants(id);
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS idx_known_errors_tenant
        ON known_errors(tenant_id);
    `);

    await queryRunner.query(`
      ALTER TABLE problem_incident_links
        ADD CONSTRAINT fk_problem_incident_links_tenant
        FOREIGN KEY (tenant_id) REFERENCES tenants(id);
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS idx_problem_incident_links_tenant
        ON problem_incident_links(tenant_id);
    `);

    await queryRunner.query(`
      ALTER TABLE kb_feedback
        ADD CONSTRAINT fk_kb_feedback_tenant
        FOREIGN KEY (tenant_id) REFERENCES tenants(id);
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS idx_kb_feedback_tenant
        ON kb_feedback(tenant_id);
    `);

    await queryRunner.query(`
      ALTER TABLE change_approvals
        ADD CONSTRAINT fk_change_approvals_tenant
        FOREIGN KEY (tenant_id) REFERENCES tenants(id);
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS idx_change_approvals_tenant
        ON change_approvals(tenant_id);
    `);

    await queryRunner.query(`
      ALTER TABLE webhook_deliveries
        ADD CONSTRAINT fk_webhook_deliveries_tenant
        FOREIGN KEY (tenant_id) REFERENCES tenants(id);
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS idx_webhook_deliveries_tenant
        ON webhook_deliveries(tenant_id);
    `);

    await queryRunner.query(`
      ALTER TABLE sessions
        ADD CONSTRAINT fk_sessions_tenant
        FOREIGN KEY (tenant_id) REFERENCES tenants(id);
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS idx_sessions_tenant
        ON sessions(tenant_id);
    `);

    // ------------------------------------------------------------------
    // 3. Create non-owner runtime role (API connects as this role)
    // ------------------------------------------------------------------
    await queryRunner.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_runtime') THEN
          CREATE ROLE app_runtime NOSUPERUSER NOINHERIT NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
        END IF;
      END $$;
    `);

    // ------------------------------------------------------------------
    // 4. Enable RLS + FORCE RLS on all tenant-owned tables
    // ------------------------------------------------------------------
    const rlsTables = [
      'tenants',
      'users',
      'user_roles',
      'ticket_categories',
      'ticket_priorities',
      'tickets',
      'ticket_comments',
      'ticket_attachments',
      'ticket_audit',
      'sla_policies',
      'sla_breaches',
      'escalations',
      'problems',
      'known_errors',
      'problem_incident_links',
      'kb_articles',
      'kb_categories',
      'kb_feedback',
      'change_requests',
      'change_approvals',
      'services',
      'service_requests',
      'dashboard_metrics',
      'agent_performance',
      'custom_reports',
      'notifications',
      'notification_preferences',
      'webhook_endpoints',
      'webhook_deliveries',
      'sessions',
      'audit_logs',
    ];

    for (const table of rlsTables) {
      await queryRunner.query(`ALTER TABLE ${table} ENABLE ROW LEVEL SECURITY;`);
      await queryRunner.query(`ALTER TABLE ${table} FORCE ROW LEVEL SECURITY;`);
    }

    // ------------------------------------------------------------------
    // 5. Create RLS policies
    //
    // Policy pattern: USING (tenant_id = current_setting('app.current_tenant_id', true)::uuid)
    // For INSERT/UPDATE: WITH CHECK (same condition)
    // ------------------------------------------------------------------
    const tenantTables = [
      'tenants',
      'users',
      'user_roles',
      'ticket_categories',
      'ticket_priorities',
      'tickets',
      'ticket_comments',
      'ticket_attachments',
      'ticket_audit',
      'sla_policies',
      'sla_breaches',
      'escalations',
      'problems',
      'known_errors',
      'problem_incident_links',
      'kb_articles',
      'kb_categories',
      'kb_feedback',
      'change_requests',
      'change_approvals',
      'services',
      'service_requests',
      'dashboard_metrics',
      'agent_performance',
      'custom_reports',
      'notifications',
      'notification_preferences',
      'webhook_endpoints',
      'webhook_deliveries',
      'sessions',
      'audit_logs',
    ];

    for (const table of tenantTables) {
      await queryRunner.query(`
        DROP POLICY IF EXISTS tenant_isolation_${table} ON ${table};
        CREATE POLICY tenant_isolation_${table} ON ${table}
          FOR ALL
          TO app_runtime
          USING (tenant_id = current_setting('app.current_tenant_id', true)::uuid)
          WITH CHECK (tenant_id = current_setting('app.current_tenant_id', true)::uuid);
      `);
    }

    // ------------------------------------------------------------------
    // 6. Roles/permissions are system-wide (tenant_id nullable) — allow app_runtime
    //    to read them without tenant filtering (they are reference data).
    // ------------------------------------------------------------------
    await queryRunner.query(`
      DROP POLICY IF EXISTS roles_read_all ON roles;
      CREATE POLICY roles_read_all ON roles
        FOR SELECT
        TO app_runtime
        USING (true);
    `);

    await queryRunner.query(`
      DROP POLICY IF EXISTS permissions_read_all ON permissions;
      CREATE POLICY permissions_read_all ON permissions
        FOR SELECT
        TO app_runtime
        USING (true);
    `);

    await queryRunner.query(`
      DROP POLICY IF EXISTS role_permissions_read_all ON role_permissions;
      CREATE POLICY role_permissions_read_all ON role_permissions
        FOR SELECT
        TO app_runtime
        USING (true);
    `);

    // ------------------------------------------------------------------
    // 7. Grant permissions to app_runtime
    // ------------------------------------------------------------------
    await queryRunner.query(`GRANT USAGE ON SCHEMA public TO app_runtime;`);

    for (const table of [
      ...rlsTables,
      'roles',
      'permissions',
      'role_permissions',
    ]) {
      await queryRunner.query(
        `GRANT SELECT, INSERT, UPDATE, DELETE ON ${table} TO app_runtime;`
      );
    }

    await queryRunner.query(`GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO app_runtime;`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Drop policies
    const tables = [
      'tenants', 'users', 'user_roles', 'ticket_categories', 'ticket_priorities',
      'tickets', 'ticket_comments', 'ticket_attachments', 'ticket_audit',
      'sla_policies', 'sla_breaches', 'escalations', 'problems', 'known_errors',
      'problem_incident_links', 'kb_articles', 'kb_categories', 'kb_feedback',
      'change_requests', 'change_approvals', 'services', 'service_requests',
      'dashboard_metrics', 'agent_performance', 'custom_reports', 'notifications',
      'notification_preferences', 'webhook_endpoints', 'webhook_deliveries',
      'sessions', 'audit_logs', 'roles', 'permissions', 'role_permissions',
    ];

    for (const table of tables) {
      await queryRunner.query(
        `DROP POLICY IF EXISTS tenant_isolation_${table} ON ${table};`
      );
    }
    await queryRunner.query(`DROP POLICY IF EXISTS roles_read_all ON roles;`);
    await queryRunner.query(`DROP POLICY IF EXISTS permissions_read_all ON permissions;`);
    await queryRunner.query(`DROP POLICY IF EXISTS role_permissions_read_all ON role_permissions;`);

    // Disable RLS
    for (const table of tables) {
      await queryRunner.query(`ALTER TABLE ${table} DISABLE ROW LEVEL SECURITY;`);
    }

    // Drop tenant_id columns we added
    await queryRunner.query(`ALTER TABLE sessions DROP COLUMN IF EXISTS tenant_id;`);
    await queryRunner.query(`ALTER TABLE webhook_deliveries DROP COLUMN IF EXISTS tenant_id;`);
    await queryRunner.query(`ALTER TABLE change_approvals DROP COLUMN IF EXISTS tenant_id;`);
    await queryRunner.query(`ALTER TABLE kb_feedback DROP COLUMN IF EXISTS tenant_id;`);
    await queryRunner.query(`ALTER TABLE problem_incident_links DROP COLUMN IF EXISTS tenant_id;`);
    await queryRunner.query(`ALTER TABLE known_errors DROP COLUMN IF EXISTS tenant_id;`);
    await queryRunner.query(`ALTER TABLE sla_breaches DROP COLUMN IF EXISTS tenant_id;`);
    await queryRunner.query(`ALTER TABLE ticket_audit DROP COLUMN IF EXISTS tenant_id;`);
    await queryRunner.query(`ALTER TABLE ticket_attachments DROP COLUMN IF EXISTS tenant_id;`);
    await queryRunner.query(`ALTER TABLE ticket_comments DROP COLUMN IF EXISTS tenant_id;`);

    // Drop role
    await queryRunner.query(`DROP ROLE IF EXISTS app_runtime;`);
  }
}
