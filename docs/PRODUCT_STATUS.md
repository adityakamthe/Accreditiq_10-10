# AccreditIQ — Comprehensive Product Status Baseline (UP-0)

**Date of Audit:** October 14, 2026  
**Auditor:** Antigravity Principal Engineering Agent  
**Standard:** NBA GAPC V4.0 Tier-II UG Engineering Framework (1,000 Marks)  
**Rule:** Status is strictly evaluated against production readiness for a brand-new institute starting with an empty database.

---

## Status Legend
- **`BUILT`**: Implemented in code, verified operational, unit/integration tested, and works dynamically from database data.
- **`PARTIAL`**: Partially implemented, scaffolded, contains mock fallbacks, lacks server-side validation/tenancy, or needs end-to-end integration.
- **`MISSING`**: Not implemented in code; only described in documentation or missing entirely.

---

## 1. Tenancy, Lifecycle & Identity Architecture

| Subsystem / Feature | Status | Primary Code Files | Observations & Universal Product Debt |
| :--- | :---: | :--- | :--- |
| **First-Run Setup Wizard (`/setup`)** | `MISSING` | — | No self-serve onboarding wizard for an empty database deployment. |
| **Org Structure Admin UI** | `PARTIAL` | `src/pages/SettingsPage.tsx`, `server/src/routes/org.js` | Tree view exists, but creating and restructuring colleges/departments/programs is not dynamic. |
| **CSV User & Faculty Importer** | `MISSING` | `src/pages/AdminPage.tsx` | Admin page only supports manual single user entry; no bulk CSV importer with dry-run and column mapping. |
| **Ed25519 JWT & Refresh Family** | `BUILT` | `server/src/services/authCrypto.js`, `server/src/routes/auth.js` | 15-minute asymmetric Ed25519 access tokens and rotating refresh tokens with reuse revocation. |
| **TOTP Multi-Factor Authentication** | `BUILT` | `server/src/routes/auth.js`, `src/pages/MfaChallengePage.tsx` | Enforced for administrative & executive roles. |
| **Forced Password Reset** | `BUILT` | `server/src/routes/auth.js`, `src/pages/FirstLoginPasswordChangePage.tsx` | Temporary token issued for `must_change_password` flag. |
| **Timed Account Lockout** | `BUILT` | `server/src/routes/auth.js` | 5 consecutive failures lock account for 15 minutes. |
| **Zero-Demo Authentication UI** | `PARTIAL` | `src/pages/LoginPage.tsx` | Password visibility toggle added, but hardcoded demo autofill links still present (to be purged in UP-1). |
| **Row Level Security (RLS)** | `MISSING` | `server/src/db/migrateDomains.js`, `server/src/middleware/authContext.js` | Database tables lack PostgreSQL RLS policies; no `SET LOCAL app.tenant_id` per connection. |
| **Email Delivery Engine** | `MISSING` | `server/src/services/pushService.js` | Web push implemented; transactional SMTP email dispatch via `nodemailer` is absent. |

---

## 2. Core Academic & Curriculum Pipelines

| Subsystem / Feature | Status | Primary Code Files | Observations & Universal Product Debt |
| :--- | :---: | :--- | :--- |
| **Framework Pack Engine** | `PARTIAL` | `server/src/packs/nba_gapc_v4_tier2_ug.json` | JSON pack exists but sums to 880 marks instead of official 1,000 marks; calculators hardcode constants. |
| **Syllabus to COs Pipeline (OUT-01)** | `PARTIAL` | `server/src/routes/ai.js`, `src/components/dashboard/COPOMapping.tsx` | AI prompt extraction exists; full PDF upload $\rightarrow$ OCR $\rightarrow$ JSON schema $\rightarrow$ side-by-side review missing. |
| **Automated CO-PO Mapping (ML-3)** | `PARTIAL` | `server/src/routes/ai.js`, `src/components/dashboard/COPOMapping.tsx` | Basic LLM correlation suggestion exists; lacks semantic embedding scoring, sparsity priors, and confidence queue. |
| **Assessment Marks to Attainment (OUT-03/04/05)** | `PARTIAL` | `server/src/calculators/nbaCalculators.js`, `server/src/routes/academic.js` | Attainment formulas exist; bulk CSV marks upload, KEK/DEK encryption, and student drill-downs missing. |
| **11 Deterministic NBA Calculators** | `BUILT` | `server/src/calculators/nbaCalculators.js`, `server/src/routes/calculator.js` | Pure deterministic calculation functions with trace logs. Need pack-driven parameterization. |
| **Calculation Transparency Modal** | `BUILT` | `src/components/calculator/CalculationTraceModal.tsx` | Formula rendering, step-by-step substantiation, and what-if simulation active. |

---

## 3. Evidence Fabric & Document Governance

| Subsystem / Feature | Status | Primary Code Files | Observations & Universal Product Debt |
| :--- | :---: | :--- | :--- |
| **Object Storage (Backblaze B2 / S3)** | `BUILT` | `server/src/services/storageService.js`, `server/src/routes/vault.js` | Uploads, presigned URLs, and SHA-256 integrity hash operational. |
| **Hybrid RRF Vector Search** | `BUILT` | `server/src/services/ingestService.js`, `src/pages/DocumentSearchPage.tsx` | pgvector 1024-dim embeddings + `tsvector` with Reciprocal Rank Fusion. |
| **ML-1 Document Auto-Classifier** | `MISSING` | — | No kNN or semantic classifier predicting top-3 criteria tags upon upload. |
| **Evidence Quality Verification** | `MISSING` | — | No checks for missing signatures, official stamps, resolution, or dates outside window. |
| **Time-Sensitive Expiry Alerts** | `MISSING` | — | No automated 90/30/7-day renewal alerts for approvals, MoUs, and NOCs. |
| **Event Evidence Gate EVD-07** | `BUILT` | `server/src/routes/events.js`, `src/components/dashboard/EventsPanel.tsx` | 3-point physical proof gate (attendance, geotagged photo, report) strictly enforced. |
| **Sub-Criterion Coverage Matrix** | `MISSING` | `src/components/dashboard/EvidenceHealthBar.tsx` | Only single aggregated health bar; lacks detailed sub-criterion $\times$ required proof coverage grid. |
| **Downloadable Evidence Passport** | `MISSING` | — | No single-click PDF compilation of document chain-of-custody and verification hashes. |

---

## 4. SAR Studio & Report Generation

| Subsystem / Feature | Status | Primary Code Files | Observations & Universal Product Debt |
| :--- | :---: | :--- | :--- |
| **SAR Narrative Drafter** | `BUILT` | `src/pages/SARGeneratorPage.tsx`, `server/src/routes/ai.js` | Contextual AI drafting of sub-criterion narratives. |
| **Structured Claim Verification (NLI)** | `PARTIAL` | `server/src/routes/claims.js`, `src/components/dashboard/ClaimVerificationModal.tsx` | Groq G3 entailment check works; server-side approval blocking for unsupported claims missing. |
| **SAR Tables as Database Views** | `MISSING` | `src/pages/SARGeneratorPage.tsx` | Tables are currently markdown blocks rather than dynamic SQL views of live data. |
| **Block-Level Versioning & Diff** | `MISSING` | — | Version history and visual diff between narrative iterations not built. |
| **Real-Time Co-Authoring (Tiptap + Yjs)** | `MISSING` | — | Multi-user presence and collaborative cursor editing not integrated. |
| **Headless Chromium PDF Export** | `BUILT` | `server/src/routes/pdf.js`, `server/src/templates/sar-report.hbs` | Puppeteer compilation of official NBA print layouts. |
| **Pre-Export Lint Engine** | `MISSING` | `server/src/routes/pdf.js` | Export runs without checking for empty placeholders, broken tables, or unverified claims. |

---

## 5. Background Jobs & Reliability

| Subsystem / Feature | Status | Primary Code Files | Observations & Universal Product Debt |
| :--- | :---: | :--- | :--- |
| **pg-boss Queue Engine** | `MISSING` | `server/src/index.js` | Long-running tasks execute synchronously within HTTP requests. |
| **Dedicated Background Worker** | `MISSING` | — | No separate worker process for OCR, embeddings, and PDF generation. |
| **Transactional Outbox Relay** | `PARTIAL` | `server/src/db/migrateDomains.js` (`aiq_ops.outbox`) | Table exists; asynchronous polling and event dispatch worker not implemented. |
| **Frontend Task Monitors** | `MISSING` | — | No global drawer displaying queued jobs, progress bars, or retry triggers. |

---

## 6. Machine Learning Platform

| Subsystem / Feature | Status | Primary Code Files | Observations & Universal Product Debt |
| :--- | :---: | :--- | :--- |
| **Offline Training Pipeline (`ml/`)** | `MISSING` | — | No Python scikit-learn / LightGBM scripts or training data pipelines. |
| **Local In-Process ONNX Serving** | `MISSING` | — | `onnxruntime-node` not integrated; all AI relies on cloud LLMs. |
| **Model Registry (`aiq_ai`)** | `MISSING` | `server/src/db/migrateDomains.js` | Table defined in schema but has no management API or model cards. |
| **Held-Out Evaluation Harness** | `MISSING` | — | No automated benchmark evaluations validating ML models against golden test sets. |
| **Zero Fake Model Rule** | `MISSING` | — | Some dashboard insights display uncalibrated synthetic projections without disclosure. |

---

## 7. Institutional Workflows, Audit, Surveys & CQI

| Subsystem / Feature | Status | Primary Code Files | Observations & Universal Product Debt |
| :--- | :---: | :--- | :--- |
| **5-Tier Approval State Machine** | `BUILT` | `server/src/routes/approvals.js` | Faculty $\rightarrow$ Coordinator $\rightarrow$ HOD $\rightarrow$ Principal review workflow. |
| **Audit Simulator v2 (Evidence-Aware)** | `PARTIAL` | `server/src/routes/simulation.js`, `src/components/dashboard/AuditSimulator.tsx` | Rule-based simulation works; gap-driven question generation and voice interrogation incomplete. |
| **Stakeholder Survey Engine (STK-01)** | `MISSING` | — | No student/alumni survey creation, distribution, or automatic indirect attainment feeds. |
| **Continuous Improvement (CQI) Loop**| `MISSING` | — | No automated Action Taken Report (ATR) creation on attainment deficits. |

---

## 8. Frontend System & Design

| Subsystem / Feature | Status | Primary Code Files | Observations & Universal Product Debt |
| :--- | :---: | :--- | :--- |
| **Routing Architecture** | `PARTIAL` | `src/App.tsx` | Currently uses `HashRouter` (`/#/`); must migrate to `BrowserRouter`. |
| **Role-Aware Dynamic Navigation** | `PARTIAL` | `src/components/layout/Sidebar.tsx` | Hardcoded navigation lists; needs dynamic generation from `GET /api/auth/me`. |
| **Global Command Palette (`Cmd+K`)** | `MISSING` | — | Quick search exists only inside Connect; global universal command palette absent. |
| **Universal Component System** | `PARTIAL` | `src/components/ui/` | Good baseline KPITiles and badges; missing universal virtualized DataTable and Form wizards. |
| **Accessibility (WCAG 2.1 AA)** | `PARTIAL` | `src/index.css` | Keyboard traps in some modals; axe-core automated audit not yet integrated into CI. |
| **Internationalization (i18n)** | `MISSING` | — | English only; no `react-i18next` or Marathi/Hindi translations. |
| **Responsive Mobile / PWA** | `PARTIAL` | `src/index.css` | Mostly desktop-oriented; missing PWA manifest, service worker, and offline camera queue. |

---

## 9. Executive Leadership & Realtime Connect

| Subsystem / Feature | Status | Primary Code Files | Observations & Universal Product Debt |
| :--- | :---: | :--- | :--- |
| **25 Executive Dashboard Widgets** | `PARTIAL` | `src/pages/ExecDashboardPage.tsx`, `server/src/services/execService.js` | Components built; several widgets rely on synthetic defaults rather than database queries. |
| **Realtime Connect WebSockets** | `BUILT` | `server/src/realtime/wsServer.js`, `src/components/connect/` | Ticket handshake, monotonic sequence, and live messaging active. |
| **LiveKit Audio/Video Calling** | `BUILT` | `server/src/routes/connect.js`, `src/components/connect/CallRoomModal.tsx` | Participant token generation, room lifecycle, and floating CallBar operational. |
| **Broadcast Announcements & Tracker** | `BUILT` | `src/components/connect/AckTrackerModal.tsx` | Live acknowledgment tracking and reminder notifications active. |
| **Connect Message Search** | `MISSING` | `server/src/routes/connect.js` | Endpoint stub exists; full-text search across permitted conversations not connected. |
