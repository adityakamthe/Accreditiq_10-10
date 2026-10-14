# AccreditIQ — Comprehensive 20-Page Application Audit (UP-0)

**Date of Audit:** October 14, 2026  
**Auditor:** Antigravity Principal Frontend Lead  
**Scope:** All 20 application views, layout shells, and core drawers.

---

## 1. Page-by-Page Audit Matrix

| # | Page / Route | File Path | Current Data Source | Role Access | Empty State | Loading & Error States | Breadcrumbs & Deep Link | Responsive Width | Universal Product Debt |
| :-: | :--- | :--- | :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| **1** | **Landing Page** (`/`) | `src/pages/LandingPage.tsx` | Static copy | Public | N/A | N/A | ❌ | ⚠️ OK (3D tilt desktop-heavy) | Unsourced marketing stats (73% fail, 47% saved); replace with measured copy. |
| **2** | **Authentication** (`/login`) | `src/pages/LoginPage.tsx` | `POST /api/auth/login` | Public | N/A | ✅ Submitting state | ❌ | ✅ Responsive | Remove hardcoded demo autofill links and credentials. |
| **3** | **First-Run Setup** (`/setup`) | *To be built (`src/pages/SetupPage.tsx`)* | System probe APIs | Public (0 tenants only) | ❌ | ❌ | ❌ | ❌ | Complete new 5-step wizard to be built in UP-2. |
| **4** | **Scope Selector** (`/select-scope`) | `src/pages/ScopeSelectionPage.tsx` | `GET /api/org/tree` | Authenticated | ⚠️ Partial | ✅ | ❌ | ⚠️ Grid wraps | Needs dynamic empty state when no cycles or departments exist. |
| **5** | **First Login Reset** (`/first-login`) | `src/pages/FirstLoginPasswordChangePage.tsx` | `POST /api/auth/first-login-change-password` | Temp token | N/A | ✅ | ❌ | ✅ | Functional; needs password strength meter enhancement. |
| **6** | **MFA Challenge** (`/mfa`) | `src/pages/MfaChallengePage.tsx` | `POST /api/auth/mfa/challenge` | MFA challenge token | N/A | ✅ | ❌ | ✅ | Functional; 6-digit TOTP input active. |
| **7** | **Executive Dashboard** (`/exec`) | `src/pages/ExecDashboardPage.tsx` | `GET /api/exec/*` | Director, Principal | ⚠️ Fallbacks | ✅ Skeletons | ❌ | ⚠️ Desktop-centric | 25 widgets need full real database queries (no fallback mocks). |
| **8** | **Unified Dashboard** (`/dashboard`) | `src/pages/DashboardPage.tsx` | React Query `useDashboardData` | All authorized roles | ⚠️ Partial | ✅ Skeletons | ❌ | ⚠️ Mixed | Remove `mockData` fallback completely; wire to real tenant zero baseline. |
| **9** | **Criterion Workspace** (`/workspace/:id`) | `src/pages/CriterionWorkspace.tsx` | `GET /api/dashboard/criterion/:id` | Custodians, Reviewers | ⚠️ Partial | ✅ | ❌ | ⚠️ Multi-column | Needs Pack-driven subcriteria and inline calculation drill-down. |
| **10** | **SAR Generator** (`/sar-generator`) | `src/pages/SARGeneratorPage.tsx` | `POST /api/ai/chat` | Custodians, Coordinators | ⚠️ Partial | ✅ | ❌ | ⚠️ Split view | Markdown text needs replacement with Tiptap + Yjs and dynamic SQL table views. |
| **11** | **SAR Marks Progress** (`/sar-progress`) | `src/pages/SARProgressPage.tsx` | `GET /dashboard/summary` | All roles | ⚠️ Partial | ✅ | ❌ | ✅ | Needs deep links to specific criteria calculation proof modals. |
| **12** | **Faculty Workstation** (`/faculty`) | `src/pages/FacultyDashboardPage.tsx` | `GET /api/auth/me` & tasks | Faculty, HOD | ⚠️ Partial | ✅ | ❌ | ⚠️ Table wide | Wire directly to course allocations, direct CO attainment, and exam paper auditor. |
| **13** | **Connect Messages** (`/messages`) | `src/pages/MessagesPage.tsx` | WebSocket & `/api/connect/*` | All roles | ✅ Empty inbox | ✅ | ❌ | ⚠️ Desktop split | Search, mentions, and call history need full server persistence. |
| **14** | **Document Search** (`/search`) | `src/pages/DocumentSearchPage.tsx` | `POST /api/vault/search` | All roles | ✅ No results | ✅ | ❌ | ✅ | Add filters by criterion, date range, and verification status. |
| **15** | **Reports & Export** (`/reports`) | `src/pages/ReportsPage.tsx` | `POST /api/export-pdf` | Coordinator, Principal | ⚠️ Partial | ✅ | ❌ | ✅ | Add pre-export linter validation checks. |
| **16** | **Platform Admin** (`/admin`) | `src/pages/AdminPage.tsx` | `GET /api/admin/users` | Platform Admin | ⚠️ Partial | ✅ | ❌ | ⚠️ Table wide | Replace manual form with universal CSV user & faculty importer. |
| **17** | **Tenant Settings** (`/settings`) | `src/pages/SettingsPage.tsx` | `GET /api/org/tree` | Admin, Leadership | ⚠️ Decorative | ✅ | ❌ | ⚠️ Tabs | Wire functional approval chain editor, retention policies, and branding updates. |
| **18** | **Part A Intake** (`/part-a`) | `src/pages/PartAPage.tsx` | `GET /api/org/tree` | Admin, Coordinator | ⚠️ Partial | ✅ | ❌ | ✅ | Make all institutional fields editable and save to `aiq_core.tenants`. |
| **19** | **Part D Declarations** (`/part-d`) | `src/pages/PartDPage.tsx` | Statutory sign-offs | Principal, HODs | ⚠️ Hardcoded names| ✅ | ❌ | ✅ | Purge hardcoded names; bind to authenticated user signatures. |
| **20** | **Global Drawers & Modals** | `src/components/*` | Dynamic APIs | Contextual | ⚠️ Partial | ✅ | ❌ | ⚠️ Mixed | Add global Command Palette (`Cmd+K`) and universal Calculation Drawer. |

---

## 2. Global Frontend Architecture Enhancements Needed
1. **Migration to `BrowserRouter`**:
   - Eliminate `/#/` URLs across all links, navigations, and redirects in `src/App.tsx`.
   - Update Vite dev server and Express backend to serve `index.html` on unmatched routes.
2. **Persistent Global Command Palette (`Cmd+K`)**:
   - Accessible from any screen; supports fast jumping to criteria C1–C9, faculty profiles, vault documents, and common actions.
3. **Universal Component System Standardization**:
   - Build a reusable virtualized `DataTable` component to replace custom table implementations on Admin, Faculty, and Reports pages.
   - Standardize all modal dialogs with focus trapping and ESC-to-dismiss behavior for WCAG 2.1 AA compliance.
4. **Clean Zero-Tenant Experience**:
   - Ensure every page renders a visually polished, non-empty empty state when no data exists, prompting users with the appropriate onboarding step.
