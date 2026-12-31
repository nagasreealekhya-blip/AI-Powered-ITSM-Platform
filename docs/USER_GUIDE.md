# User Guide — ResolveIQ

ResolveIQ serves three kinds of users: **end users** (request help), **agents/leads** (resolve work), and
**administrators** (configure the platform). Sign in with one of the demo accounts; the UI adapts to your role.

---

## 1. Signing in

1. Open the web app (`http://localhost:5173` in development or `http://localhost:8080` in Docker).
2. Enter your email and password, or click a one-click demo card.
3. Use the same credentials if the API asks for a bearer token (handled automatically by the web app).

The left sidebar groups modules into **Overview**, **ITSM Processes**, **Insights** and **System**.
The top bar provides global search, **New Incident**, **Ask AI**, theme toggle, notifications and your profile.

---

## 2. End users

### Report an incident
- Click **New Incident** (top right) or go to **Incidents → New**.
- Add a clear title and description. Click **✨ Analyze** to let AI suggest category, impact, urgency,
  priority and an assignee. Adjust anything and submit.
- Open **Incidents** to track your tickets; click a row for full detail.

### Request a service
- Go to **Service Catalog**, pick a service (e.g. VPN Access, Password Reset, New Laptop).
- Fill the dynamic form and submit. Track it under **Requests**, where approvals and fulfilment notes appear.

### Use the Knowledge Base
- Open **Knowledge Base**, search or browse categories, and read published articles.
- On an article, mark it helpful/not helpful. Use the **Ask the knowledge assistant** box for cited answers.

### Stay informed
- The bell shows unread notifications; click one to jump to the related ticket.
- Open **Notifications** for the full history and **Profile → Notification preferences** to choose alerts.

---

## 3. Agents and team leads

### Incident board
- **Incidents** defaults to a filterable table; switch to the **Kanban** icon for status columns.
- Use filters for status, priority, category and assignee; search by number/title/description.
- Click a ticket to open the **Incident Detail** workspace.

### Working an incident
- **Move to** buttons advance the ticket through the validated workflow
  (`NEW → TRIAGED → IN_PROGRESS → PENDING → RESOLVED → CLOSED`, with **REOPENED**).
- When resolving, add a **resolution summary** (used later for knowledge generation).
- The **Activity** tab holds the description, public replies and **internal notes** (toggle the lock).
- Attach files in **Files**; review the **History** tab for every field change.
- Use **Watch** to follow a ticket.

### AI Assistant (inside a ticket)
Open the **AI Assistant** tab and run:
- **Troubleshoot** — numbered diagnostic steps with KB citations.
- **Draft reply** — a customer-ready response you can insert into the composer.
- **Find duplicates** — similar open incidents with similarity scores and quick links.
- **Root cause** (leads/staff) — cross-ticket pattern analysis.

### Problems, changes and CMDB
- **Problems**: record root cause, workarounds and known errors; link incidents.
- **Changes**: create a change with risk/impact, implementation, **rollback plan**, schedule and CAB approval;
  track tasks and the post-implementation review.
- **CMDB & Assets**: manage assets and configuration items; open the **Dependency Graph** tab to visualize relationships.

### SLA
- **SLA & Escalations** shows policies, breach records, escalation rules and business calendars.
- Breached/at-risk tickets are highlighted in the list and on the dashboard; the scanner runs every minute.

### Knowledge authoring
- In **Knowledge Base → New article** (staff), write Markdown or click **Generate with AI** from a topic/incident,
  review, set category/status and publish.

---

## 4. Managers

- **Dashboard** gives live KPIs, 14-day trend, status/priority/category charts, technician workload and AI insights.
- **Reports & Analytics** provides the same metrics, agent performance and **CSV export** for every domain.
- Use **AI Operational Insights** (Dashboard → Generate) for recurring-cause and recommendation summaries.

---

## 5. The global AI Copilot

The floating **✨** button (or **Ask AI**) opens a chat drawer. It can answer how-to questions, summarize
operations using live counts, find knowledge and similar tickets, and suggest where to navigate.
Answers that use the knowledge base include clickable source chips.

---

## 6. Personal settings

**Profile** lets you view your role/team, change your password (this signs out all sessions), and manage
notification preferences. Use the moon/sun icon in the top bar for dark mode.
