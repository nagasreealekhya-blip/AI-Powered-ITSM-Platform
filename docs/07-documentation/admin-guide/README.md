# Administrator Guide — AI-Powered ITSM Platform

## Overview

This guide helps IT administrators and service desk managers configure and operate the AI-Powered ITSM Platform: user management, SLA policies, service catalog, knowledge base, analytics, and security.

## 1. User Management

### Creating Users

1. Navigate to **Admin > Users**
2. Click **"Add User"**
3. Enter email, name, and assign a role:
   - **Admin**: Full system access
   - **Manager**: Service desk management, SLA configuration
   - **Technician**: Ticket resolution, knowledge base
   - **Requester**: End user (tickets, service requests)
   - **Viewer**: Read-only access
4. MFA is automatically required for admin and manager roles

### Role-Based Access Control

Permissions are granular (resource:action):
- `tickets:create/read/update/delete/assign`
- `users:manage/read`
- `roles:manage`
- `sla:configure`
- `kb:manage/read`
- `analytics:read`
- `audit:read`
- `changes:create/read/update/approve`
- `catalog:manage/read`
- `service_requests:create/read/approve/fulfill`
- `notifications:send/manage`

## 2. SLA Management

### Creating SLA Policies

1. Navigate to **Admin > SLA Policies**
2. Click **"Create Policy"**
3. Configure:
   - **Name**: Descriptive policy name (e.g., "P1 Critical - Email")
   - **Priority**: P1-P4 (or leave blank for all priorities)
   - **Category**: Email/Hardware/Network/etc. (or leave blank for all)
   - **Response SLA**: Minutes to first response
   - **Resolution SLA**: Minutes to full resolution
   - **Business Hours Only**: Whether SLA pauses outside business hours
   - **Escalation Minutes**: Minutes after breach to escalate

### SLA Clock Behavior

- Clock starts when ticket is created
- Pauses when ticket status is "Pending User"
- Resumes when user replies
- Warning at 80% of SLA, escalation at breach
- Breached tickets are automatically escalated to service desk manager

## 3. Service Catalog

### Creating Services

1. Navigate to **Admin > Service Catalog**
2. Click **"Add Service"**
3. Configure:
   - **Name & Description**: Service name and description
   - **Category**: Hardware, Software, Access, etc.
   - **Fulfillment Group**: Team responsible for fulfillment
   - **Cost Center**: Optional billing code
   - **Form Schema**: Dynamic form fields (JSON) for requesters
   - **Requires Approval**: Whether manager approval is needed

### Example Service (Laptop Request)

```json
{
  "fields": [
    {"name": "laptopModel", "type": "select", "options": ["MacBook Pro", "Dell XPS"], "required": true},
    {"name": "reason", "type": "text", "required": true},
    {"name": "shippingAddress", "type": "text", "required": false}
  ]
}
```

## 4. Knowledge Base

### Creating Articles

1. Navigate to **Knowledge Base > Articles**
2. Click **"Create Article"**
3. Enter title, content, category, and tags
4. Set status to **Published** to make visible to end users
5. Optionally mark as **AI-Generated** (requires review before publishing)

### AI-Assisted Article Generation

From a resolved ticket:
1. Open the resolved ticket
2. Click **"Generate KB Article"**
3. AI drafts an article from the ticket resolution
4. Review, edit, and publish

### Article Feedback

End users can mark articles as helpful/not helpful. This feedback influences search ranking and article visibility.

## 5. Analytics & Reporting

### Dashboard Metrics

- Ticket volume by priority and category
- SLA compliance percentage
- Average resolution and response time
- Open vs. closed tickets trend

### Agent Performance

- Tickets assigned/resolved per agent
- Average resolution time
- SLA met vs. breached count
- Reopen rate

### Custom Reports

1. Navigate to **Analytics > Reports**
2. Click **"Create Report"**
3. Configure report type, filters, format (CSV/PDF), frequency, and recipients
4. Reports can be scheduled (daily/weekly/monthly) and emailed automatically

## 6. Change Management

### Change Lifecycle

1. **Draft**: Change request created
2. **Submitted**: Submitted for approval
3. **Approved**: Approved by CAB/manager
4. **Implemented**: Change deployed
5. **Closed/Failed**: Change completed or rolled back

### Approval Workflow

1. Change request is submitted
2. CAB members review and vote (approve/reject)
3. Any rejection blocks the change
4. Approved changes require change manager sign-off before implementation
5. Post-implementation review documents lessons learned

### Change Calendar

View all approved changes on the calendar to avoid scheduling conflicts during maintenance windows.

## 7. Security & Audit

### Audit Logging

All actions are immutably audited:
- Login/logout, MFA, password changes
- Ticket create/update/delete, status changes, assignments
- User/role/permission changes
- SLA policy changes, breaches, escalations
- AI model predictions

Audit records cannot be modified or deleted via the application.

### Security Features

- TLS 1.2+ everywhere (HSTS, SSL Labs A+)
- JWT access tokens (15-min TTL) + refresh tokens (7-day, rotated)
- MFA (TOTP) for admin/manager roles
- Rate limiting (per IP + user)
- Row-level security for multi-tenant isolation
- Dependency scanning (Snyk), container scanning (Trivy)
- OWASP Top 10 coverage

### Incident Response

- P1 (Critical): Response < 15 min, Resolution < 4 hours
- P2 (High): Response < 1 hour, Resolution < 24 hours
- P3 (Medium): Response < 4 hours, Resolution < 1 week

---

**Document Version:** 1.0  
**Last Updated:** December 2026
