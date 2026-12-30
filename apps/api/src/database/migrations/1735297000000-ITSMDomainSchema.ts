import { MigrationInterface, QueryRunner } from 'typeorm';

export class ITSMDomainSchema1735297000000 implements MigrationInterface {
  name = 'ITSMDomainSchema1735297000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // TicketCategories
    await queryRunner.query(`
      CREATE TABLE ticket_categories (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        tenant_id UUID NOT NULL REFERENCES tenants(id),
        name VARCHAR(100) NOT NULL,
        slug VARCHAR(100) NOT NULL,
        description TEXT,
        ai_vector JSONB,
        sort_order INT DEFAULT 0,
        is_active BOOLEAN DEFAULT TRUE,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW()
      );
    `);

    // TicketPriorities
    await queryRunner.query(`
      CREATE TABLE ticket_priorities (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        tenant_id UUID NOT NULL REFERENCES tenants(id),
        name VARCHAR(50) NOT NULL,
        level INT NOT NULL,
        sla_response_minutes INT,
        sla_resolution_minutes INT,
        color VARCHAR(10),
        is_active BOOLEAN DEFAULT TRUE,
        created_at TIMESTAMPTZ DEFAULT NOW()
      );
    `);

    // Tickets
    await queryRunner.query(`
      CREATE TABLE tickets (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        tenant_id UUID NOT NULL REFERENCES tenants(id),
        ticket_number VARCHAR(50) NOT NULL,
        title VARCHAR(500) NOT NULL,
        description TEXT,
        requester_id UUID NOT NULL REFERENCES users(id),
        assignee_id UUID REFERENCES users(id),
        category_id UUID REFERENCES ticket_categories(id),
        priority_id UUID REFERENCES ticket_priorities(id),
        status VARCHAR(50) NOT NULL DEFAULT 'new',
        source VARCHAR(50) DEFAULT 'portal',
        sla_due_at TIMESTAMPTZ,
        sla_breached_at TIMESTAMPTZ,
        sla_paused_at TIMESTAMPTZ,
        sla_paused_duration_minutes INT DEFAULT 0,
        ai_confidence JSONB DEFAULT '{}',
        ai_requires_confirmation BOOLEAN DEFAULT TRUE,
        related_problem_id UUID,
        related_change_id UUID,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW(),
        resolved_at TIMESTAMPTZ,
        closed_at TIMESTAMPTZ,
        deleted_at TIMESTAMPTZ,
        CONSTRAINT tickets_number_tenant UNIQUE (tenant_id, ticket_number)
      );
    `);

    // TicketComments
    await queryRunner.query(`
      CREATE TABLE ticket_comments (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        ticket_id UUID NOT NULL REFERENCES tickets(id) ON DELETE CASCADE,
        author_id UUID NOT NULL REFERENCES users(id),
        body TEXT NOT NULL,
        is_internal BOOLEAN DEFAULT FALSE,
        parent_id UUID REFERENCES ticket_comments(id),
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW()
      );
    `);

    // TicketAttachments
    await queryRunner.query(`
      CREATE TABLE ticket_attachments (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        ticket_id UUID NOT NULL REFERENCES tickets(id) ON DELETE CASCADE,
        uploader_id UUID NOT NULL REFERENCES users(id),
        filename VARCHAR(500) NOT NULL,
        original_filename VARCHAR(500) NOT NULL,
        mime_type VARCHAR(100),
        size_bytes BIGINT,
        storage_path TEXT NOT NULL,
        virus_scan_status VARCHAR(50) DEFAULT 'pending',
        created_at TIMESTAMPTZ DEFAULT NOW()
      );
    `);

    // TicketAudit
    await queryRunner.query(`
      CREATE TABLE ticket_audit (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        ticket_id UUID NOT NULL REFERENCES tickets(id) ON DELETE CASCADE,
        changed_by UUID REFERENCES users(id),
        changed_at TIMESTAMPTZ DEFAULT NOW(),
        field VARCHAR(100) NOT NULL,
        old_value JSONB,
        new_value JSONB,
        reason TEXT,
        ip_address INET
      );
    `);

    // SLAPolicies
    await queryRunner.query(`
      CREATE TABLE sla_policies (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        tenant_id UUID NOT NULL REFERENCES tenants(id),
        name VARCHAR(200) NOT NULL,
        priority_id UUID REFERENCES ticket_priorities(id),
        category_id UUID REFERENCES ticket_categories(id),
        response_minutes INT NOT NULL,
        resolution_minutes INT NOT NULL,
        business_hours_only BOOLEAN DEFAULT TRUE,
        escalation_minutes INT DEFAULT 60,
        is_active BOOLEAN DEFAULT TRUE,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW()
      );
    `);

    // SLABreaches
    await queryRunner.query(`
      CREATE TABLE sla_breaches (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        ticket_id UUID NOT NULL REFERENCES tickets(id) ON DELETE CASCADE,
        policy_id UUID NOT NULL REFERENCES sla_policies(id),
        breach_type VARCHAR(50) NOT NULL,
        breached_at TIMESTAMPTZ DEFAULT NOW(),
        escalated BOOLEAN DEFAULT FALSE,
        escalated_at TIMESTAMPTZ,
        created_at TIMESTAMPTZ DEFAULT NOW()
      );
    `);

    // Escalations
    await queryRunner.query(`
      CREATE TABLE escalations (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        tenant_id UUID NOT NULL REFERENCES tenants(id),
        name VARCHAR(200) NOT NULL,
        level INT NOT NULL,
        notify_role VARCHAR(100) NOT NULL,
        delay_minutes INT NOT NULL,
        is_active BOOLEAN DEFAULT TRUE,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW()
      );
    `);

    // Problems
    await queryRunner.query(`
      CREATE TABLE problems (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        tenant_id UUID NOT NULL REFERENCES tenants(id),
        problem_number VARCHAR(50) NOT NULL,
        title VARCHAR(500) NOT NULL,
        description TEXT NOT NULL,
        root_cause TEXT,
        workaround TEXT,
        status VARCHAR(50) NOT NULL DEFAULT 'open',
        severity VARCHAR(50),
        created_by UUID NOT NULL REFERENCES users(id),
        resolved_at TIMESTAMPTZ,
        closed_at TIMESTAMPTZ,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW(),
        deleted_at TIMESTAMPTZ,
        CONSTRAINT problems_number_tenant UNIQUE (tenant_id, problem_number)
      );
    `);

    // KnownErrors
    await queryRunner.query(`
      CREATE TABLE known_errors (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        problem_id UUID NOT NULL REFERENCES problems(id) ON DELETE CASCADE,
        error_summary TEXT NOT NULL,
        kb_article_id UUID,
        created_by UUID NOT NULL REFERENCES users(id),
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW(),
        CONSTRAINT known_errors_problem_unique UNIQUE (problem_id)
      );
    `);

    // ProblemIncidentLinks
    await queryRunner.query(`
      CREATE TABLE problem_incident_links (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        problem_id UUID NOT NULL REFERENCES problems(id) ON DELETE CASCADE,
        incident_id UUID NOT NULL REFERENCES tickets(id) ON DELETE CASCADE,
        linked_at TIMESTAMPTZ DEFAULT NOW(),
        linked_by UUID NOT NULL REFERENCES users(id),
        link_reason TEXT
      );
    `);

    // KBArticles
    await queryRunner.query(`
      CREATE TABLE kb_articles (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        tenant_id UUID NOT NULL REFERENCES tenants(id),
        category_id UUID REFERENCES kb_categories(id),
        title VARCHAR(500) NOT NULL,
        slug VARCHAR(200) NOT NULL,
        content TEXT NOT NULL,
        summary TEXT,
        tags JSONB DEFAULT '[]',
        status VARCHAR(50) NOT NULL DEFAULT 'draft',
        author_id UUID NOT NULL REFERENCES users(id),
        ai_generated BOOLEAN DEFAULT FALSE,
        ai_source_ticket_id UUID,
        view_count INT DEFAULT 0,
        helpful_count INT DEFAULT 0,
        not_helpful_count INT DEFAULT 0,
        published_at TIMESTAMPTZ,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW(),
        deleted_at TIMESTAMPTZ
      );
    `);

    // KBCategories
    await queryRunner.query(`
      CREATE TABLE kb_categories (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        tenant_id UUID NOT NULL REFERENCES tenants(id),
        name VARCHAR(200) NOT NULL,
        slug VARCHAR(200) NOT NULL,
        description TEXT,
        parent_id UUID REFERENCES kb_categories(id),
        sort_order INT DEFAULT 0,
        is_active BOOLEAN DEFAULT TRUE,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW(),
        deleted_at TIMESTAMPTZ,
        CONSTRAINT kb_categories_slug_tenant UNIQUE (tenant_id, slug)
      );
    `);

    // KBFeedback
    await queryRunner.query(`
      CREATE TABLE kb_feedback (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        article_id UUID NOT NULL REFERENCES kb_articles(id) ON DELETE CASCADE,
        user_id UUID NOT NULL REFERENCES users(id),
        helpful BOOLEAN NOT NULL,
        comment TEXT,
        created_at TIMESTAMPTZ DEFAULT NOW()
      );
    `);

    // ChangeRequests
    await queryRunner.query(`
      CREATE TABLE change_requests (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        tenant_id UUID NOT NULL REFERENCES tenants(id),
        change_number VARCHAR(50) NOT NULL,
        title VARCHAR(500) NOT NULL,
        description TEXT NOT NULL,
        type VARCHAR(50) NOT NULL,
        risk VARCHAR(50) NOT NULL,
        impact VARCHAR(50) NOT NULL,
        rollback_plan TEXT NOT NULL,
        planned_start TIMESTAMPTZ NOT NULL,
        planned_end TIMESTAMPTZ NOT NULL,
        actual_start TIMESTAMPTZ,
        actual_end TIMESTAMPTZ,
        status VARCHAR(50) NOT NULL DEFAULT 'draft',
        requested_by UUID NOT NULL REFERENCES users(id),
        change_manager_id UUID REFERENCES users(id),
        cab_approved BOOLEAN DEFAULT FALSE,
        cab_approved_at TIMESTAMPTZ,
        cab_approved_by UUID REFERENCES users(id),
        post_implementation_review TEXT,
        lessons_learned TEXT,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW(),
        deleted_at TIMESTAMPTZ,
        CONSTRAINT change_number_tenant UNIQUE (tenant_id, change_number)
      );
    `);

    // ChangeApprovals
    await queryRunner.query(`
      CREATE TABLE change_approvals (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        change_request_id UUID NOT NULL REFERENCES change_requests(id) ON DELETE CASCADE,
        approver_id UUID NOT NULL REFERENCES users(id),
        decision VARCHAR(50) NOT NULL,
        comments TEXT,
        decided_at TIMESTAMPTZ,
        created_at TIMESTAMPTZ DEFAULT NOW()
      );
    `);

    // Services (Catalog)
    await queryRunner.query(`
      CREATE TABLE services (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        tenant_id UUID NOT NULL REFERENCES tenants(id),
        name VARCHAR(200) NOT NULL,
        slug VARCHAR(200) NOT NULL,
        description TEXT NOT NULL,
        category VARCHAR(100) NOT NULL,
        fulfillment_group VARCHAR(200) NOT NULL,
        cost_center VARCHAR(100),
        form_schema JSONB DEFAULT '{}',
        requires_approval BOOLEAN DEFAULT FALSE,
        is_active BOOLEAN DEFAULT TRUE,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW(),
        deleted_at TIMESTAMPTZ,
        CONSTRAINT services_slug_tenant UNIQUE (tenant_id, slug)
      );
    `);

    // ServiceRequests
    await queryRunner.query(`
      CREATE TABLE service_requests (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        tenant_id UUID NOT NULL REFERENCES tenants(id),
        service_id UUID NOT NULL REFERENCES services(id),
        requester_id UUID NOT NULL REFERENCES users(id),
        form_data JSONB DEFAULT '{}',
        status VARCHAR(50) NOT NULL DEFAULT 'submitted',
        linked_ticket_id UUID REFERENCES tickets(id),
        approved_by UUID REFERENCES users(id),
        approved_at TIMESTAMPTZ,
        rejection_reason TEXT,
        fulfillment_notes TEXT,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW(),
        deleted_at TIMESTAMPTZ
      );
    `);

    // DashboardMetrics
    await queryRunner.query(`
      CREATE TABLE dashboard_metrics (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        tenant_id UUID NOT NULL REFERENCES tenants(id),
        metric_date DATE NOT NULL,
        total_tickets INT DEFAULT 0,
        open_tickets INT DEFAULT 0,
        closed_tickets INT DEFAULT 0,
        resolved_tickets INT DEFAULT 0,
        breached_tickets INT DEFAULT 0,
        sla_compliance_percent NUMERIC DEFAULT 0,
        avg_resolution_hours NUMERIC DEFAULT 0,
        avg_response_hours NUMERIC DEFAULT 0,
        ticket_volume_by_priority JSONB DEFAULT '{}',
        ticket_volume_by_category JSONB DEFAULT '{}',
        created_at TIMESTAMPTZ DEFAULT NOW(),
        CONSTRAINT dashboard_metrics_tenant_date UNIQUE (tenant_id, metric_date)
      );
    `);

    // AgentPerformance
    await queryRunner.query(`
      CREATE TABLE agent_performance (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        tenant_id UUID NOT NULL REFERENCES tenants(id),
        agent_id UUID NOT NULL REFERENCES users(id),
        metric_date DATE NOT NULL,
        tickets_assigned INT DEFAULT 0,
        tickets_resolved INT DEFAULT 0,
        tickets_reopened INT DEFAULT 0,
        avg_resolution_hours NUMERIC DEFAULT 0,
        avg_response_hours NUMERIC DEFAULT 0,
        sla_met_count INT DEFAULT 0,
        sla_breached_count INT DEFAULT 0,
        sla_compliance_percent NUMERIC DEFAULT 0,
        reopen_rate_percent NUMERIC DEFAULT 0,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW(),
        CONSTRAINT agent_performance_tenant_agent_date UNIQUE (tenant_id, agent_id, metric_date)
      );
    `);

    // CustomReports
    await queryRunner.query(`
      CREATE TABLE custom_reports (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        tenant_id UUID NOT NULL REFERENCES tenants(id),
        name VARCHAR(200) NOT NULL,
        description TEXT,
        report_type VARCHAR(50) NOT NULL,
        filters JSONB DEFAULT '{}',
        format VARCHAR(10) DEFAULT 'csv',
        frequency VARCHAR(20) DEFAULT 'weekly',
        recipients JSONB DEFAULT '[]',
        is_active BOOLEAN DEFAULT TRUE,
        last_run_at TIMESTAMPTZ,
        next_run_at TIMESTAMPTZ,
        created_by UUID NOT NULL REFERENCES users(id),
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW()
      );
    `);

    // Notifications
    await queryRunner.query(`
      CREATE TABLE notifications (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        tenant_id UUID NOT NULL REFERENCES tenants(id),
        user_id UUID NOT NULL REFERENCES users(id),
        type VARCHAR(50) NOT NULL,
        title VARCHAR(200) NOT NULL,
        message TEXT NOT NULL,
        channel VARCHAR(20) NOT NULL,
        status VARCHAR(20) NOT NULL DEFAULT 'pending',
        entity_type VARCHAR(50),
        entity_id UUID,
        metadata JSONB DEFAULT '{}',
        sent_at TIMESTAMPTZ,
        read_at TIMESTAMPTZ,
        failed_reason TEXT,
        retry_count INT DEFAULT 0,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW(),
        deleted_at TIMESTAMPTZ
      );
    `);

    // NotificationPreferences
    await queryRunner.query(`
      CREATE TABLE notification_preferences (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        tenant_id UUID NOT NULL REFERENCES tenants(id),
        user_id UUID NOT NULL REFERENCES users(id),
        type VARCHAR(50) NOT NULL,
        email_enabled BOOLEAN DEFAULT TRUE,
        in_app_enabled BOOLEAN DEFAULT TRUE,
        webhook_enabled BOOLEAN DEFAULT FALSE,
        sms_enabled BOOLEAN DEFAULT FALSE,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW(),
        CONSTRAINT notification_preferences_user_type UNIQUE (user_id, type)
      );
    `);

    // WebhookEndpoints
    await queryRunner.query(`
      CREATE TABLE webhook_endpoints (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        tenant_id UUID NOT NULL REFERENCES tenants(id),
        name VARCHAR(200) NOT NULL,
        url TEXT NOT NULL,
        secret VARCHAR(500),
        events JSONB DEFAULT '[]',
        is_active BOOLEAN DEFAULT TRUE,
        failed_deliveries INT DEFAULT 0,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW(),
        deleted_at TIMESTAMPTZ
      );
    `);

    // WebhookDeliveries
    await queryRunner.query(`
      CREATE TABLE webhook_deliveries (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        webhook_endpoint_id UUID NOT NULL REFERENCES webhook_endpoints(id) ON DELETE CASCADE,
        event VARCHAR(50) NOT NULL,
        payload JSONB NOT NULL,
        status_code INT NOT NULL,
        response_body TEXT,
        error_message TEXT,
        created_at TIMESTAMPTZ DEFAULT NOW()
      );
    `);

    // Indexes
    await queryRunner.query(`
      CREATE INDEX idx_tickets_tenant_status ON tickets(tenant_id, status);
      CREATE INDEX idx_tickets_tenant_assignee ON tickets(tenant_id, assignee_id) WHERE assignee_id IS NOT NULL;
      CREATE INDEX idx_tickets_sla_due ON tickets(sla_due_at) WHERE sla_breached_at IS NULL;
      CREATE INDEX idx_ticket_comments_ticket ON ticket_comments(ticket_id, created_at);
      CREATE INDEX idx_sla_policies_tenant ON sla_policies(tenant_id);
      CREATE INDEX idx_sla_breaches_ticket ON sla_breaches(ticket_id);
      CREATE INDEX idx_problems_tenant_status ON problems(tenant_id, status);
      CREATE INDEX idx_problem_incident_links_problem ON problem_incident_links(problem_id);
      CREATE INDEX idx_problem_incident_links_incident ON problem_incident_links(incident_id);
      CREATE INDEX idx_kb_articles_tenant ON kb_articles(tenant_id);
      CREATE INDEX idx_kb_articles_status ON kb_articles(tenant_id, status);
      CREATE INDEX idx_kb_articles_category ON kb_articles(tenant_id, category_id);
      CREATE INDEX idx_kb_articles_search ON kb_articles USING gin(to_tsvector('english', title || ' ' || coalesce(content, '')));
      CREATE INDEX idx_kb_feedback_article ON kb_feedback(article_id);
      CREATE INDEX idx_kb_categories_tenant ON kb_categories(tenant_id);
      CREATE INDEX idx_services_tenant_active ON services(tenant_id, is_active) WHERE deleted_at IS NULL;
      CREATE INDEX idx_services_tenant_category ON services(tenant_id, category);
      CREATE INDEX idx_service_requests_tenant_status ON service_requests(tenant_id, status);
      CREATE INDEX idx_service_requests_tenant_requester ON service_requests(tenant_id, requester_id);
      CREATE INDEX idx_dashboard_metrics_tenant_date ON dashboard_metrics(tenant_id, metric_date);
      CREATE INDEX idx_agent_performance_tenant_date ON agent_performance(tenant_id, metric_date);
      CREATE INDEX idx_custom_reports_tenant ON custom_reports(tenant_id);
      CREATE INDEX idx_notifications_tenant_user ON notifications(tenant_id, user_id);
      CREATE INDEX idx_notifications_user_read ON notifications(user_id, read_at);
      CREATE INDEX idx_notifications_user_status ON notifications(user_id, status);
      CREATE INDEX idx_notification_preferences_user ON notification_preferences(user_id);
      CREATE INDEX idx_webhook_endpoints_tenant ON webhook_endpoints(tenant_id);
      CREATE INDEX idx_webhook_deliveries_endpoint ON webhook_deliveries(webhook_endpoint_id);
    `);

    // Seed default categories
    await queryRunner.query(`
      INSERT INTO ticket_categories (id, tenant_id, name, slug, description, sort_order) VALUES
      ('00000000-0000-0000-0000-000000000101', '00000000-0000-0000-0000-000000000001', 'Email/Exchange', 'email-exchange', 'Email and Exchange server issues', 1),
      ('00000000-0000-0000-0000-000000000102', '00000000-0000-0000-0000-000000000001', 'Hardware', 'hardware', 'Laptop, printer, and device issues', 2),
      ('00000000-0000-0000-0000-000000000103', '00000000-0000-0000-0000-000000000001', 'Network', 'network', 'WiFi, VPN, and connectivity issues', 3),
      ('00000000-0000-0000-0000-000000000104', '00000000-0000-0000-0000-000000000001', 'Software', 'software', 'Application and software issues', 4),
      ('00000000-0000-0000-0000-000000000105', '00000000-0000-0000-0000-000000000001', 'Access', 'access', 'Password, permissions, and account access', 5);
    `);

    // Seed default priorities
    await queryRunner.query(`
      INSERT INTO ticket_priorities (id, tenant_id, name, level, sla_response_minutes, sla_resolution_minutes, color) VALUES
      ('00000000-0000-0000-0000-000000000201', '00000000-0000-0000-0000-000000000001', 'P1 - Critical', 1, 15, 240, '#dc2626'),
      ('00000000-0000-0000-0000-000000000202', '00000000-0000-0000-0000-000000000001', 'P2 - High', 2, 60, 480, '#ea580c'),
      ('00000000-0000-0000-0000-000000000203', '00000000-0000-0000-0000-000000000001', 'P3 - Medium', 3, 240, 1440, '#ca8a04'),
      ('00000000-0000-0000-0000-000000000204', '00000000-0000-0000-0000-000000000001', 'P4 - Low', 4, 480, 2880, '#0891b2');
    `);

    // Grant problem permissions to roles
    await queryRunner.query(`
      INSERT INTO role_permissions (role_id, permission_id)
      SELECT r.id, p.id
      FROM roles r, permissions p
      WHERE p.resource = 'problems'
        AND r.name IN ('admin', 'manager', 'technician') ON CONFLICT DO NOTHING;
    `);

    // Manager and viewer can read problems
    await queryRunner.query(`
      INSERT INTO role_permissions (role_id, permission_id)
      SELECT r.id, p.id
      FROM roles r, permissions p
      WHERE p.resource = 'problems' AND p.action = 'read'
        AND r.name IN ('viewer') ON CONFLICT DO NOTHING;
    `);

    // Grant SLA permissions
    await queryRunner.query(`
      INSERT INTO role_permissions (role_id, permission_id)
      SELECT r.id, p.id
      FROM roles r, permissions p
      WHERE p.resource = 'sla' AND p.action = 'configure'
        AND r.name IN ('admin', 'manager') ON CONFLICT DO NOTHING;
    `);

    await queryRunner.query(`
      INSERT INTO role_permissions (role_id, permission_id)
      SELECT r.id, p.id
      FROM roles r, permissions p
      WHERE p.resource = 'sla' AND p.action IN ('read')
        AND r.name IN ('technician', 'viewer') ON CONFLICT DO NOTHING;
    `);

    // Grant change management permissions
    await queryRunner.query(`
      INSERT INTO role_permissions (role_id, permission_id)
      SELECT r.id, p.id
      FROM roles r, permissions p
      WHERE p.resource = 'changes'
        AND r.name IN ('admin', 'manager', 'technician') ON CONFLICT DO NOTHING;
    `);

    await queryRunner.query(`
      INSERT INTO role_permissions (role_id, permission_id)
      SELECT r.id, p.id
      FROM roles r, permissions p
      WHERE p.resource = 'changes' AND p.action = 'read'
        AND r.name IN ('viewer') ON CONFLICT DO NOTHING;
    `);

    // Grant catalog permissions
    await queryRunner.query(`
      INSERT INTO role_permissions (role_id, permission_id)
      SELECT r.id, p.id
      FROM roles r, permissions p
      WHERE p.resource = 'catalog'
        AND r.name IN ('admin', 'manager') ON CONFLICT DO NOTHING;
    `);

    await queryRunner.query(`
      INSERT INTO role_permissions (role_id, permission_id)
      SELECT r.id, p.id
      FROM roles r, permissions p
      WHERE p.resource = 'catalog' AND p.action = 'read'
        AND r.name IN ('technician', 'requester', 'viewer') ON CONFLICT DO NOTHING;
    `);

    await queryRunner.query(`
      INSERT INTO role_permissions (role_id, permission_id)
      SELECT r.id, p.id
      FROM roles r, permissions p
      WHERE p.resource = 'service_requests'
        AND r.name IN ('admin', 'manager', 'technician', 'requester') ON CONFLICT DO NOTHING;
    `);

    await queryRunner.query(`
      INSERT INTO role_permissions (role_id, permission_id)
      SELECT r.id, p.id
      FROM roles r, permissions p
      WHERE p.resource = 'service_requests' AND p.action IN ('read', 'approve', 'fulfill')
        AND r.name IN ('admin', 'manager', 'technician') ON CONFLICT DO NOTHING;
    `);

    await queryRunner.query(`
      INSERT INTO role_permissions (role_id, permission_id)
      SELECT r.id, p.id
      FROM roles r, permissions p
      WHERE p.resource = 'service_requests' AND p.action = 'read'
        AND r.name IN ('viewer') ON CONFLICT DO NOTHING;
    `);

    // Grant analytics permissions
    await queryRunner.query(`
      INSERT INTO role_permissions (role_id, permission_id)
      SELECT r.id, p.id
      FROM roles r, permissions p
      WHERE p.resource = 'analytics'
        AND r.name IN ('admin', 'manager', 'viewer') ON CONFLICT DO NOTHING;
    `);

    await queryRunner.query(`
      INSERT INTO role_permissions (role_id, permission_id)
      SELECT r.id, p.id
      FROM roles r, permissions p
      WHERE p.resource = 'analytics' AND p.action = 'manage'
        AND r.name IN ('admin', 'manager') ON CONFLICT DO NOTHING;
    `);

    // Grant notification permissions
    await queryRunner.query(`
      INSERT INTO role_permissions (role_id, permission_id)
      SELECT r.id, p.id
      FROM roles r, permissions p
      WHERE p.resource = 'notifications'
        AND r.name IN ('admin', 'manager', 'technician', 'requester', 'viewer') ON CONFLICT DO NOTHING;
    `);

    await queryRunner.query(`
      INSERT INTO role_permissions (role_id, permission_id)
      SELECT r.id, p.id
      FROM roles r, permissions p
      WHERE p.resource = 'notifications' AND p.action IN ('send', 'manage')
        AND r.name IN ('admin', 'manager') ON CONFLICT DO NOTHING;
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS problem_incident_links;`);
    await queryRunner.query(`DROP TABLE IF EXISTS known_errors;`);
    await queryRunner.query(`DROP TABLE IF EXISTS problems;`);
    await queryRunner.query(`DROP TABLE IF EXISTS escalations;`);
    await queryRunner.query(`DROP TABLE IF EXISTS sla_breaches;`);
    await queryRunner.query(`DROP TABLE IF EXISTS sla_policies;`);
    await queryRunner.query(`DROP TABLE IF EXISTS ticket_audit;`);
    await queryRunner.query(`DROP TABLE IF EXISTS ticket_attachments;`);
    await queryRunner.query(`DROP TABLE IF EXISTS ticket_comments;`);
    await queryRunner.query(`DROP TABLE IF EXISTS tickets;`);
    await queryRunner.query(`DROP TABLE IF EXISTS ticket_priorities;`);
    await queryRunner.query(`DROP TABLE IF EXISTS ticket_categories;`);
    await queryRunner.query(`DROP TABLE IF EXISTS kb_feedback;`);
    await queryRunner.query(`DROP TABLE IF EXISTS kb_articles;`);
    await queryRunner.query(`DROP TABLE IF EXISTS kb_categories;`);
    await queryRunner.query(`DROP TABLE IF EXISTS service_requests;`);
    await queryRunner.query(`DROP TABLE IF EXISTS services;`);
    await queryRunner.query(`DROP TABLE IF EXISTS change_approvals;`);
    await queryRunner.query(`DROP TABLE IF EXISTS change_requests;`);
    await queryRunner.query(`DROP TABLE IF EXISTS custom_reports;`);
    await queryRunner.query(`DROP TABLE IF EXISTS agent_performance;`);
    await queryRunner.query(`DROP TABLE IF EXISTS dashboard_metrics;`);
    await queryRunner.query(`DROP TABLE IF EXISTS webhook_deliveries;`);
    await queryRunner.query(`DROP TABLE IF EXISTS webhook_endpoints;`);
    await queryRunner.query(`DROP TABLE IF EXISTS notification_preferences;`);
    await queryRunner.query(`DROP TABLE IF EXISTS notifications;`);
  }
}
