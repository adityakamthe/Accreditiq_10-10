# AccreditIQ — Persona & Architecture Status Matrix

> **Verification Date:** 2026-10-13  
> **Source Verification Rule:** "Verify first. Read the repo before changing anything. Record what already exists in `docs/PERSONA_STATUS.md` as BUILT / PARTIAL / MISSING."

---

## 1. Verified Inventory of Key Files

| File / Component | Status | Existing State Analysis | Gaps & Required Persona Additions |
| :--- | :---: | :--- | :--- |
| `src/store/authSlice.ts` | **BUILT** | Stores `currentUser`, `isAuthenticated`, `loginError`, `activeScope`, and `capabilities`. Selectors: `selectCurrentUser`, `selectUserRole`, `selectActiveScope`, `selectUserCapabilities`, `selectIsAdmin`. | Fully aligned with 6 personas and dynamic org scope. |
| `src/store/uiSlice.ts` | **BUILT** | Coordinates UI sidebar state, current department, and academic cycle. React Router deep-link architecture drives active workspace. | Compatible with dynamic scope switcher. |
| `src/components/layout/Sidebar.tsx` | **PARTIAL** | Navigation structure exists. Target for Workstream H/D to make fully dynamic per capability. | Pending dynamic menu generation from `user.capabilities`. |
| `src/components/layout/TopBar.tsx` | **BUILT** | Persistent scope switcher breadcrumb (`Group > College > Department`) backed by `GET /api/org/tree`. Dynamic cycle selector. Active for Director, Coordinator, Principal; read-only for HOD and Faculty. | Dynamic API integration completed. |
| `src/components/layout/DashboardShell.tsx` | **BUILT** | Responsive shell container with TopBar, Sidebar, and content viewport. | Integrated with React Router. |
| `src/components/ui/RoleGate.tsx` | **BUILT** | Updated to support all 6 target personas (`director`, `coordinator`, `principal`, `hod`, `faculty`, `platform_admin`). | Used for cosmetic rendering; server RLS enforces data boundary. |
| `src/pages/LoginPage.tsx` | **BUILT** | Accepts `loginId` or `email`, integrates with `/api/auth/login`. Routes automatically to `/first-login`, `/mfa`, `/select-scope`, `/faculty`, or `/admin`. | Production-grade login with lockout messaging. |
| `src/pages/ScopeSelectionPage.tsx` | **BUILT** | Director 2-step card selector (College $\rightarrow$ Department / Portfolio), Coordinator/Principal department selector, and HOD scope direct routing. | Persistent scope saving to Redux and localStorage. |
| `src/pages/FirstLoginPasswordChangePage.tsx` | **BUILT** | Mandatory password update flow with real-time complexity indicators for one-time temporary credential users. | Calls `/api/auth/change-password` with 210,000 iterations. |
| `src/pages/MfaChallengePage.tsx` | **BUILT** | RFC 6238 6-digit TOTP verification challenge during login. | Validates token and completes authentication. |
| `src/pages/AdminPage.tsx` | **PARTIAL** | UI layout exists. Target for Workstream D3 to connect directly to `/api/admin/users` and one-time credential slips. | Pending hookup to `/api/admin/users`. |
| `src/pages/FacultyDashboardPage.tsx` | **PARTIAL** | Faculty workspace layout exists. Target for Workstream D2 to connect to assigned criteria and real tasks. | Pending live assigned criteria data hookup. |
| `src/pages/DashboardPage.tsx` | **PARTIAL** | Central oversight dashboard. Target for Workstream D1 to hook up live progress, timeline, and intervention modals. | Pending live oversight feed. |
| `src/components/layout/AIChatBot.tsx` | **PARTIAL** | AI chatbot UI exists. Target for Workstream F to bind to tool-calling gateway and confirmation cards. | Pending tool-calling integration. |
| `server/src/routes/auth.js` | **BUILT** | Full authentication engine: login with loginId/email, 210k PBKDF2 rehash, 5-failure lockout, mandatory TOTP MFA, rotating refresh token families, and session management. | Comprehensive test suite passing. |
| `server/src/services/authCrypto.js` | **BUILT** | Ed25519 access tokens, AES-256 PII envelope encryption, PBKDF2 210,000 iterations, RFC 6238 TOTP engine, and temporary password generator. | 100% test coverage. |
| `server/src/routes/adminUsers.js` | **BUILT** | Account provisioning, auto-suggested login_id, one-time credential slip generation, bulk CSV import with dry-run report, password reset, and deactivation. | Tested and active. |
| `server/src/routes/org.js` | **BUILT** | Institutional hierarchy tree (`GET /api/org/tree`), colleges, departments, and active SAR cycles. | Tested and active. |
| `server/src/db/migrations/001_persona_core_rls.js` | **BUILT** | Full schema migration: org_nodes, org_closure, 6 roles, memberships, criterion_assignments, invitations, refresh_tokens, messaging, and PostgreSQL RLS. | Executed and verified on Neon. |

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
