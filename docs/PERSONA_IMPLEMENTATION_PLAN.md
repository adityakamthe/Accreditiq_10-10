# AccreditIQ — Persona & Role-Based Access Architecture

## Master Implementation Plan (Workstreams A to J)

> **Document Version:** 1.0
> **Status:** Approved for Sequential Execution
> **Target Framework:** NBA GAPC V4.0 (Universal Multi-Tenant Institutional Model)
> **Foundational Standard:** "Verify first. Read the repo before changing anything. One workstream at a time, in order (A to J). After each: run tests, commit as PERSONA-`<letter>`: summary, report what changed and what is blocked."

---

## 1. Executive Intent & Architecture Overview

This implementation plan translates the Founder's handwritten specification into an enterprise-grade, multi-tenant, capability-governed accreditation management platform.

### 1.1 The Six Core Personas & Access Boundaries

1. **NBA Director (Group Level)**:
   - **Scope:** Group-wide across all colleges and departments.
   - **Login & Navigation Flow:** Authenticates $\rightarrow$ Selects College $\rightarrow$ Selects Department (or views College Portfolio) $\rightarrow$ Lands on Oversight Dashboard.
   - **Oversight Features:** Department progress & readiness, activity timeline ("What has happened"), calendar of upcoming events/deadlines, assigned faculty & work done table.
   - **Intervention:** Cannot edit academic text; directly messages faculty/coordinators if issues are spotted; personalized voice/chat AI assistant scoped to group.
2. **NBA Coordinator (College Level)**:
   - **Scope:** Own college, all departments.
   - **Login & Navigation Flow:** Authenticates $\rightarrow$ Selects Department of own college $\rightarrow$ Lands on Oversight Dashboard.
   - **Actions:** Progress tracking, task assignment/reassignment, criterion narrative editing, evidence upload, Coordinator-tier approval, audit simulation & SAR export.
3. **Principal (College Level)**:
   - **Scope:** Own college, all departments (same features as Coordinator).
   - **Additional Powers:** Principal-tier approval gate and official Part D Declaration signing.
4. **Head of Department (HOD - Department Level)**:
   - **Scope:** Own department(s) only (locked; cannot switch to other departments).
   - **Actions:** Oversight Dashboard for own department, HOD-tier criterion approval, faculty task management, department-level Part D co-signing.
5. **Faculty (Criterion Level)**:
   - **Scope:** Assigned criteria within own department.
   - **Login Flow:** Lands directly on personal `/faculty` dashboard.
   - **Actions:** Criterion workspaces for assigned criteria only, personal tasks, evidence upload, response drafting.
6. **Platform Admin (IT / Security Level)**:
   - **Scope:** Identity, provisioning, and infrastructure operations.
   - **Actions:** Creates user accounts, generates one-time credential slips, assigns roles and org nodes, manages sessions.
   - **Shielding:** Strictly prohibited from viewing academic content (narratives, student PII, evidence files).

---

## 2. Invariants & Definitions of Done

1. **Authorization Authority:** All permissions and data access are enforced on the server via JWT capability claims and PostgreSQL Row-Level Security (RLS). UI component hiding is strictly cosmetic.
2. **Zero-Demo Real-World Policy:** No hardcoded mock users (`MOCK_USERS`), demo credentials, or hardcoded institute names in source code. Demo fixtures run exclusively via `npm run seed:demo`, which strictly terminates if `NODE_ENV === 'production'`.
3. **Secret Hygiene:** Secrets, tokens, and temporary passwords never appear in source code, client bundles, or unmasked logs.
4. **AI Safety Contract:** The AI assistant operates strictly within the calling user's RLS and capability boundary. Read tools enforce caller tokens; write actions (`send_message`, `create_task`, `send_reminder`) require explicit, user-confirmed modal cards.
5. **Quality Gate per Workstream:**
   - Additive database migrations only (expand-only).
   - Zod schema validation on every API endpoint.
   - Automated unit/permission tests passing before commit.
   - Git commit message formatted strictly as `PERSONA-<letter>: <summary>`.
   - Progress report detailing files changed, tests run, blockers, and docs vs code diffs.

---

## 3. Sequential Workstream Breakdown (A to J)

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                      EXECUTION PHASING SEQUENCE                             │
└─────────────────────────────────────────────────────────────────────────────┘
  [Workstream A] Org Model, Tenancy, Closure Tree & Database RLS
        │
  [Workstream B] Authentication, Provisioning & One-Time Credential Slips
        │
  [Workstream C] React Router & Persona Scope-Selection Flow
        │
  [Workstream D] Oversight Dashboard, Faculty Workspace & Admin Console
        │
  [Workstream E] Context-Linked Messaging & Real-Time Notifications
        │
  [Workstream F] Permission-Scoped AI Assistant & Voice Control
        │
  [Workstream G] Universality, Tenant Bootstrap & Dynamic Branding
        │
  [Workstream H] Frontend Structure, Dynamic Nav & TanStack Query Integration
        │
  [Workstream I] Security Hardening & Privilege Escalation Defenses
        │
  [Workstream J] Comprehensive Persona Test Matrix & Acceptance Walkthrough
```

---

### Workstream A: Organisation Model, Roles, Tenancy and RLS

**Commit Tag:** `PERSONA-A: org nodes closure tree, roles enum, memberships and rls policies`

#### A.1 Database Schema Extensions (`server/src/db/migrateDomains.js` & migrations)

- **Organisation Tree:**
  - `org_nodes(id UUID, tenant_id UUID, parent_id UUID, type VARCHAR, name VARCHAR, code VARCHAR, branding JSONB)` where type is `group | college | department | program`.
  - `org_closure(ancestor_id UUID, descendant_id UUID, depth INTEGER)` closure table for fast sub-tree queries.
- **User Schema Refactor:**
  - `users(id, tenant_id, login_id UNIQUE, email, name, status, must_change_password, mfa_enabled, mfa_secret, last_login_at, locked_until, failed_login_attempts)`.
  - Deprecate old 5-role column; introduce 6 roles: `director, coordinator, principal, hod, faculty, platform_admin`.
- **Memberships & Assignments:**
  - `memberships(id, user_id, org_node_id, role)` supporting multi-role/multi-dept assignments.
  - `criterion_assignments(id, user_id, department_id, criterion_id, sub_criterion_code, assigned_by, due_date)`.
- **Invitations & Sessions:**
  - `invitations(id, user_id, token_hash, temp_password_hash, expires_at, used_at, issued_by)`.
  - `refresh_tokens(id, user_id, family_id, token_hash, expires_at, revoked_at, replaced_by, device_info)`.
- **Audit Trails:**
  - `login_events(id, user_id, ip, device, outcome, at)`.
  - `admin_actions(id, admin_user_id, action_type, target_user_id, metadata, created_at)` in `aiq_ops`.

#### A.2 PostgreSQL Row-Level Security (RLS)

- Enable `ALTER TABLE ... ENABLE ROW LEVEL SECURITY;` across all tables in `aiq_core`, `aiq_evidence`, `aiq_academic`.
- Define session config variables:
  - `app.tenant_id`: calling tenant UUID.
  - `app.user_id`: calling user UUID.
  - `app.role`: user role enum.
  - `app.node_ids`: comma-delimited visible node UUIDs resolved via `org_closure`.
  - `app.criteria`: comma-delimited assigned criteria (for faculty).
- Enforce RLS policies ensuring HODs only see their departments, Faculty only see their department/assigned criteria, Coordinators/Principals see their college nodes, and Directors see their entire group.

#### A.3 Server Middleware (`server/src/middleware/authContext.js`)

- `withTenantContext`: opens transaction, executes `SET LOCAL app.tenant_id = ...; SET LOCAL app.user_id = ...; SET LOCAL app.role = ...; SET LOCAL app.node_ids = ...;`
- `authorize(capability)`: checks caller's capabilities against the matrix in section 2.4.

---

### Workstream B: Authentication and Account Provisioning

**Commit Tag:** `PERSONA-B: admin account provisioning, one-time credential slips, argon2/pbkdf2 and totp mfa`

#### B.1 Admin Account Creation API (`/api/admin/users`)

- Platform Admin creates user: `login_id` (auto-suggested: `first.last` or employee code, editable), email, name, role, org scope (college/departments), assigned criteria.
- One-time temporary password generator (cryptographically secure 12-char alphanumeric + symbols).
- Generates credential slip data: one-time display in UI with copy/print format.
- Temporary password stored as hash in `invitations` table with default 72-hour expiry.

#### B.2 Authentication Engine Upgrades (`server/src/services/authCrypto.js` & `server/src/routes/auth.js`)

- Support login via either `login_id` or `email` + `password`.
- Password hashing upgraded to PBKDF2-SHA512 at 210,000+ iterations with transparent rehash on login.
- Timing-safe hash comparison (`crypto.timingSafeEqual`).
- Per-account and per-IP rate limiting; account lockout after 5 consecutive failures with admin unlock.
- Ed25519 access token (15 mins) payload: `sub`, `tenant`, `role`, `memberships`, `scope` (`collegeId`, `departmentId`).
- Refresh token rotation: family ID tracking with automatic family revocation upon reuse.
- MFA (TOTP) enforcement for `director`, `coordinator`, `principal`, `platform_admin`.

---

### Workstream C: React Router & Persona Scope-Selection Flow

**Commit Tag:** `PERSONA-C: react router integration, persona scope selection and persistent topbar switcher`

#### C.1 Routing Architecture (`src/App.tsx` & React Router)

- Replace `activePanel` state-machine with URL routes:
  - `/login`: authentication entry.
  - `/first-login`: forced password change & MFA onboarding.
  - `/mfa`: TOTP challenge.
  - `/select-scope`: persona scope picker.
  - `/d/:departmentId/*`: department workspace.
  - `/director`: director portfolio view.
  - `/faculty`: faculty personal workspace.
  - `/admin/*`: platform admin console.

#### C.2 Scope-Selection Screens

- **Director (`/select-scope` Step 1 & 2):**
  - Step 1: Select College card (college name, readiness ring, active risks, overdue tasks).
  - Step 2: Select Department card (or "All Departments" portfolio).
- **Coordinator & Principal (`/select-scope`):**
  - Select Department card within own college (plus "All Departments").
- **HOD:**
  - Auto-redirects directly to own department; displays department picker only if assigned multiple departments.
- **Faculty & Admin:**
  - Faculty $\rightarrow$ `/faculty`; Admin $\rightarrow$ `/admin`.

#### C.3 Persistent TopBar Scope Switcher

- Breadcrumb switcher: `[Group] > [College Dropdown] > [Department Dropdown]`.
- Persists user's last selected scope in `localStorage` and user preferences.
- Shows read-only text for HOD and Faculty.
- Hardcoded department/year arrays removed; loaded dynamically from API.

---

### Workstream D: Persona Dashboards

**Commit Tag:** `PERSONA-D: unified oversight dashboard, faculty workspace and academic-shielded admin console`

#### D.1 Unified Oversight Dashboard (Department View)

- Reusable across Director, Coordinator, Principal, and HOD:
  - **Progress:** Real readiness ring and C1–C9 criteria cards from live API data.
  - **What Has Happened:** Chronological activity timeline with criterion and actor filters.
  - **Upcoming:** Departmental calendar with event proof gate status, task due dates, and SAR deadlines.
  - **Assigned Faculty & Work Done:** Table of faculty members with criteria assigned, completion %, evidence uploaded, overdue tasks, and status indicator.
  - **Intervention Modals:** Row-level action buttons for "Message", "Create Task", "Request Revision", "Send Reminder".
- **Director Portfolio Mode:** College-wide heatmap, readiness comparison vs group average, top risks.
- **Approval Queues:** HOD tier, Coordinator tier, and Principal tier approval/return drawers.

#### D.2 Faculty Personal Dashboard (`/faculty`)

- Filtered to assigned criteria only.
- My Tasks queue with priority and due dates.
- Evidence Still Needed checklist per criterion.
- Upcoming deadlines and owned calendar events.
- Unread messages box.
- Direct links to assigned criterion workspaces.

#### D.3 Platform Admin Console (`/admin`)

- User management table with filters (role, college, department, status).
- User creation & credential issuance drawer with printable slip.
- Bulk CSV import with dry-run validation error report.
- Session list with instant device revocation and emergency deactivate.
- System Health monitor (DB connection pool metrics, AI gateway status, queue depths).
- Strictly shielded: zero academic content (no student data, narratives, or evidence files).

---

### Workstream E: Context-Linked Messaging & Notifications

**Commit Tag:** `PERSONA-E: context-linked messaging threads and database-backed notification center`

#### E.1 Data Model & Endpoints

- Tables: `message_threads`, `messages`, `message_recipients`, `notifications`.
- Endpoints:
  - `POST /api/messages`: start thread or send message.
  - `GET /api/messages/threads`: fetch threads for current user in scope.
  - `POST /api/messages/:threadId/read`: mark thread read with receipt.
  - `GET /api/notifications`: unread and recent notifications.
  - `POST /api/notifications/read`: mark notifications read.
- **Context Attachment:** Messages carry optional `contextType` (`criterion | task | event | faculty`) and `contextId`, allowing the recipient to click directly to the item.
- **Scope Verification:** Server enforces that users can only message individuals within their permitted org tree.

---

### Workstream F: Permission-Scoped AI Assistant & Voice Control

**Commit Tag:** `PERSONA-F: permission-scoped ai assistant, tool calling with confirmations and whisper ptt`

#### F.1 Tool Calling Architecture (`server/src/services/aiTools.js`)

- Every tool call executes with the calling user's JWT token, inheriting RLS and capability constraints:
  - **Read Tools:** `get_progress(scope)`, `list_overdue(scope)`, `who_is_assigned(criterion)`, `faculty_work_summary(user)`, `upcoming_events(scope)`, `open_criterion(id)`, `readiness_drivers(scope)`.
  - **Write Tools (Confirmation Required):** `send_message(user, text)`, `create_task(...)`, `send_reminder(user, task)`.
- UI renders an explicit **Confirmation Card** showing recipient, payload, and consequences before any write tool is executed.

#### F.2 Voice & Gateway Upgrades

- Voice model: Push-To-Talk (PTT) by default with browser speech recognition & synthesis; Groq G1 Whisper STT.
- Remove hardcoded Vapi keys from codebase; transition Vapi to optional adapter.
- Log every assistant execution in `ai_runs` and `activity_log` with original utterance.

---

### Workstream G: Universality, Tenant Bootstrap & Dynamic Branding

**Commit Tag:** `PERSONA-G: tenant bootstrap script, dynamic branding and universal framework engine`

#### G.1 Tenant Bootstrap

- CLI script: `npm run bootstrap:tenant`:
  - Prompts for Group Name, First College Name, Platform Admin Email.
  - Creates tenant, root org nodes, and initial platform_admin account.
  - Outputs one-time master login credentials.
- First-run web wizard if no tenant exists.

#### G.2 Dynamic Branding & Universality

- Tenant/College branding loaded from `org_nodes.branding` (institution name, logo URL, colors).
- Eradicate hardcoded institute strings ("BSCOER", specific faculty names) from UI, prompts, and PDF exports.
- Remove unverified landing page statistics.

---

### Workstream H: Frontend Structure & State Modernization

**Commit Tag:** `PERSONA-H: tanstack query migration, dynamic capability navigation and a11y compliance`

#### H.1 Dynamic Navigation Engine

- Single unified sidebar generator driven by `GET /api/auth/me` capabilities.
- Redux Toolkit retained for auth and local UI state; server state migrated to TanStack Query.
- Loading skeletons, empty states, and permission-denied pages (`403 Forbidden`) across all routes.
- WCAG 2.1 AA accessibility compliance: keyboard navigation, visible focus indicators, screen-reader labels.

---

### Workstream I: Security Hardening & Privilege Defense

**Commit Tag:** `PERSONA-I: security hardening, csrf/csp defenses and hash-chained audit logging`

#### I.1 Privilege Escalation Prevention

- Strict validation: users cannot grant roles higher than their own capability.
- Admin completely blocked from reading academic records or decrypting student PII.
- httpOnly, Secure, SameSite cookies for refresh tokens.
- Content-Security-Policy (CSP) headers and rate-limit shields.
- Cryptographic hash-chained `activity_log` for all administrative and accreditation events.

---

### Workstream J: Comprehensive Test Matrix & Acceptance Walkthrough

**Commit Tag:** `PERSONA-J: automated persona test matrix, rls isolation tests and acceptance walkthrough`

#### J.1 Automated Verification Suites

- **Persona x Capability Matrix:** Test all endpoints against the 6 roles; verify 200 vs 403 status.
- **Scope Isolation:** Verify HOD A cannot access Dept B data; Faculty cannot write unassigned criteria; Admin cannot read narratives.
- **Auth Integrity:** Lockout, refresh token rotation, family revocation upon reuse, expired temporary password refusal.
- **RLS Cross-Tenant Tests:** Confirm zero data leakage across distinct tenant IDs.

#### J.2 Manual Acceptance Walkthrough

- End-to-end walkthrough across Admin $\rightarrow$ Director $\rightarrow$ Coordinator $\rightarrow$ Principal $\rightarrow$ HOD $\rightarrow$ Faculty $\rightarrow$ Second Tenant.
- Capture acceptance evidence and store in `docs/persona-acceptance/`.

---

## 4. Execution Plan Summary

| Workstream  | Key Deliverables                                       | Verification Command         | Commit Tag         |
| :---------- | :----------------------------------------------------- | :--------------------------- | :----------------- |
| **A** | Org tree, RLS policies, memberships, middleware        | `node server/src/testA.js` | `PERSONA-A: ...` |
| **B** | Credential slips, PBKDF2/Argon2, TOTP MFA, lockout     | `node server/src/testB.js` | `PERSONA-B: ...` |
| **C** | React Router, scope selection screens, TopBar switcher | `npm run test`             | `PERSONA-C: ...` |
| **D** | Oversight Dashboard, Faculty Workspace, Admin Console  | `npm run test`             | `PERSONA-D: ...` |
| **E** | Context messaging, notification center, receipts       | `node server/src/testE.js` | `PERSONA-E: ...` |
| **F** | AI tool calling, write confirmations, Whisper voice    | `node server/src/testF.js` | `PERSONA-F: ...` |
| **G** | Tenant bootstrap, dynamic branding, universal pack     | `npm run bootstrap:tenant` | `PERSONA-G: ...` |
| **H** | TanStack Query migration, capability nav, a11y         | `npm run build`            | `PERSONA-H: ...` |
| **I** | Security hardening, CSP, hash-chained activity log     | `node server/src/testI.js` | `PERSONA-I: ...` |
| **J** | Persona test matrix, isolation tests, acceptance walk  | `npm test`                 | `PERSONA-J: ...` |
