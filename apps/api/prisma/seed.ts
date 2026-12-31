/* eslint-disable no-console */
/**
 * ResolveIQ demo seed — creates a coherent "Acme Corporation" dataset so every
 * module, chart, AI feature and workflow is demonstrable on first run.
 *
 * Run: npm run db:seed -w @resolveiq/api   (or: npx ts-node --transpile-only prisma/seed.ts)
 * All seeded accounts share the password: Resolve@123
 */
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import path from 'path';

// Always seed the same absolute SQLite file the running API uses, independent of cwd.
const dbFile = path.join(__dirname, 'resolveiq.db').replace(/\\/g, '/');
const prisma = new PrismaClient({
  datasources: { db: { url: process.env.DATABASE_URL?.startsWith('postgres') ? process.env.DATABASE_URL : `file:${dbFile}` } },
});

const PASSWORD = 'Resolve@123';
const H = 3600 * 1000;
const D = 24 * H;
const now = Date.now();
const ago = (ms: number) => new Date(now - ms);
const ahead = (ms: number) => new Date(now + ms);
const j = (v: unknown) => JSON.stringify(v);

async function main() {
  console.log('🌱 Seeding ResolveIQ demo data...');

  // ---- Clear all tables (scalar schema => no FK constraints) --------------
  const delegates = Object.keys(prisma).filter(
    (k) => !k.startsWith('$') && !k.startsWith('_') && typeof (prisma as any)[k]?.deleteMany === 'function',
  );
  for (const name of delegates) {
    try {
      await (prisma as any)[name].deleteMany();
    } catch {
      /* ignore */
    }
  }

  const passwordHash = await bcrypt.hash(PASSWORD, 10);

  // ---- Tenant --------------------------------------------------------------
  await prisma.tenant.create({
    data: { id: 'tenant-default', name: 'Acme Corporation', slug: 'acme', plan: 'enterprise', status: 'ACTIVE' },
  });

  // ---- Departments & teams -------------------------------------------------
  await prisma.department.createMany({
    data: [
      { id: 'dep-it', tenantId: 'tenant-default', name: 'IT Services', description: 'Corporate IT service desk & operations' },
      { id: 'dep-eng', tenantId: 'tenant-default', name: 'Engineering', description: 'Product & platform engineering' },
      { id: 'dep-hr', tenantId: 'tenant-default', name: 'Human Resources' },
      { id: 'dep-fin', tenantId: 'tenant-default', name: 'Finance' },
    ],
  });

  await prisma.team.createMany({
    data: [
      { id: 'team-sd', tenantId: 'tenant-default', name: 'Service Desk', description: 'First-line support', leadId: 'u-lead' },
      { id: 'team-net', tenantId: 'tenant-default', name: 'Network Operations', description: 'Network, VPN & connectivity', leadId: 'u-lead' },
      { id: 'team-inf', tenantId: 'tenant-default', name: 'Infrastructure', description: 'Servers, cloud & database' },
      { id: 'team-sec', tenantId: 'tenant-default', name: 'Security Operations', description: 'Identity & security' },
    ],
  });

  // ---- Users ---------------------------------------------------------------
  const users = [
    { id: 'u-admin', email: 'admin@resolveiq.local', firstName: 'Ava', lastName: 'Admin', role: 'ADMIN', jobTitle: 'IT Director', departmentId: 'dep-it', teamId: 'team-sd' },
    { id: 'u-manager', email: 'manager@resolveiq.local', firstName: 'Marcus', lastName: 'Manager', role: 'MANAGER', jobTitle: 'IT Service Manager', departmentId: 'dep-it', teamId: 'team-sd' },
    { id: 'u-lead', email: 'lead@resolveiq.local', firstName: 'Lena', lastName: 'Lead', role: 'TEAM_LEAD', jobTitle: 'Service Desk Lead', departmentId: 'dep-it', teamId: 'team-sd' },
    { id: 'u-alex', email: 'agent@resolveiq.local', firstName: 'Alex', lastName: 'Carter', role: 'AGENT', jobTitle: 'Support Engineer', departmentId: 'dep-it', teamId: 'team-sd' },
    { id: 'u-priya', email: 'agent2@resolveiq.local', firstName: 'Priya', lastName: 'Sharma', role: 'AGENT', jobTitle: 'Network Engineer', departmentId: 'dep-it', teamId: 'team-net' },
    { id: 'u-sam', email: 'user@resolveiq.local', firstName: 'Sam', lastName: 'Reed', role: 'END_USER', jobTitle: 'Marketing Specialist', departmentId: 'dep-hr' },
    { id: 'u-jordan', email: 'user2@resolveiq.local', firstName: 'Jordan', lastName: 'Lee', role: 'END_USER', jobTitle: 'Financial Analyst', departmentId: 'dep-fin' },
    { id: 'u-riley', email: 'user3@resolveiq.local', firstName: 'Riley', lastName: 'Kim', role: 'END_USER', jobTitle: 'Software Developer', departmentId: 'dep-eng' },
  ];
  for (const u of users) {
    await prisma.user.create({
      data: { ...u, tenantId: 'tenant-default', passwordHash, status: 'ACTIVE', emailVerifiedAt: ago(30 * D) },
    });
  }

  await prisma.teamMember.createMany({
    data: [
      { teamId: 'team-sd', userId: 'u-lead', teamRole: 'LEAD' },
      { teamId: 'team-sd', userId: 'u-alex', teamRole: 'MEMBER' },
      { teamId: 'team-net', userId: 'u-priya', teamRole: 'LEAD' },
      { teamId: 'team-net', userId: 'u-alex', teamRole: 'MEMBER' },
      { teamId: 'team-inf', userId: 'u-priya', teamRole: 'MEMBER' },
    ],
  });

  // ---- Business calendar & SLA policies ------------------------------------
  await prisma.businessCalendar.create({
    data: {
      id: 'cal-standard', tenantId: 'tenant-default', name: 'Standard Business Hours', timezone: 'UTC',
      workingDays: j([1, 2, 3, 4, 5]), startTime: '09:00', endTime: '17:00',
      holidays: j(['2026-01-01', '2026-12-25']),
    },
  });

  await prisma.slaPolicy.createMany({
    data: [
      { id: 'sla-p1', tenantId: 'tenant-default', name: 'P1 Critical', priority: 'P1', responseMinutes: 15, resolutionMinutes: 240, businessHoursOnly: false, escalationEnabled: true },
      { id: 'sla-p2', tenantId: 'tenant-default', name: 'P2 High', priority: 'P2', responseMinutes: 60, resolutionMinutes: 480, businessHoursOnly: false, escalationEnabled: true },
      { id: 'sla-p3', tenantId: 'tenant-default', name: 'P3 Medium', priority: 'P3', responseMinutes: 240, resolutionMinutes: 1440, businessHoursOnly: false, escalationEnabled: true },
      { id: 'sla-p4', tenantId: 'tenant-default', name: 'P4 Low', priority: 'P4', responseMinutes: 480, resolutionMinutes: 4320, businessHoursOnly: false, escalationEnabled: false },
    ],
  });

  await prisma.escalationRule.createMany({
    data: [
      { id: 'esc-1', tenantId: 'tenant-default', name: 'P1 escalation to manager', slaPolicyId: 'sla-p1', triggerAfterMinutes: 30, level: 'L2', notifyUserId: 'u-manager', action: 'NOTIFY_AND_REASSIGN' },
      { id: 'esc-2', tenantId: 'tenant-default', name: 'SLA warning to team lead', slaPolicyId: 'sla-p2', triggerAfterMinutes: 240, level: 'L1', notifyUserId: 'u-lead', action: 'NOTIFY' },
    ],
  });

  // ---- Service catalog -----------------------------------------------------
  await prisma.serviceCategory.createMany({
    data: [
      { id: 'sc-access', tenantId: 'tenant-default', name: 'Access & Security', icon: 'ShieldCheck', position: 1 },
      { id: 'sc-hardware', tenantId: 'tenant-default', name: 'Hardware', icon: 'Laptop', position: 2 },
      { id: 'sc-software', tenantId: 'tenant-default', name: 'Software', icon: 'AppWindow', position: 3 },
      { id: 'sc-network', tenantId: 'tenant-default', name: 'Network & Connectivity', icon: 'Wifi', position: 4 },
      { id: 'sc-onboard', tenantId: 'tenant-default', name: 'Onboarding & HR', icon: 'UserPlus', position: 5 },
    ],
  });

  const form = (fields: unknown) => j(fields);
  await prisma.service.createMany({
    data: [
      { id: 'svc-vpn', tenantId: 'tenant-default', categoryId: 'sc-network', name: 'VPN Access Request', shortDescription: 'Request or troubleshoot corporate VPN access', icon: 'Wifi', requiresApproval: true, approvalRole: 'TEAM_LEAD', slaMinutes: 240, formSchema: form([{ name: 'device', label: 'Device', type: 'select', options: ['Corporate laptop', 'Personal device'], required: true }, { name: 'reason', label: 'Business reason', type: 'textarea', required: true }]) },
      { id: 'svc-reset', tenantId: 'tenant-default', categoryId: 'sc-access', name: 'Password Reset', shortDescription: 'Reset a forgotten or expired password', icon: 'KeyRound', requiresApproval: false, slaMinutes: 60, formSchema: form([{ name: 'email', label: 'Corporate email', type: 'email', required: true }]) },
      { id: 'svc-unlock', tenantId: 'tenant-default', categoryId: 'sc-access', name: 'Account Unlock', shortDescription: 'Unlock a locked Active Directory account', icon: 'LockOpen', requiresApproval: false, slaMinutes: 60, formSchema: form([{ name: 'email', label: 'Corporate email', type: 'email', required: true }]) },
      { id: 'svc-mfa', tenantId: 'tenant-default', categoryId: 'sc-access', name: 'MFA Device Reset', shortDescription: 'Reset multi-factor authentication after device loss', icon: 'Smartphone', requiresApproval: true, approvalRole: 'SECURITY', slaMinutes: 120, formSchema: form([{ name: 'phone', label: 'Registered phone', type: 'text' }]) },
      { id: 'svc-laptop', tenantId: 'tenant-default', categoryId: 'sc-hardware', name: 'New Laptop Request', shortDescription: 'Request a standard or developer laptop', icon: 'Laptop', requiresApproval: true, approvalRole: 'MANAGER', slaMinutes: 4320, formSchema: form([{ name: 'profile', label: 'Profile', type: 'select', options: ['Standard', 'Developer', 'Designer'], required: true }, { name: 'neededBy', label: 'Needed by', type: 'date' }]) },
      { id: 'svc-peripheral', tenantId: 'tenant-default', categoryId: 'sc-hardware', name: 'Monitor & Peripherals', shortDescription: 'Monitors, keyboards, mice, headsets and docks', icon: 'Monitor', requiresApproval: false, slaMinutes: 2880, formSchema: form([{ name: 'items', label: 'Items needed', type: 'textarea', required: true }]) },
      { id: 'svc-install', tenantId: 'tenant-default', categoryId: 'sc-software', name: 'Software Installation', shortDescription: 'Install approved software or request a new title', icon: 'Download', requiresApproval: true, approvalRole: 'TEAM_LEAD', slaMinutes: 1440, formSchema: form([{ name: 'software', label: 'Software name & version', type: 'text', required: true }, { name: 'justification', label: 'Justification', type: 'textarea' }]) },
      { id: 'svc-onboard', tenantId: 'tenant-default', categoryId: 'sc-onboard', name: 'New Employee Onboarding IT', shortDescription: 'Accounts, laptop and access for a new hire', icon: 'UserPlus', requiresApproval: true, approvalRole: 'MANAGER', slaMinutes: 4320, formSchema: form([{ name: 'startDate', label: 'Start date', type: 'date', required: true }, { name: 'manager', label: 'Hiring manager', type: 'text' }, { name: 'role', label: 'Job role', type: 'text' }]) },
    ],
  });

  // ---- Knowledge base ------------------------------------------------------
  const kbCat = [
    { id: 'kb-net', tenantId: 'tenant-default', name: 'Network & VPN' },
    { id: 'kb-acc', tenantId: 'tenant-default', name: 'Accounts & Security' },
    { id: 'kb-hw', tenantId: 'tenant-default', name: 'Hardware' },
    { id: 'kb-sw', tenantId: 'tenant-default', name: 'Software & Email' },
  ];
  await prisma.kbCategory.createMany({ data: kbCat });

  const articles = [
    { id: 'kb-1', categoryId: 'kb-net', title: 'How to fix corporate VPN connection failures', tags: ['vpn', 'network', 'remote'], summary: 'Step-by-step resolution for the most common VPN errors including MFA and certificate issues.', content: '## Symptoms\nVPN connects but no access, repeated MFA prompts, or error 691/809.\n\n## Resolution\n1. Confirm internet works without VPN.\n2. Restart the VPN client and sign in with your full email.\n3. Approve the MFA prompt within 30 seconds.\n4. If the certificate is expired, update the VPN profile from the self-service portal.\n5. Reset the network adapter and retry.\n\n## Escalation\nIf multiple users are affected, contact Network Ops and reference the VPN gateway status page.' },
    { id: 'kb-2', categoryId: 'kb-acc', title: 'Self-service password reset and account unlock', tags: ['password', 'account', 'lockout'], summary: 'Unlock your account and reset your password without calling the desk.', content: '## Steps\n1. Open the identity portal at https://identity.acme.local/reset.\n2. Verify with MFA or your registered phone.\n3. Choose a new password of at least 12 characters.\n4. Wait two minutes for replication, then sign in.\n\nAccounts lock after five failed attempts and unlock automatically after 15 minutes, or instantly via the portal.' },
    { id: 'kb-3', categoryId: 'kb-sw', title: 'Outlook not sending or receiving email', tags: ['outlook', 'email', 'mailbox'], summary: 'Fix Outlook connectivity, full mailboxes and stuck outbox messages.', content: '## Checks\n- Confirm Outlook on the web works.\n- Check mailbox quota and archive old mail.\n- Disable offline mode and restart Outlook.\n- If the outbox is stuck, close Outlook and delete the stuck message.\n- Recreate the mail profile if only the desktop client fails.' },
    { id: 'kb-4', categoryId: 'kb-hw', title: 'Printer offline or paper jam troubleshooting', tags: ['printer', 'printing', 'jam'], summary: 'Get a network printer back online and clear jams safely.', content: '1. Check the printer display and paper trays.\n2. Clear any jammed paper in the direction of the rollers.\n3. Verify the printer is on the corporate network.\n4. Remove and re-add the printer queue; restart the print spooler if jobs are stuck.\n5. Contact the desk with the asset tag if the error persists.' },
    { id: 'kb-5', categoryId: 'kb-acc', title: 'Recognising and reporting phishing emails', tags: ['phishing', 'security', 'email'], summary: 'How to identify phishing and report it with one click.', content: '## Red flags\nUrgent language, unexpected attachments, look-alike domains and requests for credentials or gift cards.\n\n## What to do\n1. Do not click links or enable macros.\n2. Use the Report Phishing button in Outlook.\n3. Forward suspicious messages to security@acme.local.\n4. If you entered credentials, reset your password immediately and call Security Ops.' },
    { id: 'kb-6', categoryId: 'kb-hw', title: 'Laptop running slow — first-line fixes', tags: ['laptop', 'slow', 'performance'], summary: 'Improve laptop performance before requesting a replacement.', content: '1. Restart the laptop (not just close the lid).\n2. Check disk space and clear temporary files.\n3. Review high-CPU apps in Task Manager.\n4. Install pending Windows and driver updates.\n5. Run the hardware diagnostics; if the disk reports errors, back up and contact the desk.' },
    { id: 'kb-7', categoryId: 'kb-net', title: 'Connecting to office Wi-Fi (Acme-Corp)', tags: ['wifi', 'wireless', 'office'], summary: 'Connect corporate devices to the secure office network.', content: 'Select **Acme-Corp**, authenticate with your full email and password, and trust the server certificate. Personal devices should use **Acme-Guest** with the daily code from reception.' },
    { id: 'kb-8', categoryId: 'kb-sw', title: 'Installing approved software from the Company Portal', tags: ['software', 'install', 'portal'], summary: 'Self-install approved applications without admin rights.', content: 'Open the Company Portal, choose the application and click Install. If the title is not listed, submit a Software Installation request with business justification.' },
  ];
  for (const a of articles) {
    const { tags, ...rest } = a;
    await prisma.kbArticle.create({
      data: {
        ...rest, tags: j(tags), tenantId: 'tenant-default', authorId: 'u-alex', status: 'PUBLISHED', version: 1,
        publishedAt: ago(12 * D), viewCount: 40 + Math.floor(Math.random() * 200),
        helpfulCount: 10 + Math.floor(Math.random() * 60), notHelpfulCount: Math.floor(Math.random() * 6),
        searchText: `${a.title} ${a.summary} ${a.content} ${tags.join(' ')}`.toLowerCase(),
      },
    });
    await prisma.kbArticleVersion.create({ data: { articleId: a.id, version: 1, title: a.title, content: a.content, editedById: 'u-alex', changeNote: 'Initial publication' } });
  }
  await prisma.kbFeedback.createMany({
    data: [
      { articleId: 'kb-1', userId: 'u-sam', helpful: true, comment: 'Fixed my VPN in 2 minutes.' },
      { articleId: 'kb-2', userId: 'u-jordan', helpful: true },
      { articleId: 'kb-5', userId: 'u-riley', helpful: true, comment: 'Great examples.' },
    ],
  });

  // ---- CMDB ----------------------------------------------------------------
  const assets = [
    { id: 'ast-1', assetTag: 'ACM-LT-1001', name: 'Dell Latitude 5450', type: 'Laptop', manufacturer: 'Dell', model: 'Latitude 5450', serialNumber: 'DL5450A1001', status: 'DEPLOYED', location: 'HQ Floor 3', ownerId: 'u-alex', assignedToId: 'u-alex' },
    { id: 'ast-2', assetTag: 'ACM-LT-1002', name: 'MacBook Pro 14"', type: 'Laptop', manufacturer: 'Apple', model: 'MacBook Pro M4', serialNumber: 'MBP14X2002', status: 'DEPLOYED', location: 'HQ Floor 4', ownerId: 'u-riley', assignedToId: 'u-riley' },
    { id: 'ast-3', assetTag: 'ACM-LT-1003', name: 'Lenovo ThinkPad T14', type: 'Laptop', manufacturer: 'Lenovo', model: 'T14 Gen 5', serialNumber: 'TPT14B3003', status: 'IN_REPAIR', location: 'IT Workshop', ownerId: 'u-sam', assignedToId: 'u-sam' },
    { id: 'ast-4', assetTag: 'ACM-MN-2001', name: 'Dell U2723QE 27" Monitor', type: 'Monitor', manufacturer: 'Dell', model: 'U2723QE', serialNumber: 'U2723Q4001', status: 'DEPLOYED', location: 'HQ Floor 3 Desk 312', ownerId: 'u-sam', assignedToId: 'u-sam' },
    { id: 'ast-5', assetTag: 'ACM-PR-3001', name: 'HP LaserJet M428', type: 'Printer', manufacturer: 'HP', model: 'LaserJet Pro M428', serialNumber: 'HPM4285001', status: 'DEPLOYED', location: 'HQ Floor 3 Print Room' },
    { id: 'ast-6', assetTag: 'ACM-SV-4001', name: 'Application Server 01', type: 'Server', manufacturer: 'HPE', model: 'ProLiant DL380', serialNumber: 'HPDL3806001', status: 'DEPLOYED', location: 'DC Rack A1' },
    { id: 'ast-7', assetTag: 'ACM-SV-4002', name: 'Database Server 01', type: 'Server', manufacturer: 'HPE', model: 'ProLiant DL380', serialNumber: 'HPDL3806002', status: 'DEPLOYED', location: 'DC Rack A2' },
    { id: 'ast-8', assetTag: 'ACM-NW-5001', name: 'Core Switch A', type: 'Network Device', manufacturer: 'Cisco', model: 'Catalyst 9300', serialNumber: 'CS93007001', status: 'DEPLOYED', location: 'MDF Rack B1' },
    { id: 'ast-9', assetTag: 'ACM-NW-5002', name: 'VPN Gateway Cluster', type: 'Network Device', manufacturer: 'Palo Alto', model: 'PA-440', serialNumber: 'PA4408001', status: 'DEPLOYED', location: 'DMZ' },
    { id: 'ast-10', assetTag: 'ACM-LT-1004', name: 'Dell Latitude 5450', type: 'Laptop', manufacturer: 'Dell', model: 'Latitude 5450', serialNumber: 'DL5450A1004', status: 'IN_STOCK', location: 'IT Store' },
    { id: 'ast-11', assetTag: 'ACM-MB-2002', name: 'Logitech MX Master 3S', type: 'Peripheral', manufacturer: 'Logitech', model: 'MX Master 3S', serialNumber: 'LGMX9001', status: 'DEPLOYED', location: 'HQ Floor 4', assignedToId: 'u-jordan' },
    { id: 'ast-12', assetTag: 'ACM-LT-1005', name: 'Old ThinkPad X1', type: 'Laptop', manufacturer: 'Lenovo', model: 'X1 Carbon Gen 9', serialNumber: 'X1C9005', status: 'RETIRED', location: 'Asset Store' },
  ];
  for (const a of assets) {
    await prisma.cmdbAsset.create({
      data: { ...a, tenantId: 'tenant-default', purchaseDate: ago(200 * D), warrantyExpiry: ahead(400 * D), configuration: j({ cpu: 'i7', ram: '16GB', os: 'Windows 11' }) },
    });
  }

  const cis = [
    { id: 'ci-1', assetId: 'ast-9', name: 'VPN Service', ciType: 'Service', status: 'ACTIVE', environment: 'Production', description: 'Remote access VPN for all employees' },
    { id: 'ci-2', assetId: 'ast-6', name: 'ITSM Application', ciType: 'Application', status: 'ACTIVE', environment: 'Production', description: 'ResolveIQ platform' },
    { id: 'ci-3', assetId: 'ast-7', name: 'ITSM Database', ciType: 'Database', status: 'ACTIVE', environment: 'Production', description: 'Primary PostgreSQL cluster' },
    { id: 'ci-4', assetId: 'ast-8', name: 'Campus Network', ciType: 'Network', status: 'ACTIVE', environment: 'Production' },
    { id: 'ci-5', name: 'Corporate Email (M365)', ciType: 'Service', status: 'ACTIVE', environment: 'Cloud', description: 'Exchange Online' },
    { id: 'ci-6', name: 'Identity Provider', ciType: 'Service', status: 'ACTIVE', environment: 'Cloud', description: 'SSO + MFA' },
  ];
  for (const c of cis) await prisma.configurationItem.create({ data: { ...c, tenantId: 'tenant-default', attributes: j({ tier: 'Tier-1' }) } });

  await prisma.ciRelationship.createMany({
    data: [
      { sourceId: 'ci-1', sourceType: 'CI', targetId: 'ci-4', targetType: 'CI', kind: 'DEPENDS_ON' },
      { sourceId: 'ci-2', sourceType: 'CI', targetId: 'ci-3', targetType: 'CI', kind: 'DEPENDS_ON' },
      { sourceId: 'ci-2', sourceType: 'CI', targetId: 'ci-6', targetType: 'CI', kind: 'DEPENDS_ON' },
      { sourceId: 'ci-5', sourceType: 'CI', targetId: 'ci-6', targetType: 'CI', kind: 'DEPENDS_ON' },
      { sourceId: 'ast-9', sourceType: 'Asset', targetId: 'ci-1', targetType: 'CI', kind: 'HOSTS' },
      { sourceId: 'ast-7', sourceType: 'Asset', targetId: 'ci-3', targetType: 'CI', kind: 'HOSTS' },
    ],
  });

  await prisma.assetHistory.createMany({
    data: [
      { assetId: 'ast-3', actorId: 'u-admin', action: 'STATUS_CHANGE', fromStatus: 'DEPLOYED', toStatus: 'IN_REPAIR', notes: 'Battery swelling reported' },
      { assetId: 'ast-12', actorId: 'u-admin', action: 'RETIRE', fromStatus: 'DEPLOYED', toStatus: 'RETIRED', notes: 'End of life' },
      { assetId: 'ast-2', actorId: 'u-admin', action: 'ASSIGN', toStatus: 'DEPLOYED', notes: 'Issued to Riley Kim' },
    ],
  });

  // ---- Incidents -----------------------------------------------------------
  type IncSeed = Partial<{
    id: string; number: string; title: string; description: string; status: string; priority: string;
    impact: string; urgency: string; category: string; source: string; requesterId: string; assigneeId: string;
    teamId: string; createdAt: Date; firstRespondedAt: Date | null; resolvedAt: Date | null; closedAt: Date | null;
    dueAt: Date; responseDueAt: Date; slaBreached: boolean; resolutionSummary: string; satisfactionScore: number; tags: string;
  }>;

  const inc = (i: IncSeed) => i;
  const incidents: IncSeed[] = [
    inc({ id: 'inc-001', number: 'INC-2026-000001', title: 'VPN gateway unreachable for remote employees', description: 'Multiple users across Sales and Marketing report VPN connection timeouts since this morning. Gateway cluster shows high CPU and failed tunnels. Affects all remote staff.', status: 'IN_PROGRESS', priority: 'P1', impact: 'HIGH', urgency: 'HIGH', category: 'Network', source: 'MONITORING', requesterId: 'u-sam', assigneeId: 'u-priya', teamId: 'team-net', createdAt: ago(3 * H), firstRespondedAt: ago(2.8 * H), responseDueAt: ago(2.75 * H), dueAt: ahead(1 * H), tags: j(['vpn', 'outage', 'p1']) }),
    inc({ id: 'inc-002', number: 'INC-2026-000002', title: 'Cannot reset password — MFA phone lost', description: 'I lost my phone and cannot approve MFA to reset my password. Need urgent access for payroll.', status: 'TRIAGED', priority: 'P2', impact: 'HIGH', urgency: 'HIGH', category: 'Access', source: 'PHONE', requesterId: 'u-jordan', assigneeId: 'u-alex', teamId: 'team-sd', createdAt: ago(6 * H), responseDueAt: ago(5 * H), dueAt: ahead(2 * H), tags: j(['mfa', 'account']) }),
    inc({ id: 'inc-003', number: 'INC-2026-000003', title: 'Outlook keeps disconnecting and emails delayed', description: 'Outlook shows "Trying to connect…" and incoming mail is delayed by 20 minutes for several users on Floor 3.', status: 'IN_PROGRESS', priority: 'P2', impact: 'MEDIUM', urgency: 'HIGH', category: 'Email', source: 'PORTAL', requesterId: 'u-sam', assigneeId: 'u-alex', teamId: 'team-sd', createdAt: ago(26 * H), firstRespondedAt: ago(25 * H), responseDueAt: ago(25 * H), dueAt: ago(2 * H), slaBreached: true, tags: j(['outlook', 'email']) }),
    inc({ id: 'inc-004', number: 'INC-2026-000004', title: 'Office printer on Floor 3 shows offline', description: 'The HP LaserJet outside the print room appears offline and jobs are stuck in the queue.', status: 'RESOLVED', priority: 'P4', impact: 'LOW', urgency: 'LOW', category: 'Printing', source: 'WALK_IN', requesterId: 'u-jordan', assigneeId: 'u-alex', teamId: 'team-sd', createdAt: ago(2 * D), firstRespondedAt: ago(2 * D - 2 * H), resolvedAt: ago(1.8 * D), closedAt: ago(1 * D), responseDueAt: ago(2 * D - 8 * H), dueAt: ago(2 * D - 1 * H), resolutionSummary: 'Restarted print spooler and re-added the printer; cleared a stuck job.', satisfactionScore: 5, tags: j(['printer']) }),
    inc({ id: 'inc-005', number: 'INC-2026-000005', title: 'Suspicious email requesting invoice payment', description: 'Received an email appearing to be the CEO asking for an urgent wire transfer with a changed bank account.', status: 'RESOLVED', priority: 'P1', impact: 'HIGH', urgency: 'HIGH', category: 'Security', source: 'EMAIL', requesterId: 'u-jordan', assigneeId: 'u-lead', teamId: 'team-sec', createdAt: ago(3 * D), firstRespondedAt: ago(3 * D - 20 * 60 * 1000), resolvedAt: ago(2.8 * D), closedAt: ago(2 * D), responseDueAt: ago(3 * D - 15 * 60 * 1000), dueAt: ago(2.9 * D), resolutionSummary: 'Confirmed phishing; sender domain blocked, user trained, no credentials entered.', satisfactionScore: 5, tags: j(['phishing', 'fraud']) }),
    inc({ id: 'inc-006', number: 'INC-2026-000006', title: 'Laptop battery swelling and trackpad lifting', description: 'My Dell Latitude battery has swollen and the trackpad is lifting. Device is hot.', status: 'IN_PROGRESS', priority: 'P2', impact: 'MEDIUM', urgency: 'MEDIUM', category: 'Hardware', source: 'PORTAL', requesterId: 'u-sam', assigneeId: 'u-alex', teamId: 'team-sd', createdAt: ago(1 * D), firstRespondedAt: ago(20 * H), responseDueAt: ago(20 * H), dueAt: ahead(1 * D), relatedAssetId: 'ast-3', tags: j(['battery', 'safety']) }),
    inc({ id: 'inc-007', number: 'INC-2026-000007', title: 'Excel crashes when opening large finance workbook', description: 'Excel closes with "not responding" when opening the quarterly model (~80MB) on Finance laptops.', status: 'TRIAGED', priority: 'P3', impact: 'MEDIUM', urgency: 'MEDIUM', category: 'Software', source: 'PORTAL', requesterId: 'u-jordan', assigneeId: 'u-alex', teamId: 'team-sd', createdAt: ago(2 * D), responseDueAt: ago(1.8 * D), dueAt: ahead(1 * D), tags: j(['excel', 'crash']) }),
    inc({ id: 'inc-008', number: 'INC-2026-000008', title: 'Cannot access SharePoint site after permission change', description: 'The Marketing campaign SharePoint site returns 403 after a group restructuring.', status: 'RESOLVED', priority: 'P3', impact: 'MEDIUM', urgency: 'LOW', category: 'Cloud', source: 'PORTAL', requesterId: 'u-sam', assigneeId: 'u-priya', teamId: 'team-inf', createdAt: ago(5 * D), firstRespondedAt: ago(4.9 * D), resolvedAt: ago(4.5 * D), closedAt: ago(4 * D), responseDueAt: ago(4.8 * D), dueAt: ago(4 * D), resolutionSummary: 'Restored the Marketing Owners group membership and re-granted site access.', satisfactionScore: 4, tags: j(['sharepoint', 'permissions']) }),
    inc({ id: 'inc-009', number: 'INC-2026-000009', title: 'Database query timeouts on reporting replica', description: 'Nightly sales reports time out; replica replication lag is high.', status: 'TRIAGED', priority: 'P2', impact: 'MEDIUM', urgency: 'MEDIUM', category: 'Database', source: 'MONITORING', requesterId: 'u-riley', assigneeId: 'u-priya', teamId: 'team-inf', createdAt: ago(8 * H), responseDueAt: ahead(2 * H), dueAt: ahead(1 * D), tags: j(['database', 'reports']) }),
    inc({ id: 'inc-010', number: 'INC-2026-000010', title: 'Request to install Docker Desktop', description: 'As a developer I need Docker Desktop for local containers.', status: 'RESOLVED', priority: 'P4', impact: 'LOW', urgency: 'LOW', category: 'Software', source: 'PORTAL', requesterId: 'u-riley', assigneeId: 'u-alex', teamId: 'team-sd', createdAt: ago(6 * D), firstRespondedAt: ago(5.8 * D), resolvedAt: ago(5 * D), closedAt: ago(5 * D), responseDueAt: ago(5.5 * D), dueAt: ago(3 * D), resolutionSummary: 'Installed via Company Portal and added user to docker-users group.', satisfactionScore: 5, tags: j(['docker', 'install']) }),
    inc({ id: 'inc-011', number: 'INC-2026-000011', title: 'Wi-Fi drops in Meeting Room 4B', description: 'Video calls freeze in room 4B; Wi-Fi signal shows one bar.', status: 'NEW', priority: 'P3', impact: 'LOW', urgency: 'MEDIUM', category: 'Network', source: 'PORTAL', requesterId: 'u-riley', createdAt: ago(4 * H), responseDueAt: ahead(3 * H), dueAt: ahead(1 * D), tags: j(['wifi', 'meeting-room']) }),
    inc({ id: 'inc-012', number: 'INC-2026-000012', title: 'New starter needs laptop and accounts', description: 'New Marketing coordinator starts Monday; needs laptop, email, VPN and SharePoint access.', status: 'RESOLVED', priority: 'P3', impact: 'MEDIUM', urgency: 'MEDIUM', category: 'Hardware', source: 'PORTAL', requesterId: 'u-sam', assigneeId: 'u-alex', teamId: 'team-sd', createdAt: ago(9 * D), firstRespondedAt: ago(8.8 * D), resolvedAt: ago(7 * D), closedAt: ago(6 * D), responseDueAt: ago(8.5 * D), dueAt: ago(8 * D), resolutionSummary: 'Laptop imaged, accounts and groups provisioned, handover completed.', satisfactionScore: 5, tags: j(['onboarding']) }),
    inc({ id: 'inc-013', number: 'INC-2026-000013', title: 'Teams headset microphone not detected', description: 'The new headset works for audio but the mic is missing in Teams meetings.', status: 'CLOSED', priority: 'P4', impact: 'LOW', urgency: 'LOW', category: 'Hardware', source: 'CHAT', requesterId: 'u-jordan', assigneeId: 'u-alex', teamId: 'team-sd', createdAt: ago(12 * D), firstRespondedAt: ago(11.9 * D), resolvedAt: ago(11 * D), closedAt: ago(10 * D), responseDueAt: ago(11.5 * D), dueAt: ago(9 * D), resolutionSummary: 'Set the headset as default input device and updated Teams.', satisfactionScore: 4, tags: j(['headset', 'teams']) }),
    inc({ id: 'inc-014', number: 'INC-2026-000014', title: 'Intermittent VPN reconnections from home network', description: 'VPN reconnects every ~20 minutes for one user on an older router.', status: 'PENDING', priority: 'P3', impact: 'LOW', urgency: 'LOW', category: 'Network', source: 'PORTAL', requesterId: 'u-jordan', assigneeId: 'u-priya', teamId: 'team-net', createdAt: ago(30 * H), firstRespondedAt: ago(29 * H), responseDueAt: ago(26 * H), dueAt: ahead(2 * D), tags: j(['vpn', 'home-network']) }),
  ];

  for (const i of incidents) {
    await prisma.incident.create({
      data: {
        id: i.id!,
        tenantId: 'tenant-default',
        number: i.number!, title: i.title!, description: i.description ?? '',
        status: i.status ?? 'NEW', priority: i.priority ?? 'P3', impact: i.impact ?? 'MEDIUM', urgency: i.urgency ?? 'MEDIUM',
        category: i.category, source: i.source ?? 'PORTAL',
        requesterId: i.requesterId ?? 'u-sam', assigneeId: i.assigneeId ?? null, teamId: i.teamId ?? null,
        relatedAssetId: (i as any).relatedAssetId ?? null,
        tags: i.tags ?? null,
        createdAt: i.createdAt ?? ago(1 * D),
        firstRespondedAt: i.firstRespondedAt ?? null,
        resolvedAt: i.resolvedAt ?? null, closedAt: i.closedAt ?? null,
        responseDueAt: i.responseDueAt ?? ahead(4 * H), dueAt: i.dueAt ?? ahead(1 * D),
        slaBreached: i.slaBreached ?? false,
        resolutionSummary: i.resolutionSummary ?? null,
        satisfactionScore: i.satisfactionScore ?? null,
      },
    });
    await prisma.incidentHistory.create({
      data: { incidentId: i.id!, actorId: i.requesterId, action: 'CREATED', newValue: i.status ?? 'NEW', createdAt: i.createdAt ?? new Date() },
    });
  }

  // Comments
  await prisma.incidentComment.createMany({
    data: [
      { incidentId: 'inc-001', authorId: 'u-priya', body: 'Gateway CPU is saturated; failing over to secondary cluster now.', visibility: 'INTERNAL', createdAt: ago(2 * H) },
      { incidentId: 'inc-001', authorId: 'u-priya', body: 'We have identified the issue and are failing over VPN gateways. Connectivity should restore within 15 minutes.', visibility: 'PUBLIC', createdAt: ago(1.5 * H) },
      { incidentId: 'inc-001', authorId: 'u-sam', body: 'Confirmed VPN is back after reconnecting. Thank you!', visibility: 'PUBLIC', createdAt: ago(0.5 * H) },
      { incidentId: 'inc-003', authorId: 'u-alex', body: 'Mail flow latency traced to EOP queue; opening a ticket with Microsoft.', visibility: 'INTERNAL', createdAt: ago(20 * H) },
      { incidentId: 'inc-005', authorId: 'u-lead', body: 'Blocked sender domain and published a phishing advisory.', visibility: 'INTERNAL' },
      { incidentId: 'inc-006', authorId: 'u-alex', body: 'Safety first: please power down the laptop and bring it to IT today.', visibility: 'PUBLIC' },
      { incidentId: 'inc-002', authorId: 'u-alex', body: 'Identity verified via manager. MFA reset initiated; temporary passcode sent to your manager.', visibility: 'PUBLIC' },
    ],
  });

  // Watchers / relations
  await prisma.incidentWatcher.createMany({ data: [{ incidentId: 'inc-001', userId: 'u-manager' }, { incidentId: 'inc-003', userId: 'u-lead' }] });
  await prisma.incidentRelation.createMany({ data: [{ incidentId: 'inc-014', relatedIncidentId: 'inc-001', type: 'RELATED' }] });

  // ---- Problems & known errors --------------------------------------------
  await prisma.problem.createMany({
    data: [
      { id: 'prb-1', tenantId: 'tenant-default', number: 'PRB-2026-000001', title: 'VPN gateway instability under load', description: 'Repeated VPN incidents point to capacity and failover issues on the PA-440 cluster.', status: 'INVESTIGATING', category: 'Network', priority: 'P2', ownerId: 'u-priya', rootCause: 'Primary gateway reaches connection-table limits during peak remote hours; failover is not automatic.', workaround: 'Users reconnect to the secondary gateway profile.', knownError: true },
      { id: 'prb-2', tenantId: 'tenant-default', number: 'PRB-2026-000002', title: 'Email delivery delays via EOP', description: 'Multiple Outlook/email delay incidents linked to Exchange Online Protection queue backlog.', status: 'KNOWN_ERROR', category: 'Email', priority: 'P3', ownerId: 'u-alex', rootCause: 'EOP queue throttling after a phishing campaign.', workaround: 'Use Outlook on the web while Microsoft clears the queue.', knownError: true },
      { id: 'prb-3', tenantId: 'tenant-default', number: 'PRB-2026-000003', title: 'Ageing laptop battery failures', description: 'A batch of Latitude 5450 batteries is swelling after ~18 months.', status: 'OPEN', category: 'Hardware', priority: 'P3', ownerId: 'u-alex' },
    ],
  });
  await prisma.problemIncidentLink.createMany({
    data: [
      { problemId: 'prb-1', incidentId: 'inc-001', linkedById: 'u-priya', linkReason: 'Same VPN gateway symptoms' },
      { problemId: 'prb-1', incidentId: 'inc-014', linkedById: 'u-priya', linkReason: 'VPN reconnections' },
      { problemId: 'prb-2', incidentId: 'inc-003', linkedById: 'u-alex', linkReason: 'Email delay' },
      { problemId: 'prb-3', incidentId: 'inc-006', linkedById: 'u-alex', linkReason: 'Swollen battery' },
    ],
  });
  await prisma.knownError.createMany({
    data: [
      { id: 'ke-1', tenantId: 'tenant-default', problemId: 'prb-1', title: 'VPN failover requires manual profile switch', symptoms: 'Timeouts, high gateway CPU', rootCause: 'No automatic failover', workaround: 'Switch to VPN-Secondary profile', affectedService: 'VPN Service', status: 'ACTIVE' },
      { id: 'ke-2', tenantId: 'tenant-default', problemId: 'prb-2', title: 'EOP throttling delays external mail', symptoms: 'Delayed inbound mail', workaround: 'Use Outlook on the web', affectedService: 'Corporate Email (M365)', status: 'ACTIVE' },
    ],
  });

  // ---- Changes -------------------------------------------------------------
  await prisma.changeRequest.createMany({
    data: [
      { id: 'chg-1', tenantId: 'tenant-default', number: 'CHG-2026-000001', title: 'Upgrade VPN gateway firmware and enable HA failover', description: 'Patch PA-440 cluster and configure active/passive failover.', type: 'NORMAL', status: 'SCHEDULED', risk: 'HIGH', impact: 'HIGH', category: 'Network', requesterId: 'u-priya', ownerId: 'u-priya', implementationPlan: '1) Backup config 2) Upgrade secondary 3) Failover 4) Upgrade primary 5) Validate tunnels', rollbackPlan: 'Restore previous config and reboot both gateways; DNS TTL lowered beforehand.', testPlan: 'Test VPN from three ISPs and verify failover.', plannedStartAt: ahead(2 * D), plannedEndAt: ahead(2 * D + 4 * H), cabRequired: true, approvalStatus: 'PENDING' },
      { id: 'chg-2', tenantId: 'tenant-default', number: 'CHG-2026-000002', title: 'Deploy monthly Windows security patches', description: 'November security update ring 1 (IT) then ring 2 (all).', type: 'STANDARD', status: 'COMPLETED', risk: 'MEDIUM', impact: 'MEDIUM', category: 'Endpoint', requesterId: 'u-admin', ownerId: 'u-alex', implementationPlan: 'Deploy via Intune rings.', rollbackPlan: 'Uninstall KB and pause ring.', plannedStartAt: ago(6 * D), plannedEndAt: ago(6 * D + 3 * H), actualStartAt: ago(6 * D), actualEndAt: ago(6 * D + 2 * H), approvalStatus: 'APPROVED', postImplementationReview: 'No major issues; two laptops required reboot.', lessonsLearned: 'Notify users 24h in advance.' },
      { id: 'chg-3', tenantId: 'tenant-default', number: 'CHG-2026-000003', title: 'Emergency block of phishing domain', description: 'Block look-alike domain used in CEO-fraud campaign.', type: 'EMERGENCY', status: 'COMPLETED', risk: 'HIGH', impact: 'LOW', category: 'Security', requesterId: 'u-lead', ownerId: 'u-lead', implementationPlan: 'Add domain to email and web filters.', rollbackPlan: 'Remove block entry.', plannedStartAt: ago(3 * D), plannedEndAt: ago(3 * D + 1 * H), actualStartAt: ago(3 * D), actualEndAt: ago(3 * D + 20 * 60 * 1000), approvalStatus: 'APPROVED', postImplementationReview: 'Blocked before delivery to most users.' },
      { id: 'chg-4', tenantId: 'tenant-default', number: 'CHG-2026-000004', title: 'Migrate reporting database to new replica', description: 'Move reporting workload off the primary.', type: 'NORMAL', status: 'DRAFT', risk: 'MEDIUM', impact: 'MEDIUM', category: 'Database', requesterId: 'u-riley', ownerId: 'u-priya', rollbackPlan: 'Repoint reports to primary.', plannedStartAt: ahead(10 * D), plannedEndAt: ahead(10 * D + 6 * H), cabRequired: true },
      { id: 'chg-5', tenantId: 'tenant-default', number: 'CHG-2026-000005', title: 'Update SharePoint site permissions model', description: 'Replace ad-hoc groups with standard M365 groups.', type: 'NORMAL', status: 'APPROVED', risk: 'MEDIUM', impact: 'MEDIUM', category: 'Cloud', requesterId: 'u-sam', ownerId: 'u-priya', rollbackPlan: 'Restore group membership export.', plannedStartAt: ahead(5 * D), plannedEndAt: ahead(5 * D + 3 * H), approvalStatus: 'APPROVED' },
    ],
  });
  await prisma.changeTask.createMany({
    data: [
      { changeId: 'chg-1', title: 'Backup gateway configuration', assigneeId: 'u-priya', status: 'PENDING', position: 1 },
      { changeId: 'chg-1', title: 'Upgrade secondary node', assigneeId: 'u-priya', status: 'PENDING', position: 2 },
      { changeId: 'chg-1', title: 'Validate failover and VPN tests', assigneeId: 'u-alex', status: 'PENDING', position: 3 },
      { changeId: 'chg-2', title: 'Ring 1 deployment', assigneeId: 'u-alex', status: 'COMPLETED', position: 1, completedAt: ago(6 * D + 2 * H) },
    ],
  });
  await prisma.approval.createMany({
    data: [
      { tenantId: 'tenant-default', targetType: 'CHANGE', targetId: 'chg-1', step: 1, approverId: 'u-manager', status: 'PENDING' },
      { tenantId: 'tenant-default', targetType: 'CHANGE', targetId: 'chg-2', step: 1, approverId: 'u-manager', status: 'APPROVED', comment: 'Approved for standard window', decidedAt: ago(7 * D) },
      { tenantId: 'tenant-default', targetType: 'CHANGE', targetId: 'chg-3', step: 1, approverId: 'u-admin', status: 'APPROVED', comment: 'Emergency change approved', decidedAt: ago(3 * D) },
    ],
  });

  // ---- Service requests ----------------------------------------------------
  await prisma.serviceRequest.createMany({
    data: [
      { id: 'req-1', tenantId: 'tenant-default', number: 'REQ-2026-000001', serviceId: 'svc-reset', requesterId: 'u-jordan', assigneeId: 'u-alex', title: 'Password reset', status: 'FULFILLED', priority: 'P3', formData: j({ email: 'jordan.lee@acme.local' }), fulfilledAt: ago(2 * D) },
      { id: 'req-2', tenantId: 'tenant-default', number: 'REQ-2026-000002', serviceId: 'svc-vpn', requesterId: 'u-riley', assigneeId: 'u-priya', title: 'VPN access for new developer laptop', status: 'IN_FULFILLMENT', priority: 'P2', formData: j({ device: 'Corporate laptop', reason: 'Remote on-call rotation' }), approvalStatus: 'APPROVED', approvedById: 'u-lead', approvedAt: ago(1 * D) },
      { id: 'req-3', tenantId: 'tenant-default', number: 'REQ-2026-000003', serviceId: 'svc-laptop', requesterId: 'u-sam', title: 'New laptop for contractor', status: 'PENDING_APPROVAL', priority: 'P3', formData: j({ profile: 'Standard', neededBy: '2027-01-10' }), approvalStatus: 'PENDING' },
      { id: 'req-4', tenantId: 'tenant-default', number: 'REQ-2026-000004', serviceId: 'svc-install', requesterId: 'u-riley', assigneeId: 'u-alex', title: 'Install Docker Desktop', status: 'COMPLETED', priority: 'P4', formData: j({ software: 'Docker Desktop', justification: 'Local development' }), fulfilledAt: ago(5 * D) },
      { id: 'req-5', tenantId: 'tenant-default', number: 'REQ-2026-000005', serviceId: 'svc-onboard', requesterId: 'u-sam', title: 'Onboarding: Maya Chen (Marketing)', status: 'SUBMITTED', priority: 'P2', formData: j({ startDate: '2027-01-06', manager: 'Sam Reed', role: 'Marketing Coordinator' }) },
      { id: 'req-6', tenantId: 'tenant-default', number: 'REQ-2026-000006', serviceId: 'svc-peripheral', requesterId: 'u-jordan', title: 'Second monitor for home office', status: 'APPROVED', priority: 'P4', formData: j({ items: '27-inch monitor + HDMI cable' }), approvalStatus: 'APPROVED', approvedById: 'u-manager' },
    ],
  });
  await prisma.requestComment.createMany({
    data: [
      { requestId: 'req-2', authorId: 'u-lead', body: 'Approved — please provision VPN profile.', visibility: 'PUBLIC' },
      { requestId: 'req-2', authorId: 'u-priya', body: 'Profile staged; scheduling setup call.', visibility: 'INTERNAL' },
    ],
  });

  // ---- Notifications & preferences ----------------------------------------
  await prisma.notification.createMany({
    data: [
      { tenantId: 'tenant-default', userId: 'u-priya', type: 'ASSIGNMENT', channel: 'IN_APP', title: 'P1 incident assigned', body: 'INC-2026-000001 VPN gateway unreachable', link: '/incidents/inc-001', status: 'SENT', sentAt: ago(3 * H) },
      { tenantId: 'tenant-default', userId: 'u-alex', type: 'ASSIGNMENT', channel: 'IN_APP', title: 'New incident assigned', body: 'INC-2026-000002 MFA reset', link: '/incidents/inc-002', status: 'SENT', sentAt: ago(6 * H) },
      { tenantId: 'tenant-default', userId: 'u-sam', type: 'STATUS', channel: 'IN_APP', title: 'Incident resolved', body: 'Your printer incident was resolved.', link: '/incidents/inc-004', status: 'READ', readAt: ago(1 * D), sentAt: ago(1.8 * D) },
      { tenantId: 'tenant-default', userId: 'u-manager', type: 'SLA_BREACH', channel: 'IN_APP', title: 'SLA breach on INC-2026-000003', body: 'Email delays exceeded resolution target.', link: '/incidents/inc-003', status: 'SENT', sentAt: ago(2 * H) },
    ],
  });
  for (const id of ['u-admin', 'u-manager', 'u-lead', 'u-alex', 'u-priya', 'u-sam', 'u-jordan', 'u-riley']) {
    await prisma.notificationPreference.create({ data: { userId: id } });
  }

  // ---- Workflow rules ------------------------------------------------------
  await prisma.workflowRule.createMany({
    data: [
      { id: 'wf-1', tenantId: 'tenant-default', name: 'Auto-route Network category to Network Ops', entity: 'INCIDENT', event: 'CREATE', priority: 10, isActive: true, conditions: j([{ field: 'category', operator: 'equals', value: 'Network' }]), actions: j([{ type: 'ASSIGN_TEAM', teamId: 'team-net' }, { type: 'SET_PRIORITY', value: 'P2' }]) },
      { id: 'wf-2', tenantId: 'tenant-default', name: 'Escalate P1 immediately', entity: 'INCIDENT', event: 'CREATE', priority: 20, isActive: true, conditions: j([{ field: 'priority', operator: 'equals', value: 'P1' }]), actions: j([{ type: 'NOTIFY', userId: 'u-manager' }, { type: 'SET_TEAM', teamId: 'team-sd' }]) },
    ],
  });

  // ---- Settings, templates, reports, audit --------------------------------
  await prisma.systemSetting.createMany({
    data: [
      { tenantId: 'tenant-default', key: 'product.name', value: 'ResolveIQ', category: 'general' },
      { tenantId: 'tenant-default', key: 'support.email', value: 'support@acme.local', category: 'general' },
      { tenantId: 'tenant-default', key: 'ai.enabled', value: 'true', category: 'ai' },
      { tenantId: 'tenant-default', key: 'ai.defaultProvider', value: 'local', category: 'ai' },
      { tenantId: 'tenant-default', key: 'sla.breachScanSeconds', value: '60', category: 'sla' },
      { tenantId: 'tenant-default', key: 'security.sessionMinutes', value: '15', category: 'security' },
    ],
  });

  await prisma.aiPromptTemplate.createMany({
    data: [
      { key: 'triage', version: 1, name: 'Incident triage', feature: 'TRIAGE', systemPrompt: 'Classify the ITSM incident into category, priority and impact.', userPrompt: '{{title}}\n{{description}}', variables: j(['title', 'description']) },
      { key: 'troubleshoot', version: 1, name: 'Troubleshooting guide', feature: 'TROUBLESHOOT', systemPrompt: 'Produce numbered diagnostic steps from runbook and KB context.', userPrompt: '{{issue}}', variables: j(['issue']) },
      { key: 'knowledge-chat', version: 1, name: 'Knowledge assistant', feature: 'KNOWLEDGE_CHAT', systemPrompt: 'Answer only from provided knowledge context with citations.', userPrompt: '{{question}}', variables: j(['question']) },
    ],
  });

  await prisma.reportDefinition.createMany({
    data: [
      { id: 'rep-1', tenantId: 'tenant-default', name: 'Weekly Incident Summary', type: 'INCIDENT_SUMMARY', entity: 'incident', format: 'CSV', schedule: '0 8 * * 1', recipients: j(['manager@resolveiq.local']), createdById: 'u-manager' },
      { id: 'rep-2', tenantId: 'tenant-default', name: 'SLA Compliance Monthly', type: 'SLA', entity: 'incident', format: 'CSV', schedule: '0 9 1 * *', recipients: j(['admin@resolveiq.local']), createdById: 'u-admin' },
    ],
  });

  await prisma.auditLog.createMany({
    data: [
      { tenantId: 'tenant-default', userId: 'u-admin', action: 'LOGIN', resourceType: 'Auth', description: 'Admin signed in', ipAddress: '127.0.0.1' },
      { tenantId: 'tenant-default', userId: 'u-priya', action: 'TRANSITION', resourceType: 'Incident', resourceId: 'inc-001', description: 'Moved INC-2026-000001 to IN_PROGRESS' },
      { tenantId: 'tenant-default', userId: 'u-alex', action: 'CREATE', resourceType: 'Incident', resourceId: 'inc-004', description: 'Created printer incident' },
    ],
  });

  console.log('✅ Seed complete.');
  console.log('──────────────────────────────────────────────');
  console.log(' Login:  admin@resolveiq.local   / ' + PASSWORD + '  (Administrator)');
  console.log('         agent@resolveiq.local   / ' + PASSWORD + '  (Agent)');
  console.log('         user@resolveiq.local    / ' + PASSWORD + '  (End user)');
  console.log('──────────────────────────────────────────────');
}

main()
  .catch((e) => {
    console.error('❌ Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
