# Database Design — Enterprise AI-Powered ITSM Platform

## 1. Design Principles

- **Normalized to 3NF** for transactional data (tickets, users, SLAs)
- **JSONB** for flexible, semi-structured data (AI suggestions, form dynamic fields, audit diffs)
- **Composite + covering indexes** for common query patterns (list tickets by status+assignee, SLA breaches)
- **Soft deletes** (`deleted_at`) for auditability; hard deletes only via GDPR erasure
- **Tenant isolation:** `tenant_id` on every transactional table; RLS (Row Level Security) enforced at DB level
- **Audit:** `created_at`, `created_by`, `updated_at`, `updated_by` on all tables; separate `audit_logs` table
- **Migrations:** Versioned, rollback-capable, tested in CI

## 2. Entity-Relationship Overview

```
users (1) ──< roles (M:1 through user_roles )
users (1) ──< tickets (created_by)
users (1) ──< tickets (assignee_id)
roles (1) ──< permissions (M:M through role_permissions)

tenants (1) ──< users (M:1)
tenants (1) ──< tickets (M:1)
tenants (1) ──< sla_policies (M:1)

sla_policies (1) ──< tickets (M:1)
ticket_categories (1) ──< tickets (M:1)
ticket_priorities (1) ──< tickets (M:1)

tickets (1) ──< ticket_comments (1:M)
tickets (1) ──< ticket_attachments (1:M)
tickets (1) ──< ticket_audit (1:M)
tickets (1) ──< problems (1:M)       (linked incidents)
tickets (1) ──< change_requests (1:M)

problems (1) ──< known_errors (1:1)

services (1) ──< service_requests (1:M)
service_requests (1) ──< tickets (1:1)

kb_articles (1) ──< kb_feedback (1:M)
kb_articles (1) ──< kb_categories (M:1)
```

## 3. Core Schema (PostgreSQL)

### 3.1 Tenants & Users

```sql
-- Tenants (multi-tenant data isolation)
CREATE TABLE tenants (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(255) NOT NULL,
    slug VARCHAR(100) UNIQUE NOT NULL,
    plan VARCHAR(50) DEFAULT 'standard',
    settings JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    deleted_at TIMESTAMPTZ
);

-- Users
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255),            -- NULL for SSO-only users
    first_name VARCHAR(100),
    last_name VARCHAR(100),
    phone VARCHAR(50),
    avatar_url TEXT,
    is_verified BOOLEAN DEFAULT FALSE,
    is_active BOOLEAN DEFAULT TRUE,
    mfa_enabled BOOLEAN DEFAULT FALSE,
    mfa_secret TEXT,                        -- encrypted at rest
    sso_provider VARCHAR(50),               -- 'saml' | 'oidc' | null
    sso_subject_id VARCHAR(255),
    last_login_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    deleted_at TIMESTAMPTZ,
    CONSTRAINT users_tenant_email UNIQUE (tenant_id, email)
);

-- User sessions (Redis primary, PG fallback for audit)
CREATE TABLE sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    refresh_token_hash VARCHAR(255) NOT NULL,
    user_agent TEXT,
    ip_address INET,
    expires_at TIMESTAMPTZ NOT NULL,
    revoked_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW()
);
```

### 3.2 RBAC

```sql
CREATE TABLE roles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID REFERENCES tenants(id),   -- NULL = system role
    name VARCHAR(100) NOT NULL,              -- 'admin', 'manager', 'technician', 'requester', 'viewer'
    description TEXT,
    is_system BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE permissions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    resource VARCHAR(100) NOT NULL,          -- 'tickets', 'users', 'sla', 'kb'
    action VARCHAR(50) NOT NULL,             -- 'create', 'read', 'update', 'delete', 'assign', 'approve'
    UNIQUE (resource, action)
);

CREATE TABLE role_permissions (
    role_id UUID REFERENCES roles(id) ON DELETE CASCADE,
    permission_id UUID REFERENCES permissions(id) ON DELETE CASCADE,
    PRIMARY KEY (role_id, permission_id)
);

CREATE TABLE user_roles (
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    role_id UUID REFERENCES roles(id) ON DELETE CASCADE,
    tenant_id UUID REFERENCES tenants(id),
    assigned_at TIMESTAMPTZ DEFAULT NOW(),
    assigned_by UUID REFERENCES users(id),
    PRIMARY KEY (user_id, role_id, tenant_id)
);
```

### 3.3 Incident Management

```sql
CREATE TABLE ticket_categories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID REFERENCES tenants(id),
    name VARCHAR(100) NOT NULL,
    slug VARCHAR(100) NOT NULL,
    description TEXT,
    ai_vector JSONB,                        -- for AI categorization matching
    sort_order INT DEFAULT 0,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE ticket_priorities (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID REFERENCES tenants(id),
    name VARCHAR(50) NOT NULL,              -- 'P1 - Critical', 'P2 - High', ...
    level INT NOT NULL,                     -- 1 = highest
    sla_response_minutes INT,
    sla_resolution_minutes INT,
    color VARCHAR(10),
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE tickets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    ticket_number VARCHAR(50) NOT NULL,     -- 'INC-1001' (unique per tenant)
    title VARCHAR(500) NOT NULL,
    description TEXT,
    requester_id UUID NOT NULL REFERENCES users(id),
    assignee_id UUID REFERENCES users(id),
    category_id UUID REFERENCES ticket_categories(id),
    priority_id UUID REFERENCES ticket_priorities(id),
    status VARCHAR(50) NOT NULL DEFAULT 'new',   -- new, assigned, in_progress, pending_user, resolved, closed, reopened
    source VARCHAR(50) DEFAULT 'portal',    -- portal, email, chatbot, api, phone
    sla_due_at TIMESTAMPTZ,
    sla_breached_at TIMESTAMPTZ,
    sla_paused_at TIMESTAMPTZ,
    sla_paused_duration_minutes INT DEFAULT 0,
    ai_suggested_category_id UUID,
    ai_suggested_priority_id UUID,
    ai_suggested_assignee_id UUID,
    ai_confidence JSONB DEFAULT '{}',       -- {category: 0.9, priority: 0.8, assignee: 0.7}
    ai_requires_confirmation BOOLEAN DEFAULT TRUE,
    related_problem_id UUID REFERENCES problems(id),
    related_change_id UUID REFERENCES change_requests(id),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    resolved_at TIMESTAMPTZ,
    closed_at TIMESTAMPTZ,
    deleted_at TIMESTAMPTZ,
    CONSTRAINT tickets_number_tenant UNIQUE (tenant_id, ticket_number)
);

CREATE TABLE ticket_comments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    ticket_id UUID NOT NULL REFERENCES tickets(id) ON DELETE CASCADE,
    author_id UUID NOT NULL REFERENCES users(id),
    body TEXT NOT NULL,
    is_internal BOOLEAN DEFAULT FALSE,      -- true = agent-only note
    parent_id UUID REFERENCES ticket_comments(id),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE ticket_attachments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    ticket_id UUID NOT NULL REFERENCES tickets(id) ON DELETE CASCADE,
    uploader_id UUID NOT NULL REFERENCES users(id),
    filename VARCHAR(500) NOT NULL,
    original_filename VARCHAR(500) NOT NULL,
    mime_type VARCHAR(100),
    size_bytes BIGINT,
    storage_path TEXT NOT NULL,             -- MinIO/S3 key
    virus_scan_status VARCHAR(50) DEFAULT 'pending', -- pending, clean, infected
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Immutable audit of ticket field changes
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
```

### 3.4 Problem Management

```sql
CREATE TABLE problems (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    title VARCHAR(500) NOT NULL,
    description TEXT,
    root_cause TEXT,
    workaround TEXT,
    status VARCHAR(50) DEFAULT 'open',      -- open, investigating, known_error, closed
    severity VARCHAR(50),
    created_by UUID REFERENCES users(id),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    closed_at TIMESTAMPTZ
);

CREATE TABLE known_errors (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    problem_id UUID UNIQUE REFERENCES problems(id) ON DELETE CASCADE,
    error_summary TEXT NOT NULL,
    kb_article_id UUID REFERENCES kb_articles(id),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Many-to-Many: incidents linked to problems
CREATE TABLE incident_problem_links (
    incident_id UUID REFERENCES tickets(id) ON DELETE CASCADE,
    problem_id UUID REFERENCES problems(id) ON DELETE CASCADE,
    linked_at TIMESTAMPTZ DEFAULT NOW(),
    linked_by UUID REFERENCES users(id),
    PRIMARY KEY (incident_id, problem_id)
);
```

### 3.5 Change Management

```sql
CREATE TABLE change_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    change_number VARCHAR(50) NOT NULL,     -- 'CHG-2001'
    title VARCHAR(500) NOT NULL,
    description TEXT,
    type VARCHAR(50) DEFAULT 'normal',      -- standard, normal, emergency
    risk VARCHAR(50) DEFAULT 'medium',      -- low, medium, high, critical
    impact VARCHAR(50) DEFAULT 'medium',
    rollback_plan TEXT,
    planned_start TIMESTAMPTZ,
    planned_end TIMESTAMPTZ,
    actual_start TIMESTAMPTZ,
    actual_end TIMESTAMPTZ,
    status VARCHAR(50) DEFAULT 'draft',     -- draft, submitted, approved, rejected, implemented, closed, failed
    requested_by UUID REFERENCES users(id),
    change_manager_id UUID REFERENCES users(id),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE change_approvals (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    change_request_id UUID REFERENCES change_requests(id) ON DELETE CASCADE,
    approver_id UUID REFERENCES users(id),
    decision VARCHAR(20),                   -- approved, rejected, abstained
    comments TEXT,
    decided_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW()
);
```

### 3.6 Service Catalog

```sql
CREATE TABLE services (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    name VARCHAR(200) NOT NULL,
    description TEXT,
    category VARCHAR(100),
    fulfillment_group VARCHAR(200),
    cost_center VARCHAR(100),
    form_schema JSONB DEFAULT '{}',         -- dynamic form fields
    is_active BOOLEAN DEFAULT TRUE,
    requires_approval BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE service_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    service_id UUID REFERENCES services(id),
    requester_id UUID REFERENCES users(id),
    form_data JSONB DEFAULT '{}',           -- submitted form values
    status VARCHAR(50) DEFAULT 'submitted', -- submitted, approved, in_fulfillment, completed, cancelled
    linked_ticket_id UUID REFERENCES tickets(id),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);
```

### 3.7 SLA Management

```sql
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
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE sla_breaches (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    ticket_id UUID REFERENCES tickets(id) ON DELETE CASCADE,
    policy_id UUID REFERENCES sla_policies(id),
    breach_type VARCHAR(50),                -- response, resolution
    breached_at TIMESTAMPTZ DEFAULT NOW(),
    escalated BOOLEAN DEFAULT FALSE,
    escalated_at TIMESTAMPTZ
);

CREATE TABLE escalations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    name VARCHAR(200),
    level INT NOT NULL,                     -- 1 = first escalation
    notify_role VARCHAR(100),               -- 'manager', 'service_desk_manager'
    delay_minutes INT NOT NULL,
    is_active BOOLEAN DEFAULT TRUE
);
```

### 3.8 Knowledge Base

```sql
CREATE TABLE kb_categories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID REFERENCES tenants(id),
    name VARCHAR(200) NOT NULL,
    slug VARCHAR(100) NOT NULL,
    parent_id UUID REFERENCES kb_categories(id)
);

CREATE TABLE kb_articles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    category_id UUID REFERENCES kb_categories(id),
    title VARCHAR(500) NOT NULL,
    content TEXT NOT NULL,
    summary TEXT,
    tags JSONB DEFAULT '[]',
    status VARCHAR(50) DEFAULT 'draft',     -- draft, published, archived
    author_id UUID REFERENCES users(id),
    ai_generated BOOLEAN DEFAULT FALSE,
    ai_source_ticket_id UUID REFERENCES tickets(id),
    view_count INT DEFAULT 0,
    helpful_count INT DEFAULT 0,
    not_helpful_count INT DEFAULT 0,
    published_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE kb_feedback (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    article_id UUID REFERENCES kb_articles(id) ON DELETE CASCADE,
    user_id UUID REFERENCES users(id),
    helpful BOOLEAN NOT NULL,
    comment TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);
```

### 3.9 Audit Log (System-wide)

```sql
CREATE TABLE audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID REFERENCES tenants(id),
    user_id UUID REFERENCES users(id),
    action VARCHAR(100) NOT NULL,           -- 'ticket.create', 'user.login', 'role.assign'
    entity_type VARCHAR(100),
    entity_id UUID,
    metadata JSONB DEFAULT '{}',
    ip_address INET,
    user_agent TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);
```

## 4. Indexes (Performance)

```sql
-- Tickets: most common queries
CREATE INDEX idx_tickets_tenant_status ON tickets(tenant_id, status);
CREATE INDEX idx_tickets_tenant_assignee ON tickets(tenant_id, assignee_id) WHERE assignee_id IS NOT NULL;
CREATE INDEX idx_tickets_tenant_created ON tickets(tenant_id, created_at DESC);
CREATE INDEX idx_tickets_sla_due ON tickets(sla_due_at) WHERE sla_breached_at IS NULL;
CREATE INDEX idx_tickets_number ON tickets(ticket_number);

-- Comments & attachments
CREATE INDEX idx_ticket_comments_ticket ON ticket_comments(ticket_id, created_at);
CREATE INDEX idx_ticket_attachments_ticket ON ticket_attachments(ticket_id);

-- Audit
CREATE INDEX idx_ticket_audit_ticket ON ticket_audit(ticket_id, changed_at);
CREATE INDEX idx_audit_logs_tenant_created ON audit_logs(tenant_id, created_at DESC);

-- RBAC
CREATE INDEX idx_user_roles_user_tenant ON user_roles(user_id, tenant_id);
CREATE INDEX idx_role_permissions_role ON role_permissions(role_id);

-- SLA
CREATE INDEX idx_sla_breaches_unresolved ON sla_breaches(ticket_id) WHERE escalated = FALSE;

-- Full-text search on tickets (PostgreSQL)
CREATE INDEX idx_tickets_search ON tickets USING gin(to_tsvector('english', title || ' ' || coalesce(description, '')));

-- Tenant isolation enforcement (RLS policies applied on top)
```

## 5. Row Level Security (Multi-Tenant)

```sql
ALTER TABLE tickets ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation_tickets ON tickets
    USING (tenant_id = current_setting('app.current_tenant_id', true)::UUID);
-- Applied to all tenant-scoped tables; set via SET LOCAL in each request
```

## 6. Migrations Strategy

- Tool: TypeORM migrations or Prisma migrations
- Location: `apps/api/src/database/migrations/`
- Naming: `YYYYMMDDHHMMSS_descriptive_name.ts`
- Each migration has `up` and `down`
- Migration runner in CI before deploy; rollback tested in staging

## 7. Seed Data (Dev/Staging)

- 5 ticket categories (Email, Hardware, Network, Software, Access)
- 4 priorities (P1 Critical, P2 High, P3 Medium, P4 Low)
- 5 roles + 20+ permissions
- Default SLA policies per priority
- Sample users: admin, manager, 3 technicians, 2 requesters
- 100 sample tickets with mixed statuses (for load/dev testing)

**Seed is idempotent and never run in production.**

---

**Approver:** ___________________  **Date:** __________
