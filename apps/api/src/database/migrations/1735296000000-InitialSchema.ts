import { MigrationInterface, QueryRunner } from 'typeorm';

export class InitialSchema1735296000000 implements MigrationInterface {
  name = 'InitialSchema1735296000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Enable pgcrypto extension for gen_random_uuid()
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS pgcrypto;`);

    // Tenants
    await queryRunner.query(`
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
    `);

    // Users
    await queryRunner.query(`
      CREATE TABLE users (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        tenant_id UUID NOT NULL REFERENCES tenants(id),
        email VARCHAR(255) NOT NULL,
        password_hash VARCHAR(255),
        first_name VARCHAR(100) NOT NULL,
        last_name VARCHAR(100) NOT NULL,
        phone VARCHAR(50),
        is_verified BOOLEAN DEFAULT FALSE,
        is_active BOOLEAN DEFAULT TRUE,
        mfa_enabled BOOLEAN DEFAULT FALSE,
        mfa_secret VARCHAR(255),
        sso_provider VARCHAR(50),
        sso_subject_id VARCHAR(255),
        last_login_at TIMESTAMPTZ,
        failed_login_attempts INT DEFAULT 0,
        locked_until TIMESTAMPTZ,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW(),
        deleted_at TIMESTAMPTZ,
        CONSTRAINT users_tenant_email UNIQUE (tenant_id, email)
      );
    `);

    // Roles
    await queryRunner.query(`
      CREATE TABLE roles (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        tenant_id UUID REFERENCES tenants(id),
        name VARCHAR(100) NOT NULL,
        description TEXT,
        is_system BOOLEAN DEFAULT FALSE,
        is_active BOOLEAN DEFAULT TRUE,
        created_at TIMESTAMPTZ DEFAULT NOW()
      );
    `);

    // Permissions
    await queryRunner.query(`
      CREATE TABLE permissions (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        resource VARCHAR(100) NOT NULL,
        action VARCHAR(50) NOT NULL,
        description TEXT,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        CONSTRAINT permissions_resource_action_unique UNIQUE (resource, action)
      );
    `);

    // UserRoles
    await queryRunner.query(`
      CREATE TABLE user_roles (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        role_id UUID NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
        tenant_id UUID NOT NULL REFERENCES tenants(id),
        assigned_at TIMESTAMPTZ DEFAULT NOW(),
        assigned_by UUID REFERENCES users(id),
        CONSTRAINT user_roles_unique UNIQUE (user_id, role_id, tenant_id)
      );
    `);

    // RolePermissions
    await queryRunner.query(`
      CREATE TABLE role_permissions (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        role_id UUID NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
        permission_id UUID NOT NULL REFERENCES permissions(id) ON DELETE CASCADE,
        CONSTRAINT role_permissions_unique UNIQUE (role_id, permission_id)
      );
    `);

    // Sessions
    await queryRunner.query(`
      CREATE TABLE sessions (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        refresh_token_hash VARCHAR(500) NOT NULL,
        user_agent TEXT,
        ip_address VARCHAR(45),
        expires_at TIMESTAMPTZ NOT NULL,
        revoked_at TIMESTAMPTZ,
        created_at TIMESTAMPTZ DEFAULT NOW()
      );
    `);

    // Audit logs
    await queryRunner.query(`
      CREATE TABLE audit_logs (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        tenant_id UUID REFERENCES tenants(id),
        user_id UUID REFERENCES users(id),
        action VARCHAR(100) NOT NULL,
        entity_type VARCHAR(100),
        entity_id UUID,
        metadata JSONB DEFAULT '{}',
        ip_address INET,
        user_agent TEXT,
        created_at TIMESTAMPTZ DEFAULT NOW()
      );
    `);

    // Default tenant
    await queryRunner.query(`
      INSERT INTO tenants (id, name, slug, plan) VALUES
      ('00000000-0000-0000-0000-000000000001', 'Default Tenant', 'default', 'standard');
    `);

    // Default system roles
    await queryRunner.query(`
      INSERT INTO roles (id, tenant_id, name, description, is_system) VALUES
      ('11111111-1111-1111-1111-111111111111', NULL, 'admin', 'Full system access', TRUE),
      ('22222222-2222-2222-2222-222222222222', NULL, 'manager', 'Service desk management', TRUE),
      ('33333333-3333-3333-3333-333333333333', NULL, 'technician', 'Ticket resolution', TRUE),
      ('44444444-4444-4444-4444-444444444444', NULL, 'requester', 'End user / ticket requester', TRUE),
      ('55555555-5555-5555-5555-555555555555', NULL, 'viewer', 'Read-only access', TRUE);
    `);

    // Default system permissions
    await queryRunner.query(`
      INSERT INTO permissions (resource, action, description) VALUES
      ('tickets', 'create', 'Create incident tickets'),
      ('tickets', 'read', 'View tickets'),
      ('tickets', 'update', 'Update ticket fields'),
      ('tickets', 'delete', 'Delete tickets'),
      ('tickets', 'assign', 'Assign tickets to agents'),
      ('users', 'manage', 'Create and manage users'),
      ('users', 'read', 'View user profiles'),
      ('roles', 'manage', 'Manage roles and permissions'),
      ('sla', 'configure', 'Configure SLA policies'),
      ('kb', 'publish', 'Publish knowledge base articles'),
      ('analytics', 'read', 'View analytics and reports'),
      ('audit', 'read', 'View audit logs'),
      ('problems', 'create', 'Create problem records'),
      ('problems', 'read', 'View problems'),
      ('problems', 'update', 'Update problem records'),
      ('changes', 'create', 'Create change requests'),
      ('changes', 'read', 'View changes'),
      ('changes', 'update', 'Update change requests'),
      ('changes', 'approve', 'Approve or reject changes'),
      ('catalog', 'manage', 'Manage service catalog'),
      ('catalog', 'read', 'View service catalog'),
      ('service_requests', 'create', 'Submit service requests'),
      ('service_requests', 'read', 'View service requests'),
      ('service_requests', 'approve', 'Approve or reject service requests'),
      ('service_requests', 'fulfill', 'Fulfill service requests'),
      ('kb', 'manage', 'Manage knowledge base'),
      ('kb', 'read', 'View knowledge base'),
      ('analytics', 'read', 'View analytics and reports'),
      ('analytics', 'manage', 'Manage analytics and reports'),
      ('notifications', 'read', 'View notifications'),
      ('notifications', 'send', 'Send notifications'),
      ('notifications', 'manage', 'Manage notification settings and webhooks');
    `);

    // Admin role gets all permissions
    await queryRunner.query(`
      INSERT INTO role_permissions (role_id, permission_id)
      SELECT '11111111-1111-1111-1111-111111111111', id FROM permissions;
    `);

    // Requester role gets limited permissions
    await queryRunner.query(`
      INSERT INTO role_permissions (role_id, permission_id)
      SELECT '44444444-4444-4444-4444-444444444444', id FROM permissions
      WHERE (resource = 'tickets' AND action IN ('create', 'read'))
         OR (resource = 'users' AND action = 'read')
         OR (resource = 'kb' AND action = 'read');
    `);

    // Technician role
    await queryRunner.query(`
      INSERT INTO role_permissions (role_id, permission_id)
      SELECT '33333333-3333-3333-3333-333333333333', id FROM permissions
      WHERE (resource = 'tickets' AND action IN ('create', 'read', 'update', 'assign'))
         OR (resource = 'kb' AND action IN ('read', 'publish'))
         OR (resource = 'users' AND action = 'read');
    `);

    // Manager role
    await queryRunner.query(`
      INSERT INTO role_permissions (role_id, permission_id)
      SELECT '22222222-2222-2222-2222-222222222222', id FROM permissions
      WHERE resource != 'audit' AND resource != 'roles';
    `);

    // Viewer role - read only
    await queryRunner.query(`
      INSERT INTO role_permissions (role_id, permission_id)
      SELECT '55555555-5555-5555-5555-555555555555', id FROM permissions
      WHERE action = 'read';
    `);

    // Indexes for performance
    await queryRunner.query(`
      CREATE INDEX idx_users_email ON users(email);
      CREATE INDEX idx_users_tenant_id ON users(tenant_id);
      CREATE INDEX idx_sessions_user_id ON sessions(user_id);
      CREATE INDEX idx_sessions_expires_at ON sessions(expires_at);
      CREATE INDEX idx_audit_logs_tenant_created ON audit_logs(tenant_id, created_at DESC);
      CREATE INDEX idx_user_roles_user_tenant ON user_roles(user_id, tenant_id);
      CREATE INDEX idx_role_permissions_role ON role_permissions(role_id);
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP EXTENSION IF EXISTS pgcrypto;`);
    await queryRunner.query(`DROP TABLE IF EXISTS audit_logs;`);
    await queryRunner.query(`DROP TABLE IF EXISTS sessions;`);
    await queryRunner.query(`DROP TABLE IF EXISTS role_permissions;`);
    await queryRunner.query(`DROP TABLE IF EXISTS user_roles;`);
    await queryRunner.query(`DROP TABLE IF EXISTS permissions;`);
    await queryRunner.query(`DROP TABLE IF EXISTS roles;`);
    await queryRunner.query(`DROP TABLE IF EXISTS users;`);
    await queryRunner.query(`DROP TABLE IF EXISTS tenants;`);
  }
}
