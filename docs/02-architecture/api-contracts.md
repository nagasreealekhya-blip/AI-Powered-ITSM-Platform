# API Contracts — Enterprise AI-Powered ITSM Platform

## 1. API Design Standards

- **Style:** RESTful, resource-oriented
- **Spec:** OpenAPI 3.0 (auto-generated from NestJS decorators + Swagger UI)
- **Versioning:** `/api/v1/` prefix; breaking changes → `/api/v2/`
- **Base URL:** `https://api.itsm.ai/api/v1`
- **Content-Type:** `application/json` (multipart for attachments)
- **Auth:** `Authorization: Bearer <JWT>`; refresh via cookie
- **Errors:** RFC 7807 Problem Details (`application/problem+json`)
- **Pagination:** `?page=1&limit=20`; response includes `data`, `meta` (total, page, limit, totalPages)
- **Dates:** ISO 8601 UTC (`2026-12-27T10:00:00Z`)
- **IDs:** UUID (v4) for resources; `ticket_number`/`change_number` are human-readable

## 2. Standard Error Response

```json
{
  "type": "https://api.itsm.ai/problems/validation-error",
  "title": "Validation failed",
  "status": 400,
  "detail": "One or more fields are invalid",
  "instance": "/api/v1/incidents",
  "errors": [
    { "field": "title", "message": "Title is required" }
  ],
  "traceId": "c1a2b3d4-e5f6-7890-abcd-ef1234567890"
}
```

Standard statuses: `400`, `401`, `403`, `404`, `409`, `422`, `429`, `500`.

## 3. Authentication Contracts

### POST /api/v1/auth/register
```json
Request:  { "email": "user@corp.com", "password": "Str0ng!Pass123", "firstName": "Samira", "lastName": "Patel" }
Response (201): { "id": "...", "email": "...", "isVerified": false, "requiresMfa": false }
```

### POST /api/v1/auth/login
```json
Request:  { "email": "user@corp.com", "password": "..." }
Response (200): { "user": {...}, "requiresMfa": true, "mfaChallengeId": "..." }
```

### POST /api/v1/auth/mfa/verify
```json
Request:  { "mfaChallengeId": "...", "totpCode": "123456" }
Response (200): { "accessToken": "...", "refreshToken": "...", "user": {...}, "roles": ["technician"] }
```

### POST /api/v1/auth/refresh
```json
Request:  { "refreshToken": "..." } (via HttpOnly cookie)
Response (200): { "accessToken": "...", "refreshToken": "..." }
```

### POST /api/v1/auth/logout
```json
Response (200): { "success": true }  (revokes refresh token)
```

### GET /api/v1/auth/me
```json
Response (200): { "id": "...", "email": "...", "roles": [...], "permissions": [...], "tenant": {...} }
```

## 4. Incident Contracts

### GET /api/v1/incidents (list)
```json
Query: ?page=1&limit=20&status=new&assigneeId=uuid&categoryId=uuid&priorityId=uuid&search=email
Response (200):
{
  "data": [
    {
      "id": "uuid",
      "ticketNumber": "INC-1001",
      "title": "Email not working",
      "description": "Cannot send or receive email",
      "status": "new",
      "priority": { "id": "...", "name": "P2 - High", "level": 2 },
      "category": { "id": "...", "name": "Email/Exchange" },
      "requester": { "id": "...", "name": "Samira Patel" },
      "assignee": null,
      "aiSuggestions": {
        "categoryId": "...",
        "priorityId": "...",
        "assigneeId": "...",
        "confidence": { "category": 0.92, "priority": 0.85, "assignee": 0.78 },
        "requiresConfirmation": true
      },
      "slaDueAt": "2026-12-27T14:00:00Z",
      "slaBreached": false,
      "createdAt": "2026-12-27T09:00:00Z",
      "updatedAt": "2026-12-27T09:00:00Z"
    }
  ],
  "meta": { "total": 142, "page": 1, "limit": 20, "totalPages": 8 }
}
```

### POST /api/v1/incidents (create)
```json
Request:
{
  "title": "Email not working",
  "description": "Cannot send or receive email since 9am",
  "categoryId": "uuid",
  "priorityId": "uuid",
  "source": "portal"
}
Response (201): { "id": "...", "ticketNumber": "INC-1001", "status": "new", "slaDueAt": "..." }
```

### PATCH /api/v1/incidents/:id
```json
Request: { "status": "in_progress", "assigneeId": "uuid", "reason": "Starting investigation" }
Response (200): updated ticket
```

### POST /api/v1/incidents/:id/comments
```json
Request: { "body": "Checking Exchange logs", "isInternal": true }
Response (201): comment object
```

### POST /api/v1/incidents/:id/attachments (multipart)
Response (201): attachment metadata + download URL

### GET /api/v1/incidents/:id
Full ticket with comments, attachments, audit trail, AI suggestions, SLA status.

## 5. Problem Contracts

### GET /api/v1/problems
### POST /api/v1/problems
```json
Request: { "title": "Recurring Exchange outages", "description": "...", "linkedIncidentIds": ["uuid",...] }
```
### PATCH /api/v1/problems/:id (status: investigating → known_error → closed)

## 6. Change Contracts

### POST /api/v1/changes
### POST /api/v1/changes/:id/approve
```json
Request: { "decision": "approved", "comments": "Approved for maintenance window" }
```

## 7. Service Catalog Contracts

### GET /api/v1/catalog/services
### POST /api/v1/catalog/requests
```json
Request: { "serviceId": "uuid", "formData": { "laptopModel": "MacBook Pro", "reason": "New hire" } }
```

## 8. SLA Contracts

### GET /api/v1/sla/policies
### GET /api/v1/sla/breaches
### GET /api/v1/sla/metrics (dashboard: compliance %, avg response, avg resolution)

## 9. Knowledge Base Contracts

### GET /api/v1/kb/articles
```json
Query: ?search=printer%20offline&categoryId=uuid&status=published
```
### POST /api/v1/kb/articles (agent creates; AI-assisted generate endpoint separate)
### POST /api/v1/kb/articles/:id/feedback
```json
Request: { "helpful": true }
```

## 10. Analytics Contracts

### GET /api/v1/analytics/dashboard
```json
Response:
{
  "ticketVolumeByPriority": [{"priority":"P1","count":12},...],
  "slaCompliancePercent": 94.5,
  "avgResolutionHours": 14.2,
  "openTickets": 234,
  "breachedTickets": 8,
  "ticketsByCategory": [...]
}
```

## 11. AI Service Contracts (FastAPI, internal)

### POST /api/v1/ai/triage (sync)
```json
Request:  { "ticketId": "uuid", "title": "...", "description": "...", "tenantId": "..." }
Response:
{
  "categoryId": "uuid",
  "priorityId": "uuid",
  "assigneeId": "uuid",
  "confidence": { "category": 0.92, "priority": 0.85, "assignee": 0.78 },
  "modelVersion": "triage-v1.2",
  "latencyMs": 1240
}
```

### POST /api/v1/ai/predict (async via RabbitMQ)
```json
Request:  { "tenantId": "...", "horizonHours": 24 }
Response: { "incidentProbability": 0.23, "highRiskCategories": ["Email","Network"], "generatedAt": "..." }
```

### POST /api/v1/ai/chatbot (sync)
```json
Request:  { "message": "How do I reset VPN?", "userId": "uuid", "sessionId": "uuid" }
Response: { "reply": "...", "escalate": false, "suggestedTicket": null, "kbSources": [...] }
```

### POST /api/v1/ai/generate-kb-article
```json
Request:  { "ticketId": "uuid" }
Response: { "draftTitle": "...", "draftContent": "...", "confidence": 0.85 }
```

### GET /api/v1/ai/evaluate
```json
Response: { "model": "triage-v1.2", "accuracy": 0.91, "precision": 0.89, "recall": 0.92, "f1": 0.905, "evaluatedAt": "..." }
```

## 12. Webhooks (Outbound)

Events: `ticket.created`, `ticket.status_changed`, `ticket.assigned`, `sla.breached`, `comment.added`

```json
POST {webhook_url}
{
  "event": "ticket.status_changed",
  "timestamp": "2026-12-27T10:00:00Z",
  "data": { "ticketId": "...", "ticketNumber": "INC-1001", "oldStatus": "new", "newStatus": "assigned" }
}
```

## 13. Versioning & Deprecation Policy

- `/api/v1/` is stable; changes are additive only
- Deprecation announced 90 days in advance via `Deprecation` header
- Sunset date documented; old version returns `410 Gone` after sunset

---

**Contract Owner:** Backend Lead  
**Review:** Before every sprint that touches API
