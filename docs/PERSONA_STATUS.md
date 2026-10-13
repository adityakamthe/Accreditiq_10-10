# AccreditIQ — Persona & Architecture Status Matrix

> **Verification Date:** 2026-10-13  
> **Source Verification Rule:** "Verify first. Read the repo before changing anything. Record what already exists in `docs/PERSONA_STATUS.md` as BUILT / PARTIAL / MISSING."

---

## 1. Verified Inventory of Key Files

| File / Component | Status | Existing State Analysis | Gaps & Required Persona Additions |
| :--- | :---: | :--- | :--- |
| `src/store/authSlice.ts` | **PARTIAL** | Basic slice with `currentUser`, `isAuthenticated`, `loginError`. Reducers: `setUser`, `setLoginError`, `clearLoginError`, `logout`. Selectors for role and legacy `'Super Admin'` check. | Missing tenant_id, active org scope, capability matrix list, status, must_change_password, and MFA state. Needs alignment with new roles (`director`, `coordinator`, `principal`, `hod`, `faculty`, `platform_admin`). |
| `src/store/uiSlice.ts` | **PARTIAL** | Manages UI sidebar state, `activePanel` string union (tab switcher), and hardcoded `department: 'Electrical'` & `academicYear: '2024-25'`. | State-machine panel switching needs transition to URL-based React Router routes. Missing dynamic org tree scope selection (Group > College > Department) and cycle loading from API. |
| `src/components/layout/Sidebar.tsx` | **PARTIAL** | Implements fixed navigation arrays `NAV_ADMIN` and `NAV_FACULTY` switched by legacy `isAdmin` flag. | Missing capability-driven navigation dynamically constructed per persona from `GET /api/auth/me`. Should reflect exact permissions of Director, Coordinator, Principal, HOD, Faculty, Platform Admin. |
| `src/components/layout/TopBar.tsx` | **PARTIAL** | High-contrast light header with search, AI assistant button, profile badge, and hardcoded `DEPARTMENTS = ['Electrical', 'ENTC']`, `ACADEMIC_YEARS = ['2024-25', '2023-24', '2022-23']`. | Needs replacement of hardcoded dropdowns with persistent scope switcher breadcrumb (`Group > College > Department`) backed by API, reflecting user's memberships and active college/department. |
| `src/components/layout/DashboardShell.tsx` | **BUILT** | Clean responsive container with `TopBar`, `Sidebar`, `DeadlineBanner`, and `main` layout area. | Layout structure is built; needs integration with React Router `<Outlet />` or routed children and active persona context. |
| `src/components/ui/RoleGate.tsx` | **PARTIAL** | Simple cosmetic JSX wrapper checking `allowedRoles.includes(role)` using legacy roles. | Cosmetic only. Needs to be updated to new role types and capability-aware gating; server-side authorization and RLS remain the authoritative security boundary. |
| `src/pages/LoginPage.tsx` | **PARTIAL** | Lamp slider UI with email and password inputs, calls `POST /api/auth/login`. | Missing `login_id` input support, first-login mandatory password change flow, TOTP MFA challenge step, role-based scope redirect (`/select-scope`), and lockout messaging. |
| `src/pages/AdminPage.tsx` | **PARTIAL** | Tabs for users, roles, settings. Hardcodes 5 legacy roles (`Admin`, `NBA_Coordinator`, `HOD`, `Faculty`, `Viewer`) and manages mock users in local component `useState`. | Completely disconnected from backend API. Missing one-time credential generation & slip printing, bulk CSV import with dry run, session management, user deactivation, and admin action audit log. |
| `src/pages/FacultyDashboardPage.tsx` | **PARTIAL** | Visual layout with stat bar, assigned criteria list, tasks list, and AI trigger. | Uses unscoped mock hooks. Missing evidence needed checklist, deadlines/events owned by faculty, unread message alerts, and strict criterion assignment isolation. |
| `src/pages/DashboardPage.tsx` | **PARTIAL** | Central view rendering panels conditionally based on `activePanel` (`OverviewPanel`, `CriteriaGrid`, `GapsPanel`, `TasksPanel`, etc.). | Needs unified Oversight Dashboard architecture reusable across Director, Coordinator, Principal, and HOD with real data endpoints, intervention actions (Message, Task, Remind), and Director portfolio heatmap. |
| `src/components/layout/AIChatBot.tsx` | **PARTIAL** | Floating chat window with voice interaction; contains hardcoded third-party Vapi keys. | Lacks permission-scoped tool execution (`get_progress`, `list_overdue`, `send_message`, `create_task`), confirmation cards for write actions, Groq G2 intent routing, Groq G1 Whisper STT, and activity_log tracking. |
| `server/src/routes/auth.js` | **PARTIAL** | Express router with `POST /login` and `GET /me`. Issues 15-minute access token and sets refresh cookie. | Accepts only email (no `login_id`); lacks Argon2id/PBKDF2-210k+ hashing with transparent rehash, rate limiting, lockout, MFA verification, capability matrix in `/me`, and RLS tenant context initialization. |
| `server/src/services/authCrypto.js` | **PARTIAL** | Native Node.js `crypto` implementation of Ed25519 access tokens, HMAC refresh tokens, AES-256-GCM PII encryption, PBKDF2 (100k iterations). | Iterations need upgrade to 210,000+ SHA-512 (or Argon2id) with rehash helper; needs TOTP verification helpers and server-side refresh token family hashing/rotation. |
| `server/src/db/migrateDomains.js` | **PARTIAL** | Multi-database schema provisioner covering `aiq_core`, `aiq_evidence`, `aiq_academic`, `aiq_ai`, `aiq_ops`. | Lacks `org_nodes` & `org_closure` hierarchy, new 6-role enum, `memberships`, `criterion_assignments`, `invitations`, `refresh_tokens`, `login_events`, `admin_actions`, messaging tables, and PostgreSQL Row-Level Security policies. |

---

## 2. Inventory of New Required Capabilities & Infrastructure

| Capability / Requirement | Status | Target Workstream |
| :--- | :---: | :---: |
| Organisation Tree (`org_nodes`, `org_closure`) | **MISSING** | Workstream A |
| User Memberships & Criterion Assignments | **MISSING** | Workstream A |
| PostgreSQL Row-Level Security (RLS) on all 5 DBs | **MISSING** | Workstream A |
| Express `withTenantContext` & `authorize(capability)` middleware | **MISSING** | Workstream A |
| Admin Credential Provisioning & One-Time Slips | **MISSING** | Workstream B |
| MFA (TOTP) & First-Login Password Change Flow | **MISSING** | Workstream B |
| React Router Architecture (`/select-scope`, `/d/:deptId`, etc.) | **MISSING** | Workstream C |
| Scope-Selection Flow (Director 2-step, Coord/Principal 1-step) | **MISSING** | Workstream C |
| Persistent Scope Switcher in TopBar | **MISSING** | Workstream C |
| Reusable Oversight Dashboard (Progress, Timeline, Calendar, Faculty Table) | **MISSING** | Workstream D |
| Director Portfolio Heatmap & Comparison | **MISSING** | Workstream D |
| Real Faculty Workspace Dashboard (`/faculty`) | **MISSING** | Workstream D |
| Real Admin Console (`/admin`) with User Provisioning & System Health | **MISSING** | Workstream D |
| In-App Context-Linked Messaging & Notifications (`/api/messages`) | **MISSING** | Workstream E |
| Permission-Scoped AI Assistant with Tool Calling & Confirmation Cards | **MISSING** | Workstream F |
| Push-to-Talk Voice Interface (Groq Whisper + Speech Synthesis) | **MISSING** | Workstream F |
| Multi-Tenant Bootstrap Script (`npm run bootstrap:tenant`) | **MISSING** | Workstream G |
| Dynamic Tenant/College Branding (`org_nodes.branding`) | **MISSING** | Workstream G |
| Security Hardening (CSP, httpOnly cookies, audit trails, no client trust) | **MISSING** | Workstream I |
| Automated Persona x Capability Test Matrix & Acceptance Suites | **MISSING** | Workstream J |
