# AccreditIQ — Implementation & Build Status Baseline (WP-0)

**Date of Audit:** October 13, 2026  
**Baseline Standard:** NBA GAPC V4.0 Tier-II Undergraduate Engineering Programs  
**Auditor:** Antigravity Pair Programming Engine  
**Status Legend:**
- **BUILT**: Implemented in code, tested, and actively functional.
- **PARTIAL**: Partially implemented, scaffolded, has mock fallbacks, or lacks full server-side/tenant enforcement.
- **MISSING**: Not implemented in code; only described in documentation or absent.

---

## 1. Executive Summary: Verified Ground Truth

The master documentation describes an advanced, end-to-end enterprise accreditation intelligence platform. Code-level verification reveals the following actual baseline:
- **Core Strengths Built**:
  - 5-Domain Neon PostgreSQL database connection pool (`aiq_core`, `aiq_evidence`, `aiq_academic`, `aiq_ai`, `aiq_ops`).
  - Cryptographic engine (`authCrypto.js`): Ed25519 asymmetric access JWTs (15 min), rotating refresh tokens, PBKDF2-SHA512 password hashing, AES-256-GCM envelope encryption for student PII.
  - 6-Pool AI Gateway (`aiGateway.js`): Mistral (M1, M2, M3) and Groq (G1, G2, G3) key pools with automated fallback and `ai_runs` audit ledger logging.
  - Hybrid RRF vector + full-text search (`ingestService.js`): pgvector (1024-dim Mistral embeddings) + PostgreSQL `tsvector` with Reciprocal Rank Fusion.
  - Backblaze B2 S3 storage integration (`storageService.js`) with SHA-256 hashing on upload.
  - 11 Pure deterministic mathematical calculators in `nbaCalculators.js` with step-by-step trace generation.
  - Natural Language Inference (NLI) claim verification via Groq G3 (`claims.js`, `ClaimVerificationModal.tsx`).
  - Bloom's Taxonomy cognitive auditor (`ExamBloomAuditor.tsx`, `ai.js`).
  - Pre-audit Event Proof Gate EVD-07 (`events.js`, `EventsPanel.tsx`) requiring 3 proof types (`ATTENDANCE`, `GEOTAG_PHOTO`, `REPORT`).
  - 5-Tier approval ledger state machine (`approvals.js`).
  - Rule-based visiting committee audit simulator (`simulation.js`, `AuditSimulator.tsx`).
- **Critical Gaps & Defects**:
  - **Zero Row-Level Security (RLS)**: No table in any of the 5 databases has RLS enabled. No application non-owner role or `SET LOCAL` tenant context middleware exists.
  - **Incomplete Tenancy**: Tables such as `criterion_responses`, `tasks`, `sar_approvals`, `courses`, `course_outcomes`, `student_assessments`, `knowledge_chunks`, `ai_runs`, and `activity_log` lack `tenant_id` columns.
  - **Mock Data Fallbacks**: `dashboardService.js` contains a hardcoded fallback (`MOCK_CRITERIA_SUMMARY`) that overrides database queries; `mockData.ts` contains static fixtures.
  - **Missing API Routes**: Only 7 of the 11 calculators have Express API routes (missing Success Rate without backlog, Success Rate with backlog, Academic Performance Index, and Placement Index).
  - **Calculator 1 Flaw**: `calculateCOAttainmentDirect` mixes internal (CIE) / external (SEE) weightings with direct (80%) vs indirect (20%) attainment.
  - **Framework Pack Discrepancy**: `server/src/packs/nba_gapc_v4_tier2_ug.json` sums to 880 marks (missing 120 marks from pre-GAPC V4.0 format), conflicting with the official 9-criterion 1,000-mark structure in `2-SAR-UG-EG-T2-6-2-2026_Format_20260206142244 - Copy.md`.

---

## 2. Requirement Status Matrix: PRD Functional Requirements

### 2.1 Platform Foundation & Universality (PLT)

| Requirement ID | Requirement Description | Status | Evidence / File Path | Observations & Technical Debt |
| :--- | :--- | :---: | :--- | :--- |
| **PLT-01** | Multi-tenant hierarchy (Group, Institution, Campus, Department, Program) | **PARTIAL** | [migrateDomains.js](file:///c:/Users/Aditya/OneDrive/Documents/NBA_FINAL/ACreditIQ-main-main/server/src/db/migrateDomains.js#L20-L40), [pool.js](file:///c:/Users/Aditya/OneDrive/Documents/NBA_FINAL/ACreditIQ-main-main/server/src/db/pool.js) | Only flat `tenants` and `departments` exist in `aiq_core`. Group/Trust, Campus, and closure table hierarchy are absent. |
| **PLT-02** | Server-side authentication (Argon2id/PBKDF2, Ed25519 JWT, rotating refresh, lockout, TOTP MFA, OIDC) | **PARTIAL** | [authCrypto.js](file:///c:/Users/Aditya/OneDrive/Documents/NBA_FINAL/ACreditIQ-main-main/server/src/services/authCrypto.js), [auth.js](file:///c:/Users/Aditya/OneDrive/Documents/NBA_FINAL/ACreditIQ-main-main/server/src/routes/auth.js) | Ed25519 JWT and AES PII crypto operational. PBKDF2 is at 100k rounds (needs >=210k or Argon2id). Refresh tokens are not stored hashed in DB; no reuse detection family; TOTP MFA and OIDC missing. |
| **PLT-03** | Authorization enforced in API and database (RLS, RBAC + attributes, non-owner role, `SET LOCAL`) | **MISSING** | [migrateDomains.js](file:///c:/Users/Aditya/OneDrive/Documents/NBA_FINAL/ACreditIQ-main-main/server/src/db/migrateDomains.js), [App.tsx](file:///c:/Users/Aditya/OneDrive/Documents/NBA_FINAL/ACreditIQ-main-main/src/App.tsx) | No PostgreSQL RLS policies exist on any table. Role gating is cosmetic in React. No `withTenantContext` or central `authorize(capability)` middleware. |
| **PLT-04** | Framework Pack engine (JSON Schema, versioning, pack loader, diff, immutable published packs) | **PARTIAL** | [nba_gapc_v4_tier2_ug.json](file:///c:/Users/Aditya/OneDrive/Documents/NBA_FINAL/ACreditIQ-main-main/server/src/packs/nba_gapc_v4_tier2_ug.json) | Static JSON file exists, but has no JSON Schema validation, versioning in DB, pack diff UI, or loader service. |
| **PLT-05** | Onboarding wizard (select pack, create depts/programs, import faculty/courses via CSV with AI column mapping) | **MISSING** | — | No onboarding wizard component, routes, or workflows exist. |
| **PLT-06** | Data import assistant for Excel/CSV/Drive folders with AI column mapping | **MISSING** | — | No bulk import assistant implemented. |
| **PLT-07** | Integrations and API: REST, webhooks, connectors (Google Drive, OneDrive, Calendar) | **PARTIAL** | [server/src/index.js](file:///c:/Users/Aditya/OneDrive/Documents/NBA_FINAL/ACreditIQ-main-main/server/src/index.js) | Standard Express REST endpoints exist; webhooks, Google Drive, OneDrive, and Calendar connectors are not implemented. |
| **PLT-08** | Internationalisation and accessibility (English, Marathi, Hindi; WCAG 2.1 AA) | **MISSING** | [src/index.css](file:///c:/Users/Aditya/OneDrive/Documents/NBA_FINAL/ACreditIQ-main-main/src/index.css) | English only. No `i18next` integration. Accessibility compliance not audited. |
| **PLT-09** | Immutable activity log with hash chaining (`prev_hash`, `curr_hash`, nightly verifier) | **PARTIAL** | [migrateDomains.js](file:///c:/Users/Aditya/OneDrive/Documents/NBA_FINAL/ACreditIQ-main-main/server/src/db/migrateDomains.js#L265-L275), [seedDomains.js](file:///c:/Users/Aditya/OneDrive/Documents/NBA_FINAL/ACreditIQ-main-main/server/src/db/seedDomains.js#L130) | `activity_log` table exists with hash columns in `aiq_ops`. Missing nightly verifier worker, export job, and append-only trigger/grants. |
| **PLT-10** | Installable mobile web app (PWA) with offline capture queue (IndexedDB) | **MISSING** | — | No service worker, manifest, or offline queue built. |
| **PLT-11** | Extension SDK for custom calculators, connectors and report templates | **MISSING** | — | No plugin/extension architecture implemented. |

---

### 2.2 Evidence Fabric (EVD)

| Requirement ID | Requirement Description | Status | Evidence / File Path | Observations & Technical Debt |
| :--- | :--- | :---: | :--- | :--- |
| **EVD-01** | Vault with versioning, soft delete, retention rules, per-file permissions | **PARTIAL** | [storageService.js](file:///c:/Users/Aditya/OneDrive/Documents/NBA_FINAL/ACreditIQ-main-main/server/src/services/storageService.js), [vault.js](file:///c:/Users/Aditya/OneDrive/Documents/NBA_FINAL/ACreditIQ-main-main/server/src/routes/vault.js) | Backblaze B2 S3 storage client operational; file metadata saved in `evidence_files`. Immutable version history, soft-delete approval, and retention rules are missing. |
| **EVD-02** | Evidence graph (many-to-many sub-criteria and table links with page/region anchors) | **PARTIAL** | [migrateDomains.js](file:///c:/Users/Aditya/OneDrive/Documents/NBA_FINAL/ACreditIQ-main-main/server/src/db/migrateDomains.js#L125), [EvidencePanel.tsx](file:///c:/Users/Aditya/OneDrive/Documents/NBA_FINAL/ACreditIQ-main-main/src/components/dashboard/EvidencePanel.tsx) | `evidence_links` table supports page and region JSONB anchors; interactive visual annotation UI not yet completed. |
| **EVD-03** | Auto-classification on upload (suggested top-3 criterion/sub-criterion tags with confidence) | **MISSING** | — | No classifier model (ML-1) or auto-tagging endpoint on upload. |
| **EVD-04** | OCR and document understanding for scans (extract metadata, date, seal) | **PARTIAL** | [ingestService.js](file:///c:/Users/Aditya/OneDrive/Documents/NBA_FINAL/ACreditIQ-main-main/server/src/services/ingestService.js) | Text chunking implemented. Automated scanned PDF OCR pipeline via Mistral OCR not integrated into background ingestion. |
| **EVD-05** | Evidence quality checks (missing signature/seal, date outside window, perceptual hash duplicates) | **MISSING** | — | No signature/seal verification or perceptual hashing built. |
| **EVD-06** | Validity and expiry tracking (fire NOC, MoUs, licences; alerts at 90, 30, 7 days) | **MISSING** | — | No expiry dates tracked or automated renewal tasks scheduled. |
| **EVD-07** | Event Evidence Loop (no event closes without 3 verified proof types) | **BUILT** | [events.js](file:///c:/Users/Aditya/OneDrive/Documents/NBA_FINAL/ACreditIQ-main-main/server/src/routes/events.js), [EventsPanel.tsx](file:///c:/Users/Aditya/OneDrive/Documents/NBA_FINAL/ACreditIQ-main-main/src/components/dashboard/EventsPanel.tsx) | Strict gate returns HTTP 422 with missing proofs if `ATTENDANCE`, `GEOTAG_PHOTO`, and `REPORT` are not uploaded. Modal UI supports direct upload. |
| **EVD-08** | Capture channels (mobile camera, WhatsApp number, email-in webhook) | **MISSING** | — | Ingest webhooks not implemented. |
| **EVD-09** | Tamper evidence (SHA-256 hash at upload, trusted timestamp, downloadable Evidence Passport PDF) | **PARTIAL** | [storageService.js](file:///c:/Users/Aditya/OneDrive/Documents/NBA_FINAL/ACreditIQ-main-main/server/src/services/storageService.js#L54) | SHA-256 computed on upload and stored in DB. Downloadable Evidence Passport PDF generation not implemented. |
| **EVD-10** | Evidence coverage map (matrix of sub-criteria by required evidence items: missing/weak/strong) | **PARTIAL** | [EvidenceHealthBar.tsx](file:///c:/Users/Aditya/OneDrive/Documents/NBA_FINAL/ACreditIQ-main-main/src/components/dashboard/EvidenceHealthBar.tsx), [GapsPanel.tsx](file:///c:/Users/Aditya/OneDrive/Documents/NBA_FINAL/ACreditIQ-main-main/src/components/dashboard/GapsPanel.tsx) | Basic health percentage bar exists, but formal sub-criterion x required evidence matrix is missing. |
| **EVD-11** | Cross-department reuse suggestions for institute-level documents | **MISSING** | — | Not implemented. |
| **EVD-12** | Audio/video evidence transcribed and searchable | **MISSING** | — | Not implemented. |

---

### 2.3 Outcome Intelligence Engine (OUT)

| Requirement ID | Requirement Description | Status | Evidence / File Path | Observations & Technical Debt |
| :--- | :--- | :---: | :--- | :--- |
| **OUT-01** | Syllabus ingestion (upload university syllabus PDFs; extract courses, units, credits, COs as JSON; review lock) | **PARTIAL** | [migrateDomains.js](file:///c:/Users/Aditya/OneDrive/Documents/NBA_FINAL/ACreditIQ-main-main/server/src/db/migrateDomains.js#L163-L183) | Schema has `courses` and `course_outcomes`, but automated PDF parser and review-lock workflow are missing. |
| **OUT-02** | CO-PO-PSO mapping studio (AI-suggested correlation levels, M2 justifications quoting CO text, DAB approval lock) | **BUILT** | [COPOMapping.tsx](file:///c:/Users/Aditya/OneDrive/Documents/NBA_FINAL/ACreditIQ-main-main/src/components/dashboard/COPOMapping.tsx), [academic.js](file:///c:/Users/Aditya/OneDrive/Documents/NBA_FINAL/ACreditIQ-main-main/server/src/routes/academic.js#L141-L163) | Interactive grid with correlation levels (0-3), AI justification via Mistral M2 quoting CO, and DAB lock flag in database. |
| **OUT-03** | Assessment data capture (per-student, per-question marks, CSV/XLSX import with validation, encrypted PII) | **PARTIAL** | [academic.js](file:///c:/Users/Aditya/OneDrive/Documents/NBA_FINAL/ACreditIQ-main-main/server/src/routes/academic.js#L165-L195), [authCrypto.js](file:///c:/Users/Aditya/OneDrive/Documents/NBA_FINAL/ACreditIQ-main-main/server/src/services/authCrypto.js#L87) | `student_assessments` table stores AES-256 encrypted PII via `encryptPII`. CSV/XLSX template ingestion UI with Zod validation missing. |
| **OUT-04** | Configurable CO attainment engine (direct from threshold/target rules, indirect from surveys) | **PARTIAL** | [nbaCalculators.js](file:///c:/Users/Aditya/OneDrive/Documents/NBA_FINAL/ACreditIQ-main-main/server/src/calculators/nbaCalculators.js#L19) | Function `calculateCOAttainmentDirect` mixes internal/external weights with direct/indirect; indirect course-exit survey linkage missing. |
| **OUT-05** | PO/PSO attainment from articulation matrix using weighted formula (direct + indirect surveys) | **PARTIAL** | [nbaCalculators.js](file:///c:/Users/Aditya/OneDrive/Documents/NBA_FINAL/ACreditIQ-main-main/server/src/calculators/nbaCalculators.js#L48-L103) | Direct and overall PO calculators implemented with golden tests. Indirect surveys are currently manual input. |
| **OUT-06** | Program Articulation Matrix auto-aggregated across years (PAM, Table 1.5.1) | **PARTIAL** | [academic.js](file:///c:/Users/Aditya/OneDrive/Documents/NBA_FINAL/ACreditIQ-main-main/server/src/routes/academic.js#L86) | Endpoint retrieves single-course matrix. Multi-course multi-year aggregation across all courses is not built. |
| **OUT-07** | Bloom's level classification of COs and exam questions (ML-4) with cognitive balance report | **BUILT** | [ExamBloomAuditor.tsx](file:///c:/Users/Aditya/OneDrive/Documents/NBA_FINAL/ACreditIQ-main-main/src/components/dashboard/ExamBloomAuditor.tsx), [ai.js](file:///c:/Users/Aditya/OneDrive/Documents/NBA_FINAL/ACreditIQ-main-main/server/src/routes/ai.js#L42-L72) | Exam auditor sends question papers to Groq G3 (`bloom_classify`), checks HOTS ratio (>=60%), and renders distribution breakdown. |
| **OUT-08** | Question-to-CO alignment and assessment coverage heatmap | **MISSING** | — | Heatmap view not implemented. |
| **OUT-09** | Early-warning view (ML-6): at-risk students/COs mid-semester | **MISSING** | — | Not implemented. |
| **OUT-10** | What-if simulator: change targets or weights and see PO attainment impact | **MISSING** | — | Scenario simulator not implemented. |
| **OUT-11** | Curriculum gap and industry-relevance analysis (ML-17) | **MISSING** | — | Not implemented. |

---

### 2.4 SAR Studio (SAR)

| Requirement ID | Requirement Description | Status | Evidence / File Path | Observations & Technical Debt |
| :--- | :--- | :---: | :--- | :--- |
| **SAR-01** | Criterion skeleton library (official prompts, checklists, rubrics) | **PARTIAL** | [sarCriteriaData.ts](file:///c:/Users/Aditya/OneDrive/Documents/NBA_FINAL/ACreditIQ-main-main/src/data/sarCriteriaData.ts), [criteriaData.ts](file:///c:/Users/Aditya/OneDrive/Documents/NBA_FINAL/ACreditIQ-main-main/src/data/criteriaData.ts) | Hardcoded data files exist on frontend; not served dynamically from versioned Framework Packs. |
| **SAR-02** | Structured data to official tables (tables as views of system data) | **PARTIAL** | [SARGeneratorPage.tsx](file:///c:/Users/Aditya/OneDrive/Documents/NBA_FINAL/ACreditIQ-main-main/src/pages/SARGeneratorPage.tsx) | Tables rendered from static fixtures and manual state; not backed by database views. |
| **SAR-03** | Grounded narrative drafting (retrieval over evidence, citations, no hallucinations) | **PARTIAL** | [ai.js](file:///c:/Users/Aditya/OneDrive/Documents/NBA_FINAL/ACreditIQ-main-main/server/src/routes/ai.js#L14-L40) | Route `/api/ai/sar-draft` calls Mistral M2 with vector context. Lacks structured claim spans and missing-data placeholder abstention. |
| **SAR-04** | Real-time co-authoring (presence, comments, suggestions, Tiptap + Yjs / Hocuspocus) | **MISSING** | — | Collaborative editor not implemented. |
| **SAR-05** | Approval workflow (Faculty -> HOD -> Coordinator -> Principal, return-to-review) | **BUILT** | [approvals.js](file:///c:/Users/Aditya/OneDrive/Documents/NBA_FINAL/ACreditIQ-main-main/server/src/routes/approvals.js), [migrateDomains.js](file:///c:/Users/Aditya/OneDrive/Documents/NBA_FINAL/ACreditIQ-main-main/server/src/db/migrateDomains.js#L82) | 5-Tier approval ledger records actions, approvers, timestamps, and return comments in `aiq_core.sar_approvals`. |
| **SAR-06** | Live SAR viewer (always-current compiled SAR, diff between versions) | **PARTIAL** | [SARGeneratorPage.tsx](file:///c:/Users/Aditya/OneDrive/Documents/NBA_FINAL/ACreditIQ-main-main/src/pages/SARGeneratorPage.tsx) | Preview pane displays compiled draft. Block-level diffing and version restoration are missing. |
| **SAR-07** | Claim verification (ML-9: NLI entailment check of each sentence against vault evidence) | **PARTIAL** | [claims.js](file:///c:/Users/Aditya/OneDrive/Documents/NBA_FINAL/ACreditIQ-main-main/server/src/routes/claims.js), [ClaimVerificationModal.tsx](file:///c:/Users/Aditya/OneDrive/Documents/NBA_FINAL/ACreditIQ-main-main/src/components/dashboard/ClaimVerificationModal.tsx) | NLI evaluation via Groq G3 working and logged in `aiq_ai.claim_verifications`. Server-side approval block for unverified claims not enforced. |
| **SAR-08** | Export to NBA-format PDF and DOCX with table numbering, TOC, lint | **PARTIAL** | [pdf.js](file:///c:/Users/Aditya/OneDrive/Documents/NBA_FINAL/ACreditIQ-main-main/server/src/routes/pdf.js) | Puppeteer PDF export works via Handlebars templates. DOCX export and pre-export lint are missing; Puppeteer runs with `--no-sandbox`. |
| **SAR-09** | Carry-forward from previous cycle with delta report | **MISSING** | — | Not implemented. |
| **SAR-10** | Draft from Marathi/Hindi notes into English SAR language | **MISSING** | — | Not implemented. |

---

### 2.5 Scoring & Readiness (SCR)

| Requirement ID | Requirement Description | Status | Evidence / File Path | Observations & Technical Debt |
| :--- | :--- | :---: | :--- | :--- |
| **SCR-01** | Deterministic score engine (all 11 formulas as pure functions, step trace) | **PARTIAL** | [nbaCalculators.js](file:///c:/Users/Aditya/OneDrive/Documents/NBA_FINAL/ACreditIQ-main-main/server/src/calculators/nbaCalculators.js), [CalculationTraceModal.tsx](file:///c:/Users/Aditya/OneDrive/Documents/NBA_FINAL/ACreditIQ-main-main/src/components/calculator/CalculationTraceModal.tsx) | All 11 calculators implemented with steps and warnings. Only 7 have API routes in `server/src/routes/calculator.js`. CO attainment mixing bug present. |
| **SCR-02** | Readiness model from evidence completeness and quality (no mock fallback) | **BUILT** | [dashboardService.js](file:///c:/Users/Aditya/OneDrive/Documents/NBA_FINAL/ACreditIQ-main-main/server/src/services/dashboardService.js) | Mock fallback eliminated. Dashboard service executes pure SQL queries against Neon `aiq_core` and `aiq_evidence`, returning empty/zero states when no data is recorded. |
| **SCR-03** | Predicted score with uncertainty (ML-7: range, drivers, conformal prediction) | **PARTIAL** | [simulation.js](file:///c:/Users/Aditya/OneDrive/Documents/NBA_FINAL/ACreditIQ-main-main/server/src/routes/simulation.js) | Rule-based simulator calculates expected score/term, but classical ML-7 with conformal prediction intervals is missing. |
| **SCR-04** | Marks-at-risk and next-best-action (ML-8: ranked actions by marks/effort-hour) | **PARTIAL** | [RiskHeatmap.tsx](file:///c:/Users/Aditya/OneDrive/Documents/NBA_FINAL/ACreditIQ-main-main/src/components/dashboard/RiskHeatmap.tsx) | Risk cards display criteria risk levels, but ranked next-best-action algorithm (ML-8) is missing. |
| **SCR-05** | Scenario planning for resource decisions (e.g. effect of hiring faculty) | **MISSING** | — | What-if scenario planning not built. |
| **SCR-06** | History and cycle comparison (trend by criterion across cycles) | **MISSING** | — | Not implemented. |

---

### 2.6 Audit & Preparedness (AUD)

| Requirement ID | Requirement Description | Status | Evidence / File Path | Observations & Technical Debt |
| :--- | :--- | :---: | :--- | :--- |
| **AUD-01** | AI Audit Simulator (per criterion or full SAR; text and voice; Y/C/W/D grading) | **BUILT** | [AuditSimulator.tsx](file:///c:/Users/Aditya/OneDrive/Documents/NBA_FINAL/ACreditIQ-main-main/src/components/dashboard/AuditSimulator.tsx), [simulation.js](file:///c:/Users/Aditya/OneDrive/Documents/NBA_FINAL/ACreditIQ-main-main/server/src/routes/simulation.js) | Interactive evaluator interrogation, simulated questions, live evaluation, Y/C/W/D predictions without hardcoded demo institutional bias. |
| **AUD-02** | Voice mode with speech recognition tuned for Indian English | **PARTIAL** | [AIChatBot.tsx](file:///c:/Users/Aditya/OneDrive/Documents/NBA_FINAL/ACreditIQ-main-main/src/components/layout/AIChatBot.tsx) | Hardcoded Vapi WebRTC assistant integration. Groq G1 Whisper push-to-talk not implemented. |
| **AUD-03** | Adaptive difficulty and weak-spot drilling | **MISSING** | — | Not implemented. |
| **AUD-04** | Sudden-audit mode ("audit tomorrow" prioritised prep pack in < 5 min) | **MISSING** | — | Not implemented. |
| **AUD-05** | Audit-day command centre (instant question-to-evidence retrieval) | **MISSING** | — | Not implemented. |
| **AUD-06** | Peer mock-audit (guest reviewer access with watermarking) | **MISSING** | — | Not implemented. |
| **AUD-07** | Post-audit capture (assessor observations become CQI actions) | **MISSING** | — | Not implemented. |

---

### 2.7 Workflow & Collaboration (WRK)

| Requirement ID | Requirement Description | Status | Evidence / File Path | Observations & Technical Debt |
| :--- | :--- | :---: | :--- | :--- |
| **WRK-01** | Accreditation calendar with event state machine and proof gate | **BUILT** | [EventsPanel.tsx](file:///c:/Users/Aditya/OneDrive/Documents/NBA_FINAL/ACreditIQ-main-main/src/components/dashboard/EventsPanel.tsx), [events.js](file:///c:/Users/Aditya/OneDrive/Documents/NBA_FINAL/ACreditIQ-main-main/server/src/routes/events.js) | Calendar view, event status transitions (`PROPOSED` -> `SCHEDULED` -> `IN_PROGRESS` -> `COMPLETED`), and strict proof gate. External sync missing. |
| **WRK-02** | Event templates (guest lecture, workshop, FDP, hackathon mapped to criteria) | **PARTIAL** | [EventsPanel.tsx](file:///c:/Users/Aditya/OneDrive/Documents/NBA_FINAL/ACreditIQ-main-main/src/components/dashboard/EventsPanel.tsx#L40) | Templates hardcoded in React component; not configurable per tenant or stored in database. |
| **WRK-03** | Task engine (assignments, due dates, SLAs, automatic escalation) | **PARTIAL** | [TasksPanel.tsx](file:///c:/Users/Aditya/OneDrive/Documents/NBA_FINAL/ACreditIQ-main-main/src/components/dashboard/TasksPanel.tsx), [migrateDomains.js](file:///c:/Users/Aditya/OneDrive/Documents/NBA_FINAL/ACreditIQ-main-main/server/src/db/migrateDomains.js#L92) | Task table exists in `aiq_core` with UI panel. SLAs and automated escalation jobs not implemented. |
| **WRK-04** | Per-criterion workspace and dashboard visible to assigned owners | **BUILT** | [CriterionWorkspace.tsx](file:///c:/Users/Aditya/OneDrive/Documents/NBA_FINAL/ACreditIQ-main-main/src/pages/CriterionWorkspace.tsx) | Dedicated workspace page for C1 through C9 with checklists, narrative draft, and evidence files. |
| **WRK-05** | Messaging (direct, group, criterion- and event-scoped threads; announcements) | **MISSING** | — | No messaging backend or UI. |
| **WRK-06** | Smart notification digests and quiet hours | **MISSING** | — | No server notifications or digests built. |
| **WRK-07** | Delegation and backup assignee for leave or role change | **MISSING** | — | Not implemented. |
| **WRK-08** | Meeting minutes assistant (upload/record DAB/IQAC meetings; extract action items) | **MISSING** | — | Not implemented. |

---

### 2.8 Leadership Console (LDR)

| Requirement ID | Requirement Description | Status | Evidence / File Path | Observations & Technical Debt |
| :--- | :--- | :---: | :--- | :--- |
| **LDR-01** | Director console (drill-down: trust -> institute -> dept -> task) | **MISSING** | — | No multi-institute director console built. |
| **LDR-02** | Portfolio heatmap across programs and colleges | **PARTIAL** | [RiskHeatmap.tsx](file:///c:/Users/Aditya/OneDrive/Documents/NBA_FINAL/ACreditIQ-main-main/src/components/dashboard/RiskHeatmap.tsx) | Heatmap for single department criteria exists; multi-program portfolio heatmap missing. |
| **LDR-03** | Executive assistant (chat and voice) with internal API tools and caller token | **PARTIAL** | [AIChatBot.tsx](file:///c:/Users/Aditya/OneDrive/Documents/NBA_FINAL/ACreditIQ-main-main/src/components/layout/AIChatBot.tsx) | Conversational floating chat widget exists, but has no tool-calling capabilities or caller-token RLS scoping. |
| **LDR-04** | Board-ready monthly readiness brief PDF | **MISSING** | — | Not implemented. |
| **LDR-05** | Resource planning insights (cadre, ratio, and budget implications) | **MISSING** | — | Not implemented. |

---

### 2.9 Continuous Improvement Engine (CQI)

| Requirement ID | Requirement Description | Status | Evidence / File Path | Observations & Technical Debt |
| :--- | :--- | :---: | :--- | :--- |
| **CQI-01** | Action Taken Report (ATR) engine (attainment deficit -> action -> closure evidence) | **MISSING** | — | Not implemented. |
| **CQI-02** | Academic audit tracker (C8.2: observations, compliance closure) | **MISSING** | — | Not implemented. |
| **CQI-03** | Living SAR: yearly roll-over of cycles with open items | **MISSING** | — | Not implemented. |
| **CQI-04** | Improvement impact analytics (interventions followed vs attainment changes) | **MISSING** | — | Not implemented. |

---

### 2.10 Stakeholder Network (STK)

| Requirement ID | Requirement Description | Status | Evidence / File Path | Observations & Technical Debt |
| :--- | :--- | :---: | :--- | :--- |
| **STK-01** | Survey engine (course-exit, program-exit, alumni, employer, parent) | **MISSING** | — | No survey engine or survey forms implemented. |
| **STK-02** | Student portal (lite): own CO/PO progress, self-submit certificates | **MISSING** | — | Not implemented. |
| **STK-03** | Alumni and placement tracker | **MISSING** | — | Not implemented. |
| **STK-04** | Employer/industry portal: MoU records, internship evaluations | **MISSING** | — | Not implemented. |
| **STK-05** | External reviewer guest access (read-only, time-boxed, watermarked) | **MISSING** | — | Not implemented. |
| **STK-06** | Faculty research profile sync (ORCID, Scopus, Google Scholar) | **MISSING** | — | Not implemented. |

---

### 2.11 Network & Benchmarking (NET)

| Requirement ID | Requirement Description | Status | Evidence / File Path | Observations & Technical Debt |
| :--- | :--- | :---: | :--- | :--- |
| **NET-01** | Anonymised benchmarking against peer institutions | **MISSING** | — | Not implemented. |
| **NET-02** | Best-practice and template library | **MISSING** | — | Not implemented. |
| **NET-03** | Reviewer and mentor directory with ratings | **MISSING** | — | Not implemented. |
| **NET-04** | Framework pack registry (NAAC, NIRF, international) | **MISSING** | — | Not implemented. |
| **NET-05** | Policy-change intelligence (diff and impact on active cycles) | **MISSING** | — | Not implemented. |

---

## 3. Machine Learning Platform: ML-1 to ML-18 Status Matrix

| System ID | System Name & Purpose | Primary Tech / Model | Status | Evidence / File Path | Technical Notes |
| :--- | :--- | :--- | :---: | :--- | :--- |
| **ML-1** | Evidence classification (top-3 criteria tags with confidence) | Embedding kNN + logistic head | **MISSING** | — | No model or inference route in backend. |
| **ML-2** | Document quality & integrity checks (signatures, stamps, perceptual hash) | Computer Vision / pHash | **MISSING** | — | Not implemented. |
| **ML-3** | CO-PO-PSO mapping recommender | Embedding similarity + Mistral M2 justifications | **BUILT** | [academic.js](file:///c:/Users/Aditya/OneDrive/Documents/NBA_FINAL/ACreditIQ-main-main/server/src/routes/academic.js#L141) | AI justification route quotes CO text and gives correlation rationale. |
| **ML-4** | Bloom's taxonomy classifier for COs and questions | Groq G3 (`openai/gpt-oss-20b`) | **BUILT** | [ai.js](file:///c:/Users/Aditya/OneDrive/Documents/NBA_FINAL/ACreditIQ-main-main/server/src/routes/ai.js#L42) | Evaluates question papers against Bloom levels and computes HOTS percentage. |
| **ML-5** | Assessment coverage and question-CO alignment heatmap | Rule-based aggregation + Classifier | **MISSING** | — | Not implemented. |
| **ML-6** | Early warning and attainment forecasting (faculty-only) | Classical ML (scikit-learn) | **MISSING** | — | Not implemented. |
| **ML-7** | Accreditation score prediction with uncertainty | LightGBM + MAPIE (conformal) | **PARTIAL** | [simulation.js](file:///c:/Users/Aditya/OneDrive/Documents/NBA_FINAL/ACreditIQ-main-main/server/src/routes/simulation.js) | Rule-based heuristic exists in audit simulator; ML-7 with conformal prediction intervals is missing. |
| **ML-8** | Marks-at-risk and next-best-action recommender | Ranked heuristic / LightGBM | **MISSING** | — | Not implemented. |
| **ML-9** | Grounded drafting with NLI claim verification | Mistral M2 + Groq G3 NLI | **PARTIAL** | [claims.js](file:///c:/Users/Aditya/OneDrive/Documents/NBA_FINAL/ACreditIQ-main-main/server/src/routes/claims.js), [ai.js](file:///c:/Users/Aditya/OneDrive/Documents/NBA_FINAL/ACreditIQ-main-main/server/src/routes/ai.js) | Drafting and NLI verification work; structured claim spans and approval blocking are not yet wired. |
| **ML-10** | Integrity and anomaly detection (cross-table discrepancies) | Rule engine + anomaly model | **MISSING** | — | Not implemented. |
| **ML-11** | Audit simulator intelligence (assessor persona and question generation) | Mistral M2 / Groq G1 | **BUILT** | [simulation.js](file:///c:/Users/Aditya/OneDrive/Documents/NBA_FINAL/ACreditIQ-main-main/server/src/routes/simulation.js), [AuditSimulator.tsx](file:///c:/Users/Aditya/OneDrive/Documents/NBA_FINAL/ACreditIQ-main-main/src/components/dashboard/AuditSimulator.tsx) | Interactive assessor persona generates probing questions based on criterion responses. |
| **ML-12** | Workload and deadline-risk prediction | Survival analysis / regression | **MISSING** | — | Not implemented. |
| **ML-13** | Hybrid semantic search (dense pgvector + sparse tsvector RRF) | Mistral M1 (1024-dim) + PostgreSQL RRF | **BUILT** | [ingestService.js](file:///c:/Users/Aditya/OneDrive/Documents/NBA_FINAL/ACreditIQ-main-main/server/src/services/ingestService.js#L93-L140) | Working Reciprocal Rank Fusion of vector distance + full-text tsvector rank. |
| **ML-14** | Publication and profile entity resolution (Scopus/ORCID) | String distance + clustering | **MISSING** | — | Not implemented. |
| **ML-15** | Survey text analytics and sentiment extraction | Small LM / sentiment model | **MISSING** | — | Not implemented. |
| **ML-16** | Privacy-preserving peer benchmarking (differential privacy) | Differential privacy algorithm | **MISSING** | — | Not implemented. |
| **ML-17** | Curriculum gap and industry-relevance analysis | Topic modeling / LLM analysis | **MISSING** | — | Not implemented. |
| **ML-18** | Permission-scoped executive assistant | Groq G2 + Tool routing | **PARTIAL** | [AIChatBot.tsx](file:///c:/Users/Aditya/OneDrive/Documents/NBA_FINAL/ACreditIQ-main-main/src/components/layout/AIChatBot.tsx) | Basic LLM conversation; tool routing and permission scoping missing. |

---

## 4. Summary of Code Baseline Totals

| Module Category | Total Requirements | BUILT | PARTIAL | MISSING |
| :--- | :---: | :---: | :---: | :---: |
| **PLT (Platform)** | 11 | 0 | 5 | 6 |
| **EVD (Evidence)** | 12 | 1 | 5 | 6 |
| **OUT (Outcomes)** | 11 | 2 | 5 | 4 |
| **SAR (SAR Studio)** | 10 | 1 | 6 | 3 |
| **SCR (Scoring & Readiness)** | 6 | 0 | 4 | 2 |
| **AUD (Audit Simulator)** | 7 | 1 | 1 | 5 |
| **WRK (Workflow)** | 8 | 2 | 2 | 4 |
| **LDR (Leadership)** | 5 | 0 | 2 | 3 |
| **CQI (Continuous Improvement)**| 4 | 0 | 0 | 4 |
| **STK (Stakeholders)** | 6 | 0 | 0 | 6 |
| **NET (Network)** | 5 | 0 | 0 | 5 |
| **ML-1 to ML-18 (AI/ML Platform)**| 18 | 4 | 4 | 10 |
| **TOTAL** | **103** | **11 (10.7%)** | **34 (33.0%)** | **58 (56.3%)** |
