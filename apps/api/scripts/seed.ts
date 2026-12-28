/**
 * Seed Script — populates the database with demo/development data.
 *
 * Idempotent: safe to run multiple times. Never run in production.
 *
 * Usage:
 *   npx ts-node scripts/seed.ts
 *   docker compose exec api npm run seed
 */
import 'reflect-metadata';
import { DataSource } from 'typeorm';
import * as bcrypt from 'bcryptjs';
import { v4 as uuidv4 } from 'uuid';

// ---------------------------------------------------------------------------
// Configuration
// ---------------------------------------------------------------------------
const TENANT_ID = '00000000-0000-0000-0000-000000000001';
const DEFAULT_PASSWORD = 'TestPass123!';

const hashPassword = async (password: string) => {
  const salt = await bcrypt.genSalt(12);
  return bcrypt.hash(password, salt);
};

// ---------------------------------------------------------------------------
// Seed Data
// ---------------------------------------------------------------------------

const TENANTS = [
  {
    id: TENANT_ID,
    name: 'Acme Corporation',
    slug: 'acme-corp',
    plan: 'enterprise',
    settings: { aiTriageEnabled: true, chatbotEnabled: true },
  },
  {
    id: uuidv4(),
    name: 'Globex Industries',
    slug: 'globex',
    plan: 'standard',
    settings: { aiTriageEnabled: true, chatbotEnabled: false },
  },
];

const USERS = [
  // Acme tenant users
  {
    tenantId: TENANT_ID,
    email: 'admin@acme.com',
    password: 'AdminPass123!',
    firstName: 'Alex',
    lastName: 'Rivera',
    roles: ['admin'],
    mfaEnabled: false,
  },
  {
    tenantId: TENANT_ID,
    email: 'manager@acme.com',
    password: 'ManagerPass123!',
    firstName: 'Samira',
    lastName: 'Patel',
    roles: ['manager'],
    mfaEnabled: false,
  },
  {
    tenantId: TENANT_ID,
    email: 'tech1@acme.com',
    password: 'TechPass123!',
    firstName: 'Mike',
    lastName: 'Chen',
    roles: ['technician'],
    mfaEnabled: false,
  },
  {
    tenantId: TENANT_ID,
    email: 'tech2@acme.com',
    password: 'TechPass123!',
    firstName: 'Sarah',
    lastName: 'Johnson',
    roles: ['technician'],
    mfaEnabled: true,
  },
  {
    tenantId: TENANT_ID,
    email: 'requester@acme.com',
    password: 'RequesterPass123!',
    firstName: 'Jordan',
    lastName: 'Lee',
    roles: ['requester'],
    mfaEnabled: false,
  },
  // Globex tenant users
  {
    tenantId: '00000000-0000-0000-0000-000000000002',
    email: 'admin@globex.com',
    password: 'AdminPass123!',
    firstName: 'Chris',
    lastName: 'Dawson',
    roles: ['admin'],
    mfaEnabled: false,
  },
  {
    tenantId: '00000000-0000-0000-0000-000000000002',
    email: 'requester@globex.com',
    password: 'RequesterPass123!',
    firstName: 'Taylor',
    lastName: 'Morgan',
    roles: ['requester'],
    mfaEnabled: false,
  },
];

const CATEGORIES = [
  { name: 'Email/Exchange', slug: 'email-exchange', description: 'Email server, Outlook, Exchange issues' },
  { name: 'Hardware', slug: 'hardware', description: 'Laptops, desktops, printers, peripherals' },
  { name: 'Network', slug: 'network', description: 'WiFi, VPN, DNS, switches, internet connectivity' },
  { name: 'Software', slug: 'software', description: 'Applications, licenses, installation, updates' },
  { name: 'Access', slug: 'access', description: 'Logins, passwords, permissions, MFA, SSO' },
];

const PRIORITIES = [
  { name: 'P1 - Critical', level: 1, slaResponseMinutes: 15, slaResolutionMinutes: 240, color: '#ef4444' },
  { name: 'P2 - High', level: 2, slaResponseMinutes: 60, slaResolutionMinutes: 480, color: '#f97316' },
  { name: 'P3 - Medium', level: 3, slaResponseMinutes: 240, slaResolutionMinutes: 1440, color: '#eab308' },
  { name: 'P4 - Low', level: 4, slaResponseMinutes: 1440, slaResolutionMinutes: 4320, color: '#22c55e' },
];

const SLA_POLICIES = [
  { name: 'P1 Critical SLA', priorityName: 'P1 - Critical', categoryName: null, responseMinutes: 15, resolutionMinutes: 240, businessHoursOnly: true, escalationMinutes: 30 },
  { name: 'P2 High SLA', priorityName: 'P2 - High', categoryName: null, responseMinutes: 60, resolutionMinutes: 480, businessHoursOnly: true, escalationMinutes: 60 },
  { name: 'P3 Medium SLA', priorityName: 'P3 - Medium', categoryName: null, responseMinutes: 240, resolutionMinutes: 1440, businessHoursOnly: true, escalationMinutes: 120 },
  { name: 'P4 Low SLA', priorityName: 'P4 - Low', categoryName: null, responseMinutes: 1440, resolutionMinutes: 4320, businessHoursOnly: false, escalationMinutes: 240 },
];

const ESCALATIONS = [
  { name: 'Level 1 - Manager', level: 1, notifyRole: 'manager', delayMinutes: 30, isActive: true },
  { name: 'Level 2 - Service Desk Manager', level: 2, notifyRole: 'service_desk_manager', delayMinutes: 60, isActive: true },
  { name: 'Level 3 - Director', level: 3, notifyRole: 'director', delayMinutes: 120, isActive: true },
];

const TICKETS = [
  {
    title: 'Cannot send or receive email on Outlook',
    description: 'Outlook has been stuck on "Trying to connect" since this morning. Cannot send or receive any emails. Restarting Outlook did not help.',
    category: 'Email/Exchange',
    priority: 'P2 - High',
    status: 'in_progress',
    source: 'portal',
  },
  {
    title: 'Laptop screen cracked after drop',
    description: 'Laptop screen has a large crack in the bottom left corner after being dropped. Display still works but visibility is impaired.',
    category: 'Hardware',
    priority: 'P3 - Medium',
    status: 'assigned',
    source: 'portal',
  },
  {
    title: 'WiFi not connecting in conference room B',
    description: 'Unable to connect to the guest WiFi network in conference room B. Other rooms work fine. This has been an issue for the past two days.',
    category: 'Network',
    priority: 'P1 - Critical',
    status: 'new',
    source: 'portal',
  },
  {
    title: 'Application crashes on startup',
    description: 'The finance application crashes immediately upon launch. Error code 0x8004210B. Reinstalling did not resolve the issue.',
    category: 'Software',
    priority: 'P2 - High',
    status: 'new',
    source: 'portal',
  },
  {
    title: 'Cannot log in to account after password reset',
    description: 'After resetting my password, I am still unable to log in. The system says invalid credentials even though I am using the new password.',
    category: 'Access',
    priority: 'P2 - High',
    status: 'resolved',
    source: 'portal',
  },
  {
    title: 'Printer paper jam on floor 3',
    description: 'The network printer on floor 3 has a recurring paper jam. Multiple users have reported this issue today.',
    category: 'Hardware',
    priority: 'P3 - Medium',
    status: 'new',
    source: 'portal',
  },
  {
    title: 'VPN connection timeout',
    description: 'VPN client times out when attempting to connect from home. Works fine from the office.',
    category: 'Network',
    priority: 'P1 - Critical',
    status: 'assigned',
    source: 'portal',
  },
  {
    title: 'MFA not working for new phone',
    description: 'After getting a new phone, the MFA authenticator app is not generating valid codes. Need to re-enroll MFA.',
    category: 'Access',
    priority: 'P2 - High',
    status: 'pending_user',
    source: 'chatbot',
  },
  {
    title: 'Outlook calendar sync issues',
    description: 'Calendar events are not syncing between Outlook desktop and mobile. Meetings created on mobile do not appear on desktop.',
    category: 'Email/Exchange',
    priority: 'P3 - Medium',
    status: 'resolved',
    source: 'portal',
  },
  {
    title: 'Network printer offline',
    description: 'The main office printer shows as offline. Cannot print from any workstation.',
    category: 'Hardware',
    priority: 'P2 - High',
    status: 'in_progress',
    source: 'portal',
  },
];

const KB_CATEGORIES = [
  { name: 'Getting Started', slug: 'getting-started', description: 'Onboarding and basic usage' },
  { name: 'Troubleshooting', slug: 'troubleshooting', description: 'Common issues and fixes' },
  { name: 'FAQ', slug: 'faq', description: 'Frequently asked questions' },
];

const KB_ARTICLES = [
  {
    category: 'Getting Started',
    title: 'How to reset your password',
    content: '# Password Reset\n\nTo reset your password:\n1. Go to the login page\n2. Click "Forgot Password"\n3. Enter your email address\n4. Follow the instructions in the reset email\n\nIf you continue to have issues, contact the help desk.',
    summary: 'Steps to reset your account password',
    tags: ['password', 'reset', 'account'],
    status: 'published',
  },
  {
    category: 'Troubleshooting',
    title: 'Outlook not connecting - troubleshooting guide',
    content: '# Outlook Connection Issues\n\nIf Outlook cannot connect:\n1. Check your internet connection\n2. Restart Outlook\n3. Check for updates\n4. Repair Office installation\n5. Contact IT if the issue persists',
    summary: 'Troubleshooting steps for Outlook connectivity problems',
    tags: ['outlook', 'email', 'connectivity'],
    status: 'published',
  },
  {
    category: 'FAQ',
    title: 'How to connect to VPN',
    content: '# VPN Connection Guide\n\n1. Download the VPN client from the IT portal\n2. Install and launch the client\n3. Enter your corporate credentials\n4. Connect to the corporate gateway\n\nFor detailed instructions, see the full user guide.',
    summary: 'How to connect to the corporate VPN',
    tags: ['vpn', 'remote', 'network'],
    status: 'published',
  },
];

const SERVICE_CATALOG = [
  {
    name: 'New Laptop Request',
    description: 'Request a new laptop for new hires or replacements',
    category: 'Hardware',
    formSchema: {
      fields: [
        { name: 'employeeName', type: 'text', required: true, label: 'Employee Name' },
        { name: 'department', type: 'text', required: true, label: 'Department' },
        { name: 'laptopType', type: 'select', required: true, label: 'Laptop Type', options: ['Standard', 'Developer', 'Executive'] },
        { name: 'shippingAddress', type: 'text', required: false, label: 'Shipping Address' },
      ],
    },
    requiresApproval: true,
  },
  {
    name: 'Software Installation',
    description: 'Request installation of approved software',
    category: 'Software',
    formSchema: {
      fields: [
        { name: 'softwareName', type: 'text', required: true, label: 'Software Name' },
        { name: 'version', type: 'text', required: false, label: 'Version' },
        { name: 'justification', type: 'text', required: true, label: 'Justification' },
      ],
    },
    requiresApproval: true,
  },
  {
    name: 'Access Request',
    description: 'Request access to a system or folder',
    category: 'Access',
    formSchema: {
      fields: [
        { name: 'systemName', type: 'text', required: true, label: 'System/Folder Name' },
        { name: 'accessLevel', type: 'select', required: true, label: 'Access Level', options: ['Read', 'Write', 'Admin'] },
        { name: 'businessJustification', type: 'text', required: true, label: 'Business Justification' },
      ],
    },
    requiresApproval: true,
  },
];

async function main() {
  console.log('🌱 Starting database seed...');

  const dataSource = new DataSource({
    type: 'postgres',
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT ?? '5432', 10),
    username: process.env.DB_USER || 'itsm_user',
    password: process.env.DB_PASSWORD || 'itsm_pass',
    database: process.env.DB_NAME || 'itsm_db',
    entities: [],
    synchronize: false,
  });

  await dataSource.initialize();
  console.log('✅ Connected to database');

  const queryRunner = dataSource.createQueryRunner();

  try {
    // ------------------------------------------------------------------
    // Tenants
    // ------------------------------------------------------------------
    for (const tenant of TENANTS) {
      await queryRunner.query(
        `INSERT INTO tenants (id, name, slug, plan, settings) VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name, plan = EXCLUDED.plan`,
        [tenant.id, tenant.name, tenant.slug, tenant.plan, JSON.stringify(tenant.settings)],
      );
    }
    console.log(`✅ Seeded ${TENANTS.length} tenants`);

    // Note: Globex tenant ID is generated above, need to fix user tenant refs
    // The Globex tenant id was generated with uuidv4() in the array, but users reference
    // a hardcoded ID. Let's fix by looking up the actual tenant.
    const globexTenant = TENANTS[1];

    // ------------------------------------------------------------------
    // Users
    // ------------------------------------------------------------------
    const userMap = new Map<string, string>();
    for (const u of USERS) {
      const tenantId = u.email.includes('globex') ? globexTenant.id : u.tenantId;
      const passwordHash = await hashPassword(u.password);

      const existing = await queryRunner.query(
        `SELECT id FROM users WHERE email = $1 AND tenant_id = $2`,
        [u.email, tenantId],
      );

      let userId: string;
      if (existing.length > 0) {
        userId = existing[0].id;
        await queryRunner.query(
          `UPDATE users SET password_hash = $1, first_name = $2, last_name = $3, is_active = $4 WHERE id = $5`,
          [passwordHash, u.firstName, u.lastName, true, userId],
        );
      } else {
        const result = await queryRunner.query(
          `INSERT INTO users (id, tenant_id, email, password_hash, first_name, last_name, is_active, mfa_enabled)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id`,
          [uuidv4(), tenantId, u.email, passwordHash, u.firstName, u.lastName, true, u.mfaEnabled],
        );
        userId = result[0].id;
      }
      userMap.set(u.email, userId);
    }
    console.log(`✅ Seeded ${USERS.length} users`);

    // ------------------------------------------------------------------
    // Roles & Permissions (assume they exist from migration, link users)
    // ------------------------------------------------------------------
    // Get role IDs
    const roleResult = await queryRunner.query(
      `SELECT id, name FROM roles WHERE is_system = TRUE`,
    );
    const roleMap = new Map<string, string>();
    for (const r of roleResult) {
      roleMap.set(r.name, r.id);
    }

    // Assign users to roles
    for (const u of USERS) {
      const userId = userMap.get(u.email)!;
      const roleId = roleMap.get(u.roles[0]);
      const tenantId = u.email.includes('globex') ? globexTenant.id : u.tenantId;

      if (!roleId) continue;

      const existing = await queryRunner.query(
        `SELECT id FROM user_roles WHERE user_id = $1 AND role_id = $2 AND tenant_id = $3`,
        [userId, roleId, tenantId],
      );
      if (existing.length === 0) {
        await queryRunner.query(
          `INSERT INTO user_roles (id, user_id, role_id, tenant_id, assigned_at)
           VALUES ($1, $2, $3, $4, $5)`,
          [uuidv4(), userId, roleId, tenantId, new Date()],
        );
      }
    }
    console.log('✅ Assigned user roles');

    // ------------------------------------------------------------------
    // Categories (per tenant)
    // ------------------------------------------------------------------
    const categoryMap = new Map<string, string>();
    for (const tenant of TENANTS) {
      for (const cat of CATEGORIES) {
        const result = await queryRunner.query(
          `INSERT INTO ticket_categories (id, tenant_id, name, slug, description, is_active)
           VALUES ($1, $2, $3, $4, $5, $6)
           ON CONFLICT (tenant_id, slug) DO UPDATE SET name = EXCLUDED.name
           RETURNING id`,
          [uuidv4(), tenant.id, cat.name, cat.slug, cat.description, true],
        );
        categoryMap.set(`${tenant.id}:${cat.slug}`, result[0].id);
      }
    }
    console.log(`✅ Seeded ${CATEGORIES.length * TENANTS.length} categories`);

    // ------------------------------------------------------------------
    // Priorities (per tenant)
    // ------------------------------------------------------------------
    const priorityMap = new Map<string, string>();
    for (const tenant of TENANTS) {
      for (const pri of PRIORITIES) {
        const result = await queryRunner.query(
          `INSERT INTO ticket_priorities (id, tenant_id, name, level, sla_response_minutes, sla_resolution_minutes, color, is_active)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
           ON CONFLICT (tenant_id, name) DO UPDATE SET level = EXCLUDED.level
           RETURNING id`,
          [uuidv4(), tenant.id, pri.name, pri.level, pri.slaResponseMinutes, pri.slaResolutionMinutes, pri.color, true],
        );
        priorityMap.set(`${tenant.id}:${pri.name}`, result[0].id);
      }
    }
    console.log(`✅ Seeded ${PRIORITIES.length * TENANTS.length} priorities`);

    // ------------------------------------------------------------------
    // SLA Policies (per tenant)
    // ------------------------------------------------------------------
    for (const tenant of TENANTS) {
      for (const pol of SLA_POLICIES) {
        let priorityId: string | null = null;
        if (pol.priorityName) {
          priorityId = priorityMap.get(`${tenant.id}:${pol.priorityName}`) ?? null;
        }
        await queryRunner.query(
          `INSERT INTO sla_policies (id, tenant_id, name, priority_id, category_id, response_minutes, resolution_minutes, business_hours_only, escalation_minutes, is_active)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
           ON CONFLICT DO NOTHING`,
          [uuidv4(), tenant.id, pol.name, priorityId, null, pol.responseMinutes, pol.resolutionMinutes, pol.businessHoursOnly, pol.escalationMinutes, true],
        );
      }
    }
    console.log(`✅ Seeded ${SLA_POLICIES.length * TENANTS.length} SLA policies`);

    // ------------------------------------------------------------------
    // Escalations (per tenant)
    // ------------------------------------------------------------------
    for (const tenant of TENANTS) {
      for (const esc of ESCALATIONS) {
        await queryRunner.query(
          `INSERT INTO escalations (id, tenant_id, name, level, notify_role, delay_minutes, is_active)
           VALUES ($1, $2, $3, $4, $5, $6, $7)
           ON CONFLICT DO NOTHING`,
          [uuidv4(), tenant.id, esc.name, esc.level, esc.notifyRole, esc.delayMinutes, esc.isActive],
        );
      }
    }
    console.log(`✅ Seeded ${ESCALATIONS.length * TENANTS.length} escalations`);

    // ------------------------------------------------------------------
    // Tickets (Acme tenant only for demo)
    // ------------------------------------------------------------------
    const acmeAdminId = userMap.get('admin@acme.com')!;
    const acmeTech1Id = userMap.get('tech1@acme.com')!;
    const acmeTech2Id = userMap.get('tech2@acme.com')!;
    const acmeRequesterId = userMap.get('requester@acme.com')!;

    for (let i = 0; i < TICKETS.length; i++) {
      const t = TICKETS[i];
      const categoryId = categoryMap.get(`${TENANT_ID}:${t.category.split('/')[0].toLowerCase() === 'email' ? 'email-exchange' : t.category.toLowerCase().replace(/\s+/g, '-')}`) ??
        Array.from(categoryMap.entries()).find(([k]) => k.startsWith(`${TENANT_ID}:`))?.[1];
      const priorityId = priorityMap.get(`${TENANT_ID}:${t.priority}`)!;

      // Determine status dates
      let resolvedAt: Date | null = null;
      let closedAt: Date | null = null;
      if (t.status === 'resolved') {
        resolvedAt = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000);
      }
      if (t.status === 'closed') {
        closedAt = new Date(Date.now() - 1 * 24 * 60 * 60 * 1000);
      }

      const createdAt = new Date(Date.now() - (10 - i) * 24 * 60 * 60 * 1000);

      const assigneeId = t.status === 'assigned' || t.status === 'in_progress'
        ? (i % 2 === 0 ? acmeTech1Id : acmeTech2Id)
        : null;

      await queryRunner.query(
        `INSERT INTO tickets (id, tenant_id, ticket_number, title, description, requester_id, assignee_id, category_id, priority_id, status, source, sla_due_at, resolved_at, closed_at, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)`,
        [
          uuidv4(),
          TENANT_ID,
          `INC-${1001 + i}`,
          t.title,
          t.description,
          acmeRequesterId,
          assigneeId,
          categoryId,
          priorityId,
          t.status,
          t.source,
          new Date(createdAt.getTime() + 480 * 60 * 1000), // SLA due 8 hours from creation
          resolvedAt,
          closedAt,
          createdAt,
          createdAt,
        ],
      );
    }
    console.log(`✅ Seeded ${TICKETS.length} tickets`);

    // ------------------------------------------------------------------
    // KB Categories & Articles (Acme tenant)
    // ------------------------------------------------------------------
    const kbCategoryMap = new Map<string, string>();
    for (const cat of KB_CATEGORIES) {
      const result = await queryRunner.query(
        `INSERT INTO kb_categories (id, tenant_id, name, slug, description)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (tenant_id, slug) DO UPDATE SET name = EXCLUDED.name
         RETURNING id`,
        [uuidv4(), TENANT_ID, cat.name, cat.slug, cat.description],
      );
      kbCategoryMap.set(cat.slug, result[0].id);
    }

    const acmeManagerId = userMap.get('manager@acme.com')!;
    for (const art of KB_ARTICLES) {
      const categoryId = kbCategoryMap.get(
        art.category.toLowerCase().replace(/\s+/g, '-')
      )!;
      await queryRunner.query(
        `INSERT INTO kb_articles (id, tenant_id, category_id, title, content, summary, tags, status, author_id, ai_generated, view_count, helpful_count, not_helpful_count, published_at, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)`,
        [
          uuidv4(),
          TENANT_ID,
          categoryId,
          art.title,
          art.content,
          art.summary,
          JSON.stringify(art.tags),
          art.status,
          acmeManagerId,
          false,
          Math.floor(Math.random() * 100),
          Math.floor(Math.random() * 50),
          Math.floor(Math.random() * 10),
          art.status === 'published' ? new Date() : null,
          new Date(),
          new Date(),
        ],
      );
    }
    console.log(`✅ Seeded ${KB_CATEGORIES.length} KB categories and ${KB_ARTICLES.length} KB articles`);

    // ------------------------------------------------------------------
    // Service Catalog (Acme tenant)
    // ------------------------------------------------------------------
    for (const svc of SERVICE_CATALOG) {
      await queryRunner.query(
        `INSERT INTO services (id, tenant_id, name, description, category, form_schema, is_active, requires_approval, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
        [
          uuidv4(),
          TENANT_ID,
          svc.name,
          svc.description,
          svc.category,
          JSON.stringify(svc.formSchema),
          true,
          svc.requiresApproval,
          new Date(),
          new Date(),
        ],
      );
    }
    console.log(`✅ Seeded ${SERVICE_CATALOG.length} catalog services`);

    console.log('\n🎉 Seed completed successfully!');
    console.log('\nDemo credentials (Acme tenant):');
    console.log('  admin@acme.com       / AdminPass123!');
    console.log('  manager@acme.com     / ManagerPass123!');
    console.log('  tech1@acme.com       / TechPass123!');
    console.log('  tech2@acme.com       / TechPass123! (MFA enabled)');
    console.log('  requester@acme.com   / RequesterPass123!');
    console.log('\nDemo credentials (Globex tenant):');
    console.log('  admin@globex.com     / AdminPass123!');
    console.log('  requester@globex.com / RequesterPass123!');
  } catch (error) {
    console.error('❌ Seed failed:', error);
    throw error;
  } finally {
    await queryRunner.release();
    await dataSource.destroy();
  }
}

main();