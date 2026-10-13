# AccreditIQ — Executive Dashboard Audit & Status

**Audit Date:** October 2026  
**Auditor:** Lead Engineer  
**Scope:** Investigation of current dashboard components, data sources, mock logic, and fallbacks to prepare for Executive Dashboards (`director` and `principal` oversight personas).

---

## 1. Component & Service Inventory

| Component / File | Location | Exists | Real / Mock Status | Key Findings & Required Changes |
| :--- | :--- | :---: | :--- | :--- |
| **`DashboardPage.tsx`** | `src/pages/DashboardPage.tsx` | ✅ Yes | Hybrid (Calls Hooks) | General department-level dashboard shell. Lacks group-level overview, comparative views, decision queue, executive burn-up chart, and role-based authoring gating. Needs new `/exec` and `/exec/:nodeId` dedicated executive routes. |
| **`ReadinessRing.tsx`** | `src/components/charts/ReadinessRing.tsx` | ✅ Yes | Real Recharts Gauge | Reads from `useReadinessScore()` and `useKPIs()`. Hardcoded single-color breakpoints; lacks estimated score range bar (low-to-high band with "estimate, not an NBA result" disclaimer), calculation drawer trigger, and trend comparison chips. |
| **`MarksDistributionChart.tsx`** | `src/components/charts/MarksDistributionChart.tsx` | ✅ Yes | Real Recharts Bar | Renders C1–C9 max vs scored marks. Lacks target lines, bullet chart semantics, cluster subtotals, and drill-down into gap drivers. |
| **`RiskHeatmap.tsx`** | `src/components/charts/RiskHeatmap.tsx` | ✅ Yes | Heuristic on Criteria | Categorizes criteria into Critical/High/Med/Low based on simple thresholds (`completionPct === 0`, `evidenceCount < 50%`). Needs genuine multi-dimensional risk matrix (missing evidence, overdue tasks, low attainment, expiring docs, unapproved items). |
| **`EvidenceHealthBar.tsx`** | `src/components/dashboard/EvidenceHealthBar.tsx` | ✅ Yes | **Mock Heuristics** | Contains hardcoded heuristic estimates (`flagged = Math.floor(missing * 0.3)`). Must be replaced with real database queries against `documents` and `evidence_links` verifying status, expiration, and approvals. |
| **`CriteriaGrid.tsx`** | `src/components/dashboard/CriteriaGrid.tsx` | ✅ Yes | Real Queries | Renders C1–C9 grouped by clusters with cluster averages. Needs executive view-as-table alternative, keyboard navigation, and click-through drill-downs. |
| **`CriterionCard.tsx`** | `src/components/dashboard/CriterionCard.tsx` | ✅ Yes | Real Queries | Displays criterion status, scored marks, and progress bar. Authoring actions need to be hidden/disabled for Executive personas (`director`, `principal`). |
| **`ActivityFeed.tsx`** | `src/components/dashboard/ActivityFeed.tsx` | ✅ Yes | Real `aiq_ops` Feed | Queries `activity_log`. Needs date grouping, filtering by person/criterion/event-type, and day-by-day stacked change breakdown. |
| **`AIInsightsPanel.tsx`** | `src/components/dashboard/AIInsightsPanel.tsx` | ✅ Yes | Real + Heuristic Rule | Basic heuristic insights generation. Needs code-driven rule engine (deterministic findings) with AI restricted to language synthesis only over verified figures. |
| **`GapsPanel.tsx`** | `src/components/dashboard/GapsPanel.tsx` | ✅ Yes | Real Criteria Queries | Derives gaps from `cr.completion_pct < 100`. Lacks waterfall visualization (Marks at Risk) showing path from current estimated score to maximum. |
| **`TasksPanel.tsx`** | `src/components/dashboard/TasksPanel.tsx` | ✅ Yes | Real DB Tasks | Queries `tasks` table. Allows task assignment and filtering. Authoring controls (create/edit) must be locked for Director and Principal. |
| **`useDashboardData.ts`** | `src/hooks/useDashboardData.ts` | ✅ Yes | Real TanStack Queries | Hooks for criteria, readiness, tasks, activity, gaps, KPIs. Needs scope-awareness (`nodeId`, `cycleId`, `timeRange`), executive endpoints integration, and removal of any fallback mocks. |
| **`server/src/routes/dashboard.js`** | `server/src/routes/dashboard.js` | ✅ Yes | Real Routes | Exposes `/summary`, `/gaps`, `/tasks`, `/activity`, `/ai-readiness`. Accepts `cycleId` query param. Lacks scope-based authorization (`authorize('exec.view')`), node-level resolution, and caching. |
| **`server/src/services/dashboardService.js`** | `server/src/services/dashboardService.js` | ✅ Yes | Real DB with **Fallback Artifacts** | Computes readiness from `criterion_responses` and `evidence_links`. Has legacy mock fallbacks (`cycleId === 'mock'`) which must be eliminated. |
| **`server/src/routes/simulation.js`** | `server/src/routes/simulation.js` | ✅ Yes | Real Queries | Evaluates C1–C9 against NBA thresholds (Y/C/W/D). Needs read-only executive integration for audit readiness chips. |
| **`server/src/calculators/nbaCalculators.js`** | `server/src/calculators/nbaCalculators.js` | ✅ Yes | **100% Deterministic Code** | Complete suite of 11 golden calculators with steps and warnings. Fully verified by tests. Serves as ground truth for executive fact sheet and score drivers. |

---

## 2. Invariants & Rules Established

1. **Delete All Mock Fallbacks:** No `cycleId === 'mock'` or synthetic fallback fixtures in `dashboardService.js` or `useDashboardData.ts`.
2. **Real Data Only:** Empty states must explain what is missing and who is responsible for adding it.
3. **Math is Code, Language is Model:** Numerical calculations come from `nbaCalculators.js` and SQL aggregations; AI gateway only generates explanations around explicit figures.
4. **Never Imply an Official Result:** All score projections must be labeled "estimate, not an NBA result" with confidence intervals.
5. **Role Boundary Enforcement:** Director and Principal get `exec.*` capability; authoring actions return 403 on backend and are hidden in the frontend unless `principal_can_author` tenant setting is true.
