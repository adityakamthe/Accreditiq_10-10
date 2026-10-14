# ACCREDITIQ — AI-Powered NBA Accreditation Intelligence Platform
## Master Technical Specification & Project Knowledge Base
**Framework:** National Board of Accreditation (NBA) GAPC V4.0 (Graduate Attributes & Professional Competencies) · Tier-II Undergraduate Engineering Programs  
**Benchmark Program:** Bachelor of Engineering (B.E. Electrical Engineering & Electronics and Telecommunication Engineering — E&TC)  
**Partner Institutions:** TSSM's Bhivarabai Sawant College of Engineering and Research (BSCOER), Narhe, Pune · JSPM Imperial College of Engineering (ICOER), Wagholi · JSPM Rajarshi Shahu College of Engineering (RSCOE), Tathawade (Affiliated to Savitribai Phule Pune University — SPPU, NAAC A+)  
**Version:** 2.4.0 Enterprise Master Edition (October 2026)  
**Total Accreditation Score:** 1,000 Marks  

---

## Table of Contents
1. [Executive Summary & Architectural Philosophy](#1-executive-summary--architectural-philosophy)
2. [Problem Statement & Higher Education Accreditation Landscape](#2-problem-statement--higher-education-accreditation-landscape)
3. [Institutional Context, Benchmark Programs & Academic Leadership](#3-institutional-context-benchmark-programs--academic-leadership)
4. [NBA Accreditation & GAPC V4.0 Framework (1,000 Marks)](#4-nba-accreditation--gapc-v40-framework-1000-marks)
5. [Exhaustive 1,000-Mark Criteria Breakdown (Part A, C1–C9, Part D)](#5-exhaustive-1000-mark-criteria-breakdown-part-a-c1c9-part-d)
6. [End-to-End Enterprise System Architecture](#6-end-to-end-enterprise-system-architecture)
7. [5-Domain Distributed Database Architecture (Neon Serverless PostgreSQL)](#7-5-domain-distributed-database-architecture-neon-serverless-postgresql)
8. [Cryptographic Security, Ed25519 Auth, TOTP MFA & DPDP Act Compliance](#8-cryptographic-security-ed25519-auth-totp-mfa--dpdp-act-compliance)
9. [Multi-Institution Org Hierarchy, Node Scoping & Scope Selection](#9-multi-institution-org-hierarchy-node-scoping--scope-selection)
10. [Executive Leadership Dashboard & Portfolio Intelligence (Director & Principal)](#10-executive-leadership-dashboard--portfolio-intelligence-director--principal)
11. [AccreditIQ Connect (Real-Time WebSockets, Collaboration & LiveKit Calling)](#11-accreditiq-connect-real-time-websockets-collaboration--livekit-calling)
12. [Multi-Pool Enterprise AI Gateway (6 Key Pools & Task Routing)](#12-multi-pool-enterprise-ai-gateway-6-key-pools--task-routing)
13. [The 11 Deterministic NBA GAPC V4.0 Mathematical Calculators](#13-the-11-deterministic-nba-gapc-v40-mathematical-calculators)
14. [Calculation Trace Engine & Mathematical Transparency Modal](#14-calculation-trace-engine--mathematical-transparency-modal)
15. [Natural Language Inference (NLI) Claim Verification Engine](#15-natural-language-inference-nli-claim-verification-engine)
16. [Bloom's Taxonomy Cognitive Balance Exam Paper Auditor](#16-blooms-taxonomy-cognitive-balance-exam-paper-auditor)
17. [Event Evidence Gate EVD-07 (Pre-Audit Evidence Capture)](#17-event-evidence-gate-evd-07-pre-audit-evidence-capture)
18. [5-Tier Institutional Approval Workflow & State Machine](#18-5-tier-institutional-approval-workflow--state-machine)
19. [Visiting Committee Audit Simulator & Readiness Engine](#19-visiting-committee-audit-simulator--readiness-engine)
20. [Evidence Vault, Object Storage & Hybrid RRF Vector Search](#20-evidence-vault-object-storage--hybrid-rrf-vector-search)
21. [Automated CO-PO Mapping Studio & Attainment Engine](#21-automated-co-po-mapping-studio--attainment-engine)
22. [Voice Assistant & Multimodal Engine ("Hey AccreditIQ")](#22-voice-assistant--multimodal-engine-hey-accreditiq)
23. [Flagship SAR Report Generator & Puppeteer PDF Export](#23-flagship-sar-report-generator--puppeteer-pdf-export)
24. [Complete Feature Inventory & Frontend Component Catalog](#24-complete-feature-inventory--frontend-component-catalog)
25. [Exhaustive REST, WebSocket, SSE & Multipart API Specification](#25-exhaustive-rest-websocket-sse--multipart-api-specification)
26. [Frontend Architecture, Navigation Flow & State Management](#26-frontend-architecture-navigation-flow--state-management)
27. [Frontend Design System, Typography & Theming Tokens](#27-frontend-design-system-typography--theming-tokens)
28. [Complete TypeScript Type System Reference](#28-complete-typescript-type-system-reference)
29. [Public Assets, Demonstration Fixtures & Seed Credentials](#29-public-assets-demonstration-fixtures--seed-credentials)
30. [Installation, Environment Variables & Production Deployment](#30-installation-environment-variables--production-deployment)
31. [Complete Project Directory & File Tree Reference](#31-complete-project-directory--file-tree-reference)

---

## 1. Executive Summary & Architectural Philosophy

**AccreditIQ** is an enterprise-grade AI-native accreditation intelligence platform purpose-built for engineering colleges preparing for **National Board of Accreditation (NBA)** audits under the revised **GAPC V4.0 (January 2025/2026)** standard.

### 1.1 The Core Mission
> *"Transform NBA Self-Assessment Report (SAR) preparation from a 6-month manual ordeal into a streamlined 6-week automated workflow, eliminating evidence fragmentation, enforcing zero hallucination through deterministic mathematics and NLI claim verification, empowering multi-college executive leadership with real-time portfolio oversight, and connecting faculty and administrators through a unified real-time collaborative fabric."*

### 1.2 The Four Foundational Pillars
1. **"Math is Code, Language is Model" (Zero Hallucination Mathematics)**:
   - Numerical scores (SFR, FQI, Cadre Ratio, API, Placement Index, CO-PO Attainment) are computed strictly by deterministic, unit-tested JavaScript algorithms. LLMs are never permitted to guess, extrapolate, or hallucinate mathematical scores.
2. **Zero-Trust Identity, DPDP Act Compliance & Envelope Encryption**:
   - Asymmetric Ed25519 JWT tokens, rotating refresh token families, mandatory TOTP MFA for executive roles, and AES-256-GCM envelope encryption protecting student-identifiable marks and PII at rest.
3. **Executive Leadership & Multi-Tier Portfolio Intelligence**:
   - Hierarchical organizational modeling (`org_nodes`: Group $\rightarrow$ Colleges $\rightarrow$ Departments $\rightarrow$ Cycles) with server-enforced node scoping. Directors monitor group-wide institutional readiness; Principals govern college-wide metrics; Coordinators manage departmental SARs.
4. **AccreditIQ Connect (Real-Time Collaborative Fabric)**:
   - High-throughput WebSocket engine (`/ws/connect`), LiveKit audio/video calling and screen-sharing, broadcast announcements with read/acknowledgment tracking, contextual request cards, and compliance retention policies.

---

## 2. Problem Statement & Higher Education Accreditation Landscape

### 2.1 The High Stakes of NBA Accreditation
In India, NBA accreditation under the Washington Accord is mandatory for:
- AICTE funding, autonomous college status grants, and university autonomy.
- Higher intake approvals and introduction of new emerging engineering branches.
- International equivalence of engineering degrees for graduates migrating to Washington Accord signatory nations (USA, UK, Australia, Canada, Japan, etc.).
- Tier-I / Tier-II ranking metrics in NIRF and state CET admissions counseling preference.

### 2.2 Systemic Bottlenecks in Traditional SAR Preparation
1. **Dispersed Physical & Digital Evidence**: Over 100+ documents (syllabi, DAB meeting minutes, rubrics, exam papers, fee receipts, purchase orders, Ph.D. gazette notifications) are scattered across faculty laptops, personal Google Drives, and physical departmental binders. Over 73% of institutions fail their first review due to missing or untraceable evidence.
2. **Hundreds of Faculty Labor Hours**: Faculty spend 200–400 hours manually copying exam marks into spreadsheets to compute Course Outcome attainment, leaving little time for classroom pedagogy and research.
3. **Complex Multi-Year Mathematical Formulations**: Calculations like 3-year Student-Faculty Ratio (SFR), Faculty Qualification Index (FQI), Cadre Ratio (1:2:6), Enrolment Ratio, and Placement Indices have rigid calculation nuances that result in frequent arithmetic discrepancies.
4. **GAPC V4.0 Paradigm Shift**: The V4.0 guidelines significantly elevated continuous improvement tracking, mandate Bloom's Revised Taxonomy cognitive balance audits on question papers ($\ge 60\%$ HOTS), and prioritize UN Sustainable Development Goals (SDGs).
5. **Organizational Silos**: Accreditation coordinators struggle to communicate with criteria owners, track action items, or obtain leadership sign-offs, resorting to fragmented WhatsApp chats and unrecorded phone calls.

---

## 3. Institutional Context, Benchmark Programs & Academic Leadership

AccreditIQ is calibrated with real-world data from the **JSPM & TSSM Educational Group** in Pune, Maharashtra:

### 3.1 Partner Institutions
- **Primary Benchmark College**: TSSM's Bhivarabai Sawant College of Engineering and Research (BSCOER), Narhe, Pune (Affiliated to SPPU, NAAC A+ accredited, AICTE approved, DTE Code: 6315).
- **Secondary College**: JSPM's Imperial College of Engineering and Research (ICOER), Wagholi, Pune.
- **Tertiary College**: JSPM's Rajarshi Shahu College of Engineering (RSCOE), Tathawade, Pune.

### 3.2 Accredited Benchmark Departments
- **Department of Electrical Engineering (EE)**:
  - Undergraduate B.E. Program (60 Sanctioned Seats)
  - 18 Regular Faculty Members, 4 Ph.D. holders, 14 M.Tech/M.E. holders
  - Average Student-Faculty Ratio: 14.8:1
  - Previous NBA Accreditation Cycle: 712 / 1000 Marks (3-Year Tier)
- **Department of Electronics & Telecommunication Engineering (E&TC)**:
  - Undergraduate B.E. Program (60 Sanctioned Seats)
  - 20 Regular Faculty Members, 5 Ph.D. holders, 15 M.Tech/M.E. holders
  - Average Student-Faculty Ratio: 14.2:1

### 3.3 Institutional Leadership & Key Personas
- **Executive Director**: Executive oversight across all JSPM/TSSM group campuses.
- **Principal (Dr. G.A. Hinge)**: Head of Institution at BSCOER, final statutory authority for SAR submission.
- **Institutional NBA Coordinator (Prof. Hasarmuni)**: Coordinates all criteria owners, schedules audits, monitors readiness.
- **HOD Electrical Engineering (Prof. Kanade)**: Departmental custodian for Criteria C1 through C8.
- **HOD E&TC Engineering (Prof. Shinde)**: Departmental custodian for E&TC SAR preparation.
- **Criterion Owners / Faculty**: Assigned to specific criteria (e.g., Prof. Jadhav for C3 Assessment, Prof. Kulkarni for C5 Faculty).

---

## 4. NBA Accreditation & GAPC V4.0 Framework (1,000 Marks)

AccreditIQ is calibrated to the official **Tier-II Undergraduate Engineering Programs** format:
- **Part A**: Institutional Information (Mandatory Prerequisites)
- **Part B**: Program Level Criteria (Criteria C1 through C8 — **880 Marks**)
- **Part C**: Institution Level Criteria (Criterion C9 — **120 Marks**)
- **Part D**: Mandatory Declarations & Statutory Signatures

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                       NBA GAPC V4.0 — 1,000 MARKS                           │
├──────────────────────────────────────┬──────────────────────────────────────┤
│  Program Level Criteria (880 Marks)  │  Institution Level (120 Marks)       │
├──────────────────────────────────────┼──────────────────────────────────────┤
│  C1: Outcome-Based Curriculum (120)  │  C9: Student Support & Governance    │
│  C2: Teaching-Learning (120)         │      (120 Marks)                     │
│  C3: Assessment Systems (120)        │                                      │
│  C4: Students' Performance (120)     │                                      │
│  C5: Faculty Information (100)       │                                      │
│  C6: Faculty Contributions (120)     │                                      │
│  C7: Facilities & Support (100)      │                                      │
│  C8: Continuous Improvement (80)     │                                      │
└──────────────────────────────────────┴──────────────────────────────────────┘
```

---

## 5. Exhaustive 1,000-Mark Criteria Breakdown (Part A, C1–C9, Part D)

### PART A: Institutional Information (Prerequisites)
- **A1. Institutional Information**: Name, address, year of establishment (2010), AICTE approval letters, affiliating university (SPPU).
- **A2. Program Information**: B.E. Electrical Engineering & Electronics & Telecommunication Engineering (E&TC), sanctioned intake (60 seats each), duration (4 years / 8 semesters).
- **A3. Accreditation History**: Prior SAR submissions, previous validity scores (712/1000 in 2019).
- **A4. Key Administrative Leadership**: Principal (Dr. G.A. Hinge), HOD Electrical (Kanade Sir), HOD E&TC (Shinde Sir), NBA Coordinator (Hasarmuni Sir).

---

### CRITERION 1: Outcome-Based Curriculum (120 Marks)
*Cluster: Governance & Strategy | Focus: Vision, Mission, PEOs, Curriculum Structure*

| Sub-Criterion | Sub-Items & Marks | Key Deliverables & Evidence | Official NBA Tables |
| :--- | :--- | :--- | :--- |
| **C1.1: Vision, Mission & PEOs (40m)** | C1.1.1: Statements (5m)<br>C1.1.2: PEOs (5m)<br>C1.1.3: Defining Process (15m)<br>C1.1.4: Dissemination (5m)<br>C1.1.5: PEO to Mission Matrix (10m) | Approved Vision/Mission; DAB & IQAC minutes; Alumni/Employer surveys; Website & lab display photos | **Table 1.1.5.1**: Mapping PEOs with Mission Statements |
| **C1.2: Curriculum Structure (30m)** | C1.2.1: Scheme (5m)<br>C1.2.2: Components (5m)<br>C1.2.3: PO/PSO Compliance (10m)<br>C1.2.4: Content Beyond Syllabus (10m) | SPPU Syllabus copies; AICTE Credit breakdown (BS, ES, HSMC, PC, PE, OE); Curriculum gap reports; Guest lecture records | **Table 1.2.1.1**: Curriculum Scheme<br>**Table 1.2.2.1**: Breakdown of Components<br>**Table 1.2.4.1**: Content Beyond Syllabus |
| **C1.3: PO, PSO & Course Mapping (15m)** | C1.3.1: 11 POs & 2–3 PSOs (5m)<br>C1.3.2: Course to PO/PSO Mapping (10m) | Approved PO & PSO definitions; DAB resolution; Master Course-PO matrix | **Table 1.3.2**: Course-PO/PSO Articulation Matrix |
| **C1.4: CO Formulation & Articulation (25m)** | C1.4.1: COs Semester-wise (15m)<br>C1.4.2: Course Articulation Matrix (10m) | Bloom's Taxonomy aligned CO statements (6 COs per course); Correlation level rationales (1=Low, 2=Med, 3=High) | **Table 1.4.1.1**: Course Outcomes<br>**Table 1.4.2.1**: Course Articulation Matrix |
| **C1.5: Program Articulation Matrix (10m)** | Consolidates averages of all courses against PO1–PO12 | Program Articulation Matrix (PAM) aggregating all core courses | **Table 1.5.1**: Program Articulation Matrix (PAM) |

---

### CRITERION 2: Outcome-Based Teaching Learning (120 Marks)
*Cluster: Academic Quality | Focus: Pedagogy, Capstones, Internships, Industry Engagement*
- **C2.1: Quality of Teaching-Learning Processes (20 Marks)**: Academic calendar compliance, lesson plans, ICT active learning, flipped classrooms, slow/fast learner identification and remedial coaching.
- **C2.2: Quality of Student Capstone Projects (25 Marks)**: Project allocation, rubric evaluations, PO linkage, working hardware prototypes, patents, and paper publications.
- **C2.3: Internship & Industrial Training (10 Marks)**: Industry certificates, 4–6 week duration verification, and internship evaluation rubrics.
- **C2.4: Seminars and Mini/Micro Projects (10 Marks)**: Second/third-year mini-project evaluation sheets and presentations.
- **C2.5: Case Studies and Real-Life Problem Solving (10 Marks)**: Integration of real industry challenges into classroom curricula.
- **C2.6: SWAYAM / NPTEL / MOOC Courses (10 Marks)**: Student certification records and credit transfer approvals.
- **C2.7: Complex Engineering Problems & UN SDGs (20 Marks)**: Project-based learning solving UN Sustainable Development Goals (SDG 7 Clean Energy, SDG 9 Innovation, etc.).
- **C2.8: Industry-Institute Partnerships (15 Marks)**: Active Memorandums of Understanding (MoUs), sponsored labs, and guest lecture series.

---

### CRITERION 3: Outcome-Based Assessment (120 Marks)
*Cluster: Academic Quality | Focus: Direct & Indirect CO/PO Attainment Calculations*
- **C3.1: Continuous Internal Evaluation (CIE) (10 Marks)**: Unit test papers mapped to COs with Bloom levels.
- **C3.2: Semester End Exam (SEE) Result Analysis (10 Marks)**: University exam result distributions mapped to CO attainment.
- **C3.3: Laboratory & Workshop Evaluation (10 Marks)**: Continuous lab evaluation sheets, viva-voce rubrics.
- **C3.4: Internship Evaluation (10 Marks)**: Industrial mentor review rubrics.
- **C3.5: Project Evaluation Rubrics (20 Marks)**: Multi-stage review committee records (Review 1, 2, and Final).
- **C3.6: UN SDG Attainment Assessment (10 Marks)**: Evaluation of societal and environmental engineering solutions.
- **C3.7: Course Outcome Attainment (25 Marks)**:
  $$\text{CO Attainment} = (0.80 \times \text{Direct Attainment}) + (0.20 \times \text{Indirect Attainment})$$
- **C3.8: Program Outcome Attainment (25 Marks)**:
  $$\text{Direct PO} = \frac{\sum (\text{CO Attainment} \times \text{Correlation Level})}{\sum \text{Correlation Level}}$$
  $$\text{Overall PO} = (0.80 \times \text{Direct PO}) + (0.20 \times \text{Indirect PO Exit Surveys})$$

---

### CRITERION 4: Students' Performance (120 Marks)
*Cluster: Academic Quality | Focus: Enrolment, Graduation Success, CGPA, Placements*
- **C4.1: Enrolment Ratio (20 Marks)**:
  $$\text{ER} = \left(\frac{\text{Admitted Students}}{\text{Sanctioned Intake}}\right) \times 100 \quad [\ge 90\% \rightarrow 20\text{m}, \ge 80\% \rightarrow 18\text{m}, \ge 70\% \rightarrow 16\text{m}, \ge 60\% \rightarrow 14\text{m}, < 60\% \rightarrow 0\text{m}]$$
- **C4.2: Success Rate Without Backlog (25 Marks)**:
  $$\text{Success Rate} = \left(\frac{\text{Graduates without backlogs in 4 years}}{\text{Total admitted in cohort}}\right) \times 100$$
- **C4.3: Success Rate With Backlog in Stipulated Time (15 Marks)**:
  $$\text{Success Rate With Backlog} = \left(\frac{\text{Graduates with backlogs in 4 years}}{\text{Total admitted in cohort}}\right) \times 100$$
- **C4.4: Academic Performance Index (API) (15 Marks)**:
  $$\text{API} = \frac{\sum \text{CGPA of successful graduates}}{\text{Number of successful graduates}}$$
- **C4.5: Placement and Higher Studies Index (30 Marks)**:
  $$\text{Index} = \left(\frac{\text{Placed} + \text{Higher Studies} + \text{Entrepreneurs}}{\text{Total Graduating Cohort}}\right) \times 100$$
- **C4.6: Professional Activities & Student Chapters (15 Marks)**: IEEE, IETE, CSI student branch activities, technical symposiums.

---

### CRITERION 5: Faculty Information & Contributions (100 Marks)
*Cluster: Resources & Governance | Focus: Cadre Ratio, SFR, Ph.D. Ratio, Retention*
- **C5.1: Student-Faculty Ratio (SFR) (20 Marks)**:
  $$\text{SFR} = \frac{S_1 + S_2 + S_3}{F_1 + F_2 + F_3} \quad [\text{SFR} \le 15:1 \rightarrow 20\text{m}, \le 20:1 \rightarrow \text{Partial marks}, > 20:1 \rightarrow 0\text{m}]$$
- **C5.2: Faculty Qualification Index (FQI) (20 Marks)**:
  $$\text{FQI} = 2.5 \times \frac{(10X + 6Y + 4Z)}{F} \quad [X = \text{Ph.D.}, Y = \text{PG}, Z = \text{UG}, F = \text{Faculty Required}]$$
- **C5.3: Faculty Cadre Ratio (20 Marks)**:
  $$\text{Target Ratio} = 1 \text{ Professor} : 2 \text{ Associate Professors} : 6 \text{ Assistant Professors}$$
- **C5.4: Faculty Retention Rate (15 Marks)**: Percentage of regular faculty members retained over the last 3 assessment years.
- **C5.5: Innovations by Faculty in Teaching-Learning (10 Marks)**: Pedagogical models, MOOC course development, digital lab manuals.
- **C5.6: Faculty Performance Appraisal (15 Marks)**: Annual PBAS / API self-appraisals and institutional feedback loops.

---

### CRITERION 6: Faculty Contributions (120 Marks)
*Cluster: Academic Quality | Focus: Research, Publications, Consultancy, FDPs*
- **C6.1: Research Publications (30 Marks)**: Scopus/Web of Science indexed journal papers, conference proceedings per regular faculty.
- **C6.2: Sponsored Research Projects (25 Marks)**: Research grants received from government and private agencies (DST, AICTE, BCUD).
- **C6.3: Development Activities & Products (20 Marks)**: Patents filed/granted, working commercial prototypes, lab setup development.
- **C6.4: Consultancy Projects (20 Marks)**: Revenue earned through testing, consulting, and industrial problem resolution.
- **C6.5: Faculty Development Programs (FDPs) (25 Marks)**: Participation in one-week or two-week AICTE ATAL / NPTEL FDPs and STTPs.

---

### CRITERION 7: Facilities & Technical Support (100 Marks)
*Cluster: Resources & Governance | Focus: Laboratories, Equipment, Safety, Software*
- **C7.1: Classrooms & Seminar Halls (10 Marks)**: ICT-enabled classrooms, smart interactive boards, acoustic conditioning.
- **C7.2: Laboratories & Equipment (40 Marks)**: Adequate setups for syllabus requirements, high-voltage test setups, calibration records.
- **C7.3: Computing Facilities & Internet (15 Marks)**: 1:1 student-to-computer ratio during lab sessions, 1 Gbps leased line connectivity.
- **C7.4: Laboratories Maintenance & Safety (15 Marks)**: First aid boxes, fire extinguishers, MCB protective cutoffs, lab operating procedures.
- **C7.5: Technical Supporting Staff (20 Marks)**: Qualified lab assistants and technicians with diploma or degree credentials.

---

### CRITERION 8: Continuous Improvement (80 Marks)
*Cluster: Quality Assurance | Focus: Closing-the-Loop, PO Attainment Action Plans*
- **C8.1: PO/PSO Attainment Actions (30 Marks)**: Concrete remedial actions taken based on previous cycle attainment deficits.
- **C8.2: Academic Audit & Feedback System (20 Marks)**: Internal Quality Assurance Cell (IQAC) audit reports and external reviews.
- **C8.3: Improvement in Placements, Higher Studies & Entrepreneurship (20 Marks)**: Trends in median salary and top recruiters over 3 years.
- **C8.4: Improvement in Enrolment & Admissions (10 Marks)**: Cutoff trends and admitted student intake quality.

---

### CRITERION 9: Student Support Systems & Governance (120 Marks)
*Cluster: Institution Level | Focus: Mentoring, Anti-Ragging, Library, Statutory Bodies*
- **C9.1: Mentoring & Counseling System (20 Marks)**: Mentor-mentee ratio ($\le 1:20$), counseling register logs, personal guidance.
- **C9.2: Feedback on Facilities & Action Taken (15 Marks)**: Library, hostel, mess, transport, and canteen feedback mechanisms.
- **C9.3: Co-Curricular & Extra-Curricular Activities (20 Marks)**: Sports, cultural festivals, technical competitions, NSS/NCC units.
- **C9.4: Statutory Governance & Anti-Ragging (20 Marks)**: Functional Anti-Ragging Committee, ICC, SC/ST cell, Grievance Redressal Committee.
- **C9.5: Library & Information Resources (25 Marks)**: E-journal subscriptions (IEEE Xplore, DELNET), OPAC library software, reading hall capacity.
- **C9.6: Institutional Budget & Utilization (20 Marks)**: Recurring and non-recurring 3-year budget allocations and audited expenditure balance sheets.

---

### PART D: Statutory Declarations & Signatures
Mandatory digital legal declaration stating:
1. All figures, claims, and documents submitted in the SAR are authentic and verified.
2. The program meets all AICTE and university affiliating norms.
3. Signatories: Principal (Dr. G.A. Hinge), HOD Electrical (Kanade Sir), NBA Coordinator (Hasarmuni Sir).

---

## 6. End-to-End Enterprise System Architecture

AccreditIQ uses a modern, cloud-native, multi-tier decoupled architecture designed for high throughput, sub-second query latency, and zero data leakage:

```
┌─────────────────────────────────────────────────────────────────────────────────┐
│                        FRONTEND CLIENT TIER (React 18)                          │
│   Vite · TypeScript · Vanilla CSS Tokens · Redux Toolkit · React Query · Vapi   │
│   LiveKit Audio/Video SDK · WebSocket Realtime Client · TanStack Virtual        │
└────────────────────────────────────────┬────────────────────────────────────────┘
                                         │ HTTPS / REST / WebSockets / WebRTC
                                         ▼
┌─────────────────────────────────────────────────────────────────────────────────┐
│                         NODE.JS EXPRESS 4 API GATEWAY                           │
│     PORT 3001 · Ed25519 JWT Auth · Node Scoping · WS Server (/ws/connect)       │
│     Zod Validation · CORS · Multer Uploads · In-Memory Snapshot Cache (30s)     │
└────────┬───────────────────────────────┬───────────────────────────────┬────────┘
         │                               │                               │
         ▼                               ▼                               ▼
┌──────────────────┐           ┌──────────────────┐           ┌──────────────────┐
│   MIGRATED 5-DB  │           │   6-POOL MULTI   │           │   OBJECT VAULT   │
│   NEON POSTGRES  │           │    AI GATEWAY    │           │   STORAGE & RAG  │
├──────────────────┤           ├──────────────────┤           ├──────────────────┤
│ 1. aiq_core      │           │ Mistral Key Pool │           │ Backblaze B2 /   │
│ 2. aiq_evidence  │           │  - Key M1 (Bulk) │           │ AWS S3 Mumbai    │
│ 3. aiq_academic  │           │  - Key M2 (SAR)  │           │ pgvector 1024-dim│
│ 4. aiq_ai        │           │  - Key M3 (Res)  │           │ Hybrid RRF Rank  │
│ 5. aiq_ops       │           │ Groq Key Pool    │           │ Full-Text Search │
│                  │           │  - Key G1 (Voice)│           │                  │
│                  │           │  - Key G2 (Exec) │           │                  │
│                  │           │  - Key G3 (NLI)  │           │                  │
└──────────────────┘           └──────────────────┘           └──────────────────┘
```

---

## 7. 5-Domain Distributed Database Architecture (Neon Serverless PostgreSQL)

AccreditIQ breaks database state into five distinct physical databases on Neon Serverless PostgreSQL to ensure strict separation of concerns, isolation of sensitive student records, and independent auto-scaling:

### 7.1 Database 1: `aiq_core` (Tenancy, Identity, Scopes & Realtime Connect)
- **`tenants`**: Multi-tenant institutional organizations (e.g., TSSM Group).
- **`org_nodes`**: Hierarchical institutional tree nodes (`type`: `group`, `college`, `department`) with branding, codes, parent links.
- **`departments`**: Academic engineering departments (e.g., Electrical, E&TC).
- **`users`**: User records with `login_id`, `email`, `password_hash` (PBKDF2-SHA512), `role`, `tenant_id`, `department_id`, `mfa_enabled`, `mfa_secret`, `must_change_password`, `failed_login_attempts`, `locked_until`.
- **`sar_cycles`**: Active accreditation cycle tracking academic year and submission deadlines.
- **`criteria`**: Static catalog of C1–C9 criteria definitions and maximum marks.
- **`criterion_responses`**: Departmental SAR narratives, scored marks, word counts, and completion percentages.
- **`sar_approvals`**: 5-tier audit approval records with reviewer comments.
- **`tasks`**: Departmental task assignments with priority and due dates.
- **`readiness_snapshots`**: Daily/event snapshots of aggregate readiness score, estimated mark bounds, per-criterion marks, and KPIs.
- **`change_events`**: Normalized audit change feed capturing entity deltas and actor IDs.
- **`user_view_state`**: User active scope and last-seen timestamps.
- **`dept_targets`**: Leadership-defined performance milestones and target dates.
- **`alert_rules` & `alerts`**: Configurable compliance and readiness risk alert triggers.
- **`conversations`**: Connect communication channels (`dm`, `dept_channel`, `criterion_channel`, `announcement`).
- **`conversation_members`**: Channel membership, unread sequence pointers, notification preferences (`all`, `mentions`, `mute`).
- **`messages`**: Real-time messages with monotonic sequence numbers (`seq`), idempotency keys (`client_msg_id`), mentions, attachments, and full-text search tsvector.
- **`message_reactions`, `message_pins`, `saved_messages`**: Interactive message enhancements.
- **`announcements` & `announcement_acknowledgements`**: Broadcast leadership messages with explicit read and acknowledgment tracking.
- **`request_cards`**: Structured status checks, evidence requests, task requests, and approval cards.
- **`polls` & `poll_votes`**: Real-time team polling.
- **`calls` & `call_participants`**: LiveKit audio/video session records, room names, and meeting minutes.
- **`notification_preferences` & `push_subscriptions`**: Web Push and email notification settings.
- **`retention_policies`**: Compliance data retention and legal hold management.

### 7.2 Database 2: `aiq_evidence` (Document Vault & Vector Search)
- **`evidence_files`**: Uploaded evidence file records, MIME types, file size, SHA-256 hashes, Backblaze B2 URLs.
- **`evidence_links`**: Many-to-many associations linking files to specific criteria, sub-criteria, page numbers, and bounding-box region anchors.
- **`knowledge_chunks`**: Document text chunks with 1024-dimensional dense vector embeddings (`vector(1024)`) and PostgreSQL `tsvector` generated columns for hybrid Reciprocal Rank Fusion (RRF) search.

### 7.3 Database 3: `aiq_academic` (Curriculum, Attainment & Encrypted Assessments)
- **`programs`**: Degree programs (e.g., B.E. Electrical Engineering).
- **`courses`**: Semester-wise course catalog with SPPU syllabus PDF links.
- **`course_outcomes`**: 6 Course Outcomes per course mapped to Bloom's Revised Taxonomy levels.
- **`articulation_matrix`**: The $6 \times 12$ CO-PO and CO-PSO mapping correlation matrix (Levels 0–3) with natural language justifications.
- **`student_assessments`**: Student examination scores with `encrypted_student_pii` encrypted at rest using AES-256-GCM.

### 7.4 Database 4: `aiq_ai` (Trust Registry, Model Telemetry & NLI Claims)
- **`ai_runs`**: Cryptographic trust records tracking every model invocation, prompt hash, provider, key pool, model name, token usage, and latency.
- **`claim_verifications`**: Natural Language Inference (NLI) verification verdicts (`ENTAILMENT`, `CONTRADICTION`, `NEUTRAL`) and confidence scores.
- **`prompt_versions`**: Versioned system prompt registry ensuring reproducibility.

### 7.5 Database 5: `aiq_ops` (Activity Log, Outbox Relay & Rate Limiting)
- **`outbox`**: Transactional outbox relay queue for asynchronous event publishing.
- **`activity_log`**: SHA-256 hash-chained immutable audit log where each event incorporates the previous event's hash (`curr_hash = SHA256(prev_hash + actor_id + action + timestamp)`).
- **`rate_limits`**: Token-bucket rate limiter tracking client token allocations.
- **`login_events`**: Audit tracking of all authentication attempts, client IP addresses, user agents, and lockout events.

---

## 8. Cryptographic Security, Ed25519 Auth, TOTP MFA & DPDP Act Compliance

### 8.1 Asymmetric Ed25519 Token Architecture
- **Access Tokens**: Short-lived (15 minutes), signed using asymmetric Ed25519 private keys. Payload includes `userId`, `tenantId`, `role`, `capabilities`, and resolved `scope`.
- **Refresh Tokens**: Cryptographically random 64-character tokens stored as SHA-256 hashes in `aiq_core`. Employs family rotation: if an old refresh token is reused, all tokens in the family are instantly revoked.
- **WebSocket Ticket Handshake**: 60-second single-use tickets (`/api/connect/ticket`) allow browser clients to authenticate WebSocket upgrades without transmitting long-lived JWTs in WebSocket query strings.

### 8.2 Mandated TOTP Multi-Factor Authentication
- Multi-factor authentication is strictly enforced for administrative and executive roles:
  - `director`, `principal`, `coordinator`, `platform_admin`.
- Generates RFC 6238 compliant TOTP secrets via standard authenticator apps (Google Authenticator, Microsoft Authenticator).
- Unregistered users in mandated roles are automatically redirected to `/first-login` to establish MFA before gaining dashboard access.

### 8.3 First-Login Forced Password Reset Flow
- Default seeded or administrative accounts possess a `must_change_password` flag.
- Login issuance returns a temporary token (`tempToken`) valid only for the `/api/auth/first-login-change-password` endpoint.
- Enforces strict password complexity (min 8 characters, uppercase, lowercase, numbers, special symbols) before full access tokens are issued.

### 8.4 Automated Account Lockout Defense
- Tracks consecutive failed attempts in `aiq_core.users.failed_login_attempts`.
- Reaching 5 consecutive failed attempts sets `locked_until = NOW() + 15 minutes`.
- Returns HTTP 423 Locked with minutes remaining. Timing-safe password comparisons prevent side-channel timing attacks.

### 8.5 DPDP Act (India 2023) Compliant Envelope Encryption
- Student examination records and PII are protected using envelope encryption:
  - A 256-bit Data Encryption Key (DEK) encrypts the raw record using AES-256-GCM with a unique 96-bit initialization vector (IV) and 128-bit authentication tag.
  - The ciphertext is stored in format `iv:authTag:ciphertext`. No plaintext student marks reside in database backups.

---

## 9. Multi-Institution Org Hierarchy, Node Scoping & Scope Selection

AccreditIQ models complex multi-campus educational trusts (like TSSM & JSPM) through the `org_nodes` table:

```
                          ┌──────────────────────────┐
                          │   JSPM / TSSM Group      │
                          │   (type: 'group')        │
                          └────────────┬─────────────┘
                                       │
                ┌──────────────────────┴──────────────────────┐
                ▼                                             ▼
     ┌────────────────────────┐                    ┌────────────────────────┐
     │   TSSM BSCOER Narhe    │                    │   JSPM ICOER Wagholi   │
     │   (type: 'college')    │                    │   (type: 'college')    │
     └──────────┬─────────────┘                    └──────────┬─────────────┘
                │                                             │
      ┌─────────┴─────────┐                         ┌─────────┴─────────┐
      ▼                   ▼                         ▼                   ▼
┌───────────┐       ┌───────────┐             ┌───────────┐       ┌───────────┐
│ Dept: EE  │       │ Dept: ETC │             │ Dept: EE  │       │ Dept: COMP│
│ (dept)    │       │ (dept)    │             │ (dept)    │       │ (dept)    │
└───────────┘       └───────────┘             └───────────┘       └───────────┘
```

### 9.1 The Role Scope Matrix
- **Director / Platform Admin**: Global scope across all colleges and departments. Permitted to switch views across colleges.
- **Principal**: College-wide scope covering all engineering departments under their specific institution.
- **NBA Coordinator**: Institutional oversight across all departments within their college for SAR cycles.
- **HOD (Head of Department)**: Scoped strictly to their academic department (e.g., Electrical).
- **Faculty Member**: Scoped to assigned criteria (e.g., C3 Assessment) and allocated course portfolios.

### 9.2 The Scope Selection Page (`/select-scope`)
- When leadership logs in, they are presented with an interactive Scope Selection matrix showing:
  - Multi-college overview with current readiness score rings.
  - Department cards with SAR cycle status, missing evidence counts, and active tasks.
  - One-click entry into executive view (`/exec`), portfolio view (`/director`), or department view (`/d/:departmentId`).

---

## 10. Executive Leadership Dashboard & Portfolio Intelligence (Director & Principal)

Accessible at `/exec` and powered by `execService.js` and `snapshotService.js`, the Executive Dashboard delivers real-time visibility across all campuses without needing to manually query individual department heads:

### 10.1 Key Executive Capabilities
1. **Aggregated Readiness Hero**:
   - Computes weighted group readiness across all colleges and departments.
   - Dynamic projection models estimating readiness on scheduled audit date.
2. **Marks at Risk Waterfall (`MarksAtRiskWaterfall.tsx`)**:
   - Breaks down potential marks lost per criterion due to missing documentation, poor FQI, or low SFR.
3. **Target vs. Actual Bullet Charts (`MarksBulletChart.tsx`)**:
   - Visualizes target marks (e.g., 780 for 6-year tier) against current verified baseline.
4. **Cross-Department Risk Heatmap Matrix (`RiskHeatmapMatrix.tsx`)**:
   - High, medium, and low risk distribution matrix categorizing critical compliance vulnerabilities.
5. **5-Tier Approval Pipeline Tracker (`ApprovalPipelineWidget.tsx`)**:
   - Real-time visualization of criteria moving through Faculty $\rightarrow$ Coordinator $\rightarrow$ HOD $\rightarrow$ Principal sign-offs.
6. **"What Changed" Hash-Chained Audit Feed (`WhatChangedWidget.tsx`)**:
   - Delta tracker showing who uploaded files, modified marks, or approved criteria in the last 24 hours.
7. **Communication Velocity & Action Items (`CommunicationHealthWidget.tsx`)**:
   - Tracks overdue leadership requests, unacknowledged announcements, and urgent tasks.
8. **Executive Briefing & Explanations (`ExecutiveBriefingModal.tsx`)**:
   - One-click AI synthesis summarizing institutional readiness, top 3 risks, and recommended actions for upcoming governing body meetings.

---

## 11. AccreditIQ Connect (Real-Time WebSockets, Collaboration & LiveKit Calling)

AccreditIQ Connect is a real-time, compliance-grade collaboration fabric embedded into the accreditation platform, eliminating external communication tools and keeping all accreditation dialogues tied to specific criteria.

### 11.1 Real-Time WebSocket Infrastructure
- **Mount Point**: `ws://localhost:3001/ws/connect`
- **Handshake**: Authenticated using single-use 60s tickets.
- **Protocol**: JSON framing with client message sequence tracking (`seq`), bidirectional typing indicators, user presence events (`online`, `idle`, `offline`), and optimistic UI updates.

### 11.2 LiveKit High-Performance Audio/Video Calling
- Embedded audio/video conferencing powered by `livekit-server-sdk` and `livekit-client`:
  - Instant Criteria Huddles (e.g., Faculty and Coordinator reviewing Criterion 3).
  - 1-on-1 Calls and Leadership Review Rooms with real-time screen sharing.
  - Global `CallBar`, `IncomingCallBanner`, and `CallRoomModal` supporting seamless in-app meetings without external software.

### 11.3 Broadcast Announcements with Read & Acknowledgment Tracking
- Directors, Principals, and Coordinators can broadcast priority announcements to college or department channels.
- **Acknowledgment Tracker (`AckTrackerModal.tsx`)**: Real-time modal showing exactly which faculty members have read and formally acknowledged the directive.
- **One-Click Reminder Engine**: Leaders can send instant push/chat reminders to unacknowledged faculty.

### 11.4 Contextual Request Cards & Interactive Polls
- **Structured Request Cards (`RequestCardView.tsx`)**: Leaders can issue formal evidence requests (e.g., "Submit Unit Test 2 Rubrics by Friday") directly in chat. Recipients click "Submit Evidence" or "Mark Done" inside the card.
- **Interactive Poll Cards (`PollCardView.tsx`)**: Real-time voting for scheduling mock audits or selecting DAB dates.

### 11.5 Compliance Governance & Retention Policies
- Automated message retention policies (`connectRetention.js`) enforcing archival or purging according to university statutory rules.
- 15-minute edit window, audit tombstones for deleted messages, and full-text search across permitted conversations.

---

## 12. Multi-Pool Enterprise AI Gateway (6 Key Pools & Task Routing)

AccreditIQ isolates AI requests across 6 distinct API key pools across Mistral AI and Groq Cloud:

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                 ACCREDITIQ MULTI-POOL ENTERPRISE AI GATEWAY                 │
├──────────────────────────────────────┬──────────────────────────────────────┤
│  MISTRAL AI POOL (3 Dedicated Keys)  │  GROQ CLOUD POOL (3 Dedicated Keys)  │
├──────────────────────────────────────┼──────────────────────────────────────┤
│  Key M1: Bulk Ingestion & Embeddings │  Key G1: Realtime Voice ("Hey AIQ")  │
│  (mistral-embed 1024-dim, OCR)       │  (Groq Whisper Large-v3 STT)         │
├──────────────────────────────────────┼──────────────────────────────────────┤
│  Key M2: Grounded SAR Generation     │  Key G2: Executive Assistant Agent   │
│  (Mistral Large, CO-PO Matrices)     │  (Llama-3.3-70b-versatile)           │
├──────────────────────────────────────┼──────────────────────────────────────┤
│  Key M3: Interactive & Failover      │  Key G3: High-Volume Verification    │
│  (Query embeddings, eval harness)    │  (NLI Claim Entailment, Bloom Class) │
└──────────────────────────────────────┴──────────────────────────────────────┘
```

### 12.1 Automatic Rate-Limit Failover & Retry Logic
- If any key encounters HTTP 429 (Rate Limit) or 503 (Overloaded), the gateway automatically rotates to backup keys in the pool with exponential backoff and jitter.
- Every invocation generates an immutable record in `aiq_ai.ai_runs`.

---

## 13. The 11 Deterministic NBA GAPC V4.0 Mathematical Calculators

AccreditIQ houses 11 strictly deterministic calculation engines in `server/src/calculators/nbaCalculators.js`:

### Calculator 1: Student-Faculty Ratio (SFR) — Criterion 5.1
$$\text{SFR} = \frac{S_1 + S_2 + S_3}{F_1 + F_2 + F_3}$$
- Where $S = \text{UG Sanctioned Intake} \times 4 + \text{PG Intake} \times 2$.
- $F = \text{Regular Faculty with Ph.D./M.Tech}$.
- Scored: $\text{SFR} \le 15:1 \rightarrow 20\text{ Marks}$; $\text{SFR} \le 20:1 \rightarrow \frac{20 \times 15}{\text{SFR}}$; $\text{SFR} > 20:1 \rightarrow 0\text{ Marks}$.

### Calculator 2: Faculty Qualification Index (FQI) — Criterion 5.2
$$\text{FQI} = 2.5 \times \left( \frac{10X + 6Y + 4Z}{F_{\text{required}}} \right)$$
- $X = \text{Ph.D. Faculty}$, $Y = \text{M.Tech Faculty}$, $Z = \text{B.Tech Faculty}$. Max 20 Marks.

### Calculator 3: Faculty Cadre Ratio — Criterion 5.3
$$\text{Target Ratio} = 1 \text{ Professor} : 2 \text{ Associate Professors} : 6 \text{ Assistant Professors}$$
$$\text{Cadre Marks} = \left(\frac{\text{Actual Prof}}{\text{Required Prof}} \times 6\right) + \left(\frac{\text{Actual Assoc}}{\text{Required Assoc}} \times 6\right) + \left(\frac{\text{Actual Asst}}{\text{Required Asst}} \times 8\right)$$

### Calculator 4: Faculty Retention Rate — Criterion 5.4
$$\text{Retention Rate} = \left( \frac{\text{Faculty retained over 3 assessment years}}{\text{Total faculty at start of 3-year window}} \right) \times 100$$
- $\ge 90\% \rightarrow 15\text{ Marks}$; $\ge 75\% \rightarrow 12\text{ Marks}$; $\ge 60\% \rightarrow 8\text{ Marks}$.

### Calculator 5: Academic Performance Index (API) — Criterion 4.4
$$\text{API} = \frac{1}{N} \sum_{i=1}^{N} \text{CGPA}_i$$
$$\text{API Marks} = \text{API} \times 1.5 \quad (\text{Max 15 Marks})$$

### Calculator 6: Enrolment Ratio (ER) — Criterion 4.1
$$\text{ER} = \left( \frac{\text{Total Students Admitted in 1st Year + Lateral Entry}}{\text{Sanctioned Intake}} \right) \times 100$$
- $\ge 90\% \rightarrow 20\text{ Marks}$; $\ge 80\% \rightarrow 18\text{ Marks}$; $\ge 70\% \rightarrow 16\text{ Marks}$; $\ge 60\% \rightarrow 14\text{ Marks}$.

### Calculator 7: Placement, Higher Studies & Entrepreneurship Index — Criterion 4.5
$$\text{Index} = \left( \frac{P + H + E}{N} \right) \times 100$$
- $P = \text{Placed}$, $H = \text{Higher Studies (GATE/GRE/CAT)}$, $E = \text{Entrepreneurs Registered}$. Max 30 Marks.

### Calculator 8: Success Rate Without Backlog — Criterion 4.2
$$\text{SI} = \left( \frac{\text{Students graduating in 4 years without backlogs}}{\text{Cohort size entering 1st year}} \right) \times 100$$
$$\text{Marks} = 25 \times \text{SI}$$

### Calculator 9: Success Rate With Backlog — Criterion 4.3
$$\text{SI}_{\text{backlog}} = \left( \frac{\text{Students graduating in 4 years with backlogs cleared}}{\text{Cohort size entering 1st year}} \right) \times 100$$
$$\text{Marks} = 15 \times \text{SI}_{\text{backlog}}$$

### Calculator 10: Course Outcome Attainment (CO Attainment) — Criterion 3.7
$$\text{CO Attainment} = (0.80 \times \text{Direct Assessment CIE + SEE}) + (0.20 \times \text{Indirect Course Exit Survey})$$

### Calculator 11: Program Outcome Attainment (PO Attainment) — Criterion 3.8
$$\text{Direct PO}_j = \frac{\sum_{i=1}^{m} (\text{CO}_i \times \text{Mapping Level}_{ij})}{\sum_{i=1}^{m} \text{Mapping Level}_{ij}}$$
$$\text{Overall PO}_j = (0.80 \times \text{Direct PO}_j) + (0.20 \times \text{Indirect Exit Survey}_j)$$

---

## 14. Calculation Trace Engine & Mathematical Transparency Modal

When an auditor or HOD views any calculated score on the dashboard, clicking **"View Mathematical Proof"** opens `CalculationTraceModal.tsx`:
1. **Formula Display**: Rendered in clear mathematical LaTeX.
2. **Step-by-Step Substantiation**: Shows raw numbers extracted from the database.
3. **Audit Trail**: Identifies source documents (e.g., "SPPU Exam Ledger May 2025, Page 14").
4. **Interactive What-If Playground**: Allows HODs to simulate the impact of hiring 2 additional Ph.D. faculty on FQI and Cadre scores.

---

## 15. Natural Language Inference (NLI) Claim Verification Engine

To prevent narrative hallucination, SAR narrative claims are verified using Groq G3 NLI models:
1. **Claim Extraction**: Extracts factual assertions from drafts (e.g., *"All 12 electrical power labs have working 3-phase isolation transformers"*).
2. **Premise Retrieval**: Retrieves top matching knowledge chunks from `aiq_evidence.knowledge_chunks`.
3. **Inference Classification**:
   - `ENTAILMENT`: Premise confirms claim ($>85\%$ confidence). Tagged as verified.
   - `CONTRADICTION`: Premise contradicts claim (e.g., invoice shows only 6 transformers purchased). Flaggers trigger immediate compliance alerts.
   - `NEUTRAL`: Insufficient documentary evidence. Flagged as unverified claim requiring documentation upload.

---

## 16. Bloom's Taxonomy Cognitive Balance Exam Paper Auditor

Under GAPC V4.0, examination question papers must prioritize Higher Order Thinking Skills (HOTS):
- **LOTS (Lower Order Thinking Skills)**: Remember (L1), Understand (L2).
- **HOTS (Higher Order Thinking Skills)**: Apply (L3), Analyze (L4), Evaluate (L5), Create (L6).
- **The AccreditIQ Auditor (`ExamBloomAuditor.tsx`)**:
  - Ingests exam question papers via PDF upload or text paste.
  - Classifies each sub-question into Bloom's Revised Taxonomy levels.
  - Computes the HOTS vs LOTS mark ratio. If $\text{HOTS} < 60\%$, the paper is rejected with specific suggestions to rephrase questions (e.g., change *"Define Faraday's Law"* to *"Analyze the effect of core saturation on transformer regulation"*).

---

## 17. Event Evidence Gate EVD-07 (Pre-Audit Evidence Capture)

Criterion 2, 6, and 9 mandate proof of academic events (workshops, guest lectures, industrial visits, FDPs). The Event Evidence Gate (`EventsPanel.tsx`) enforces the **3-Point Cryptographic Proof Rule**:
1. **Point 1: Activity Report**: Objective, syllabus linkage, outcome summary.
2. **Point 2: Geotagged Photographs**: Time-stamped, GPS-tagged lab/event photos.
3. **Point 3: Signed Attendance Sheets**: Physical student/faculty sign-in sheet scan.
*Unless all 3 items are uploaded and verified, the event marks cannot be counted toward the SAR.*

---

## 18. 5-Tier Institutional Approval Workflow & State Machine

Accreditation narratives move through a formal 5-tier state machine:
```
[Draft] ──> [Faculty Review] ──> [Coordinator Review] ──> [HOD Approval] ──> [Principal Sign-off]
```
- **Rejection / Return Loops**: At any level, a reviewer can return the section with specific line-item comments.
- **Audit Logging**: Every approval action is cryptographically signed and stored in `aiq_core.sar_approvals` and `aiq_ops.activity_log`.

---

## 19. Visiting Committee Audit Simulator & Readiness Engine

Accessible at `/dashboard` (Simulator Panel), the Audit Simulator predicts the outcome of an on-site NBA Visiting Team review:
1. **Accreditation Verdict**:
   - **Full Accreditation (6 Years)**: Overall Score $\ge 750 / 1000$ and Criteria C1–C8 $\ge 60\%$ each.
   - **Provisional Accreditation (3 Years)**: Overall Score $\ge 600 / 1000$ and at least 2 Tier-II criteria $\ge 60\%$.
   - **Not Accredited (< 600 Marks)**: Fails to meet minimum thresholds.
2. **Weakness & Deficiency Detector**: Identifies sub-criteria where marks are vulnerable to deductions during physical inspections.

---

## 20. Evidence Vault, Object Storage & Hybrid RRF Vector Search

- **Object Storage**: Files are stored in Backblaze B2 (or AWS S3 Mumbai) with SHA-256 integrity hashes.
- **Text Extraction**: Processed using Mistral OCR and PDF chunking engines.
- **Hybrid Search**: Combines dense vector similarity (`vector(1024)` via pgvector) and sparse lexical search (`tsvector` with English dictionary) using Reciprocal Rank Fusion:
  $$\text{RRF Score}(d) = \frac{1}{60 + \text{Rank}_{\text{dense}}(d)} + \frac{1}{60 + \text{Rank}_{\text{sparse}}(d)}$$

---

## 21. Automated CO-PO Mapping Studio & Attainment Engine

- **Interactive $6 \times 12$ Matrix (`COPOMapping.tsx`)**:
  - Maps 6 Course Outcomes against 12 Program Outcomes (PO1–PO12) and 2 Program Specific Outcomes (PSO1–PSO2).
  - Select correlation levels: $0$ (No correlation), $1$ (Slight/Low), $2$ (Moderate/Medium), $3$ (Substantial/High).
- **AI Articulation Assistant**: Suggests correlation levels with formal pedagogical justifications based on the SPPU syllabus.

---

## 22. Voice Assistant & Multimodal Engine ("Hey AccreditIQ")

- **Wake Word Detection**: Always-on in-browser wake-word engine detecting *"Hey AccreditIQ"*.
- **Visual Waveform**: Floating Gemini-style animated waveform card (`AIChatBot.tsx`).
- **Real-Time Voice Streaming**: Integrates Vapi AI and Groq Whisper Large-v3 for hands-free voice inquiries (e.g., *"What is our current SFR in Electrical?"* or *"List all missing evidence files for Criterion 3"*).

---

## 23. Flagship SAR Report Generator & Puppeteer PDF Export

- **AI SAR Drafter (`SARGeneratorPage.tsx`)**:
  - Assembles comprehensive, fully formatted SAR narrative chapters for any criterion.
  - Automatically injects verified mathematical tables, Faculty matrices, and evidence hyperlinks.
- **Headless Chromium PDF Compiler (`server/src/routes/pdf.js`)**:
  - Uses Puppeteer and Handlebars (`sar-report.hbs`) to render official NBA-compliant print layouts with institutional crests, running headers, table numbering, and signature blocks.

---

## 24. Complete Feature Inventory & Frontend Component Catalog

### 24.1 All 20 Application Pages
1. `LandingPage.tsx`: 3D scroll-perspective marketing and feature showcase page.
2. `LoginPage.tsx`: Gamified lamp-slider authentication with clickable demo credentials.
3. `ScopeSelectionPage.tsx`: Multi-campus institutional scope selector (Group $\rightarrow$ College $\rightarrow$ Department).
4. `FirstLoginPasswordChangePage.tsx`: Forced password reset and complexity validation.
5. `MfaChallengePage.tsx`: 6-digit TOTP verification challenge for administrative roles.
6. `ExecDashboardPage.tsx`: Executive leadership intelligence dashboard for Director and Principal.
7. `DashboardPage.tsx`: Master unified accreditation dashboard.
8. `CriterionWorkspace.tsx`: Focused sub-criterion checklists, narrative editor, and evidence linker.
9. `SARGeneratorPage.tsx`: Flagship AI SAR narrative drafting and scoring workspace.
10. `SARProgressPage.tsx`: High-level criteria marks progress summary.
11. `FacultyDashboardPage.tsx`: Personalized workstation for individual faculty course and task allocations.
12. `MessagesPage.tsx`: Full-page AccreditIQ Connect real-time communications console.
13. `DocumentSearchPage.tsx`: Cross-document hybrid full-text and vector search engine.
14. `ReportsPage.tsx`: Official NBA SAR preview and PDF export launcher.
15. `AdminPage.tsx`: Platform user administration, role assignment, and institutional controls.
16. `SettingsPage.tsx`: Institutional parameters, academic year configurations, and department setup.
17. `PartAPage.tsx`: Part A Institutional Information intake form.
18. `PartDPage.tsx`: Part D Statutory Declarations and digital signatures page.
19. `CalculationDrawer.tsx` / `ExplainMetricModal.tsx`: Metric calculation breakdown.
20. `KnowledgeHubModal.tsx`: Master institutional compliance reference dialog.

### 24.2 Modular Component Catalog (85+ Components)
- **Executive Suite (`src/components/exec/`)**:
  - `ExecHeader`, `ReadinessHero`, `KpiStrip`, `DailyPulseCard`, `MarksAtRiskWaterfall`, `MarksBulletChart`, `RiskHeatmapMatrix`, `DirectorPortfolioHeatmap`, `ApprovalPipelineWidget`, `WhatChangedWidget`, `CommunicationHealthWidget`, `EvidenceHealthWidget`, `ProgressVsPlan`, `DepartmentFactSheet`, `FacultyWorkTable`, `WorkloadBalance`, `OutcomesSnapshot`, `Next30DaysTimeline`, `ActivityHeatmapCalendar`, `SmartInsightsPanel`, `ExecutiveBriefingModal`, `CalculationDrawer`, `ExplainMetricModal`, `KnowledgeHubModal`, `AuditReadinessChips`.
- **Connect Collaboration Suite (`src/components/connect/`)**:
  - `ConversationList`, `ConversationView`, `MessageComposer`, `ThreadDrawer`, `QuickSwitcher`, `AnnouncementComposerModal`, `AckTrackerModal`, `RequestCardView`, `ActionItemsReviewModal`, `PollCardView`, `CallBar`, `CallRoomModal`, `IncomingCallBanner`, `ConnectCompactPanel`, `ConnectDock`, `ConnectSettingsModal`, `GovernanceModal`.
- **Dashboard & Audit Components (`src/components/dashboard/`)**:
  - `CriteriaGrid`, `CriterionCard`, `ReadinessRing`, `MarksDistributionChart`, `KPITile`, `GapsPanel`, `TasksPanel`, `ActivityFeed`, `AIInsightsPanel`, `QuickActionsBar`, `EvidencePanel`, `EvidenceHealthBar`, `COPOMapping`, `AuditSimulator`, `ExamBloomAuditor`, `EventsPanel`, `ExportPanel`, `RiskHeatmap`, `DeadlineBanner`, `SubmissionReadinessChecklist`, `ClaimVerificationModal`.
- **Global Shell & Layout (`src/components/layout/`)**:
  - `DashboardShell`, `Sidebar`, `TopBar`, `AIChatBot`.

---

## 25. Exhaustive REST, WebSocket, SSE & Multipart API Specification

All endpoints are hosted on `http://localhost:3001` with `/api` prefixes:

### 25.1 Authentication & Security (`/api/auth`)
- `POST /api/auth/login`: Authenticate with `loginId` or `email` + `password`. Returns `accessToken` or MFA challenge token.
- `POST /api/auth/mfa/challenge`: Verify 6-digit TOTP token during login.
- `POST /api/auth/first-login-change-password`: Force initial password reset.
- `POST /api/auth/refresh`: Exchange rotating refresh token for a new access token.
- `GET /api/auth/me`: Fetch authenticated user profile, permissions, and active scope.
- `POST /api/auth/logout`: Invalidate session and revoke refresh token family.

### 25.2 Organization & Scopes (`/api/org`)
- `GET /api/org/tree`: Return accessible organizational tree (`group` $\rightarrow$ `college` $\rightarrow$ `department`).
- `GET /api/org/colleges`: List colleges in caller's permitted scope.
- `GET /api/org/departments/:collegeId`: List departments under a college.
- `GET /api/org/cycles/:departmentId`: List active SAR cycles and academic years.

### 25.3 Executive Intelligence (`/api/exec`)
- `GET /api/exec/summary`: Aggregated executive KPIs, readiness score, and risk count.
- `GET /api/exec/portfolio`: Multi-college comparative readiness matrix for Directors.
- `GET /api/exec/changes`: Hash-chained audit change feed with entity deltas.
- `GET /api/exec/faculty-workload`: Departmental faculty workload distribution.
- `POST /api/exec/snapshot`: Trigger on-demand institutional readiness snapshot.

### 25.4 AccreditIQ Connect (`/api/connect`)
- `GET /api/connect/ticket`: Generate 60s ticket for WebSocket authentication.
- `GET /api/connect/conversations`: List user's active channels and DMs.
- `POST /api/connect/conversations`: Create a new conversation or channel.
- `GET /api/connect/conversations/:id/messages`: Paginated message history.
- `POST /api/connect/conversations/:id/messages`: Send a message with `client_msg_id` idempotency.
- `POST /api/connect/announcements`: Broadcast leadership announcement.
- `GET /api/connect/announcements/:id/tracker`: Real-time read and acknowledgment tracker.
- `POST /api/connect/announcements/:id/ack`: Acknowledge announcement.
- `POST /api/connect/announcements/:id/remind`: Send reminders to unacknowledged faculty.
- `POST /api/connect/calls`: Initiate LiveKit audio/video session.
- `POST /api/connect/calls/:id/token`: Generate LiveKit participant token.
- `POST /api/connect/cards/:id/respond`: Respond to structured request cards.

### 25.5 Real-Time WebSocket (`/ws/connect`)
- Client sends: `auth`, `ping`, `typing_start`, `typing_stop`.
- Server broadcasts: `message_created`, `message_updated`, `presence_changed`, `announcement_broadcast`, `call_incoming`.

### 25.6 Mathematical Calculators (`/api/calculator`)
- `POST /api/calculator/sfr`: Compute Student-Faculty Ratio.
- `POST /api/calculator/fqi`: Compute Faculty Qualification Index.
- `POST /api/calculator/cadre`: Compute Faculty Cadre Ratio.
- `POST /api/calculator/retention`: Compute Faculty Retention Rate.
- `POST /api/calculator/api`: Compute Academic Performance Index.
- `POST /api/calculator/placement`: Compute Placement & Higher Studies Index.
- `POST /api/calculator/all`: Run all 11 calculators concurrently.

### 25.7 Document Vault & AI Verification (`/api/vault`, `/api/claims`, `/api/events`)
- `POST /api/upload`: Multipart file upload to Backblaze B2/S3.
- `POST /api/claims/verify`: Run NLI claim verification against premise documents.
- `GET /api/events`: List departmental events with Evidence Gate EVD-07 status.
- `POST /api/events`: Create an event and link 3-point physical evidence files.

### 25.8 Academic Engine, AI & PDF Generation (`/api/academic`, `/api/chat`, `/api/export-pdf`)
- `GET /api/academic/courses`: List courses for program and semester.
- `POST /api/copo-map`: Generate AI CO-PO mapping matrix.
- `POST /api/chat`: Multimodal AI chatbot conversation.
- `POST /api/export-pdf`: Headless Chromium PDF generation.

---

## 26. Frontend Architecture, Navigation Flow & State Management

### 26.1 Routing & Role Guard Architecture (`src/App.tsx`)
- Routes are protected via `<ProtectedRoute allowedRoles={[...]} />`.
- When an unauthorized role attempts access, a standardized 403 Access Denied view redirects them to `/select-scope`.
- Global floating components (`AIChatBot`, `CallRoomModal`, `CallBar`, `IncomingCallBanner`) persist across all routes.

### 26.2 Redux Toolkit Store Topology (`src/store/`)
- **`authSlice`**: Tracks `currentUser`, JWT tokens, authenticated state, and login errors.
- **`uiSlice`**: Tracks `activePanel` (overview, criteria, evidence, co-po, bloom, audit, reports, etc.), selected `department`, and `cycle`.
- **`connectSlice`**: Tracks active conversations, unread badges, active calls, typing states, and participant lists.
- **`notificationsSlice`**: System toasts and compliance reminders.

---

## 27. Frontend Design System, Typography & Theming Tokens

Defined in `src/index.css` and `tailwind.config.js`:
- **Typography**: Inter (Google Fonts) with Outfit headings and JetBrains Mono for mathematical formulas.
- **Color Palette**: Curated dark & light mode tokens using HSL CSS variables:
  - Background: `var(--bg-primary)` (`#0B0F19` Dark, `#F8FAFC` Light)
  - Card Surfaces: `var(--bg-surface)` (`#111827` Dark, `#FFFFFF` Light)
  - Primary Accent: `var(--accent)` (`#4F46E5` Indigo / `#3B82F6` Blue)
  - Success: `var(--success)` (`#10B981` Emerald)
  - Warning: `var(--warning)` (`#F59E0B` Amber)
  - Danger: `var(--danger)` (`#EF4444` Rose)

---

## 28. Complete TypeScript Type System Reference

Defined in `src/types/index.ts`:
- **`User`**: `id`, `loginId`, `name`, `email`, `role`, `department`, `tenantId`, `capabilities`, `avatarInitials`.
- **`Criterion`**: `id`, `number`, `title`, `maxMarks`, `scoredMarks`, `cluster`, `subcriteria`.
- **`SubCriterion`**: `id`, `code`, `title`, `marks`, `scoredMarks`, `status`, `checklist`.
- **`EvidenceFile`**: `id`, `name`, `url`, `sizeBytes`, `mimeType`, `uploadedBy`, `sha256`, `verifiedStatus`.
- **`Conversation`**: `id`, `title`, `type`, `members`, `lastMessage`, `unreadCount`.
- **`Message`**: `id`, `conversationId`, `sender`, `body`, `type`, `seq`, `createdAt`, `reactions`, `attachments`.

---

## 29. Public Assets, Demonstration Fixtures & Seed Credentials

### 29.1 Seed Demonstration Accounts
All accounts in the database use the default seeded password: **`AccreditIQ@2026`**

| Role | Login ID | Email Address | Authorized Scope |
| :--- | :--- | :--- | :--- |
| **Director** | `director` | `director@bscoe.edu.in` | Global Group Portfolio (`/exec`, `/director`) |
| **Principal** | `principal` | `principal@bscoe.edu.in` | College Campus Wide (`/exec`, `/d/:deptId`) |
| **Coordinator** | `coordinator` | `coordinator@bscoe.edu.in` | All Departments (`/select-scope`, `/dashboard`) |
| **HOD Electrical**| `hod.ee` | `hod.ee@bscoe.edu.in` | Electrical Engineering Dept (`/d/EE`) |
| **HOD E&TC** | `hod.etc` | `hod.etc@bscoe.edu.in` | E&TC Engineering Dept (`/d/ETC`) |
| **Faculty Member**| `faculty.demo` | `faculty.demo@bscoe.edu.in`| Faculty Workstation (`/faculty`) |

---

## 30. Installation, Environment Variables & Production Deployment

### 30.1 Environment Variables Configuration (`.env.example` Reference)
```bash
# ── Server & Frontend Ports ──────────────────────────────────
NODE_ENV=development
PORT=3001
FRONTEND_URL=http://localhost:5173
VITE_API_URL=http://localhost:3001

# ── 5 Neon PostgreSQL Databases ──────────────────────────────
# Format: postgresql://[USER]:[PASSWORD]@[HOST]-pooler.[REGION].aws.neon.tech/[DB]?sslmode=require
DATABASE_URL_CORE=postgresql://user:password@ep-core-pooler.ap-southeast-1.aws.neon.tech/neondb?sslmode=require
DATABASE_URL_CORE_DIRECT=postgresql://user:password@ep-core.ap-southeast-1.aws.neon.tech/neondb?sslmode=require

DATABASE_URL_EVIDENCE=postgresql://user:password@ep-evidence-pooler.ap-southeast-1.aws.neon.tech/neondb?sslmode=require
DATABASE_URL_EVIDENCE_DIRECT=postgresql://user:password@ep-evidence.ap-southeast-1.aws.neon.tech/neondb?sslmode=require

DATABASE_URL_ACADEMIC=postgresql://user:password@ep-academic-pooler.ap-southeast-1.aws.neon.tech/neondb?sslmode=require
DATABASE_URL_ACADEMIC_DIRECT=postgresql://user:password@ep-academic.ap-southeast-1.aws.neon.tech/neondb?sslmode=require

DATABASE_URL_AI=postgresql://user:password@ep-ai-pooler.ap-southeast-1.aws.neon.tech/neondb?sslmode=require
DATABASE_URL_AI_DIRECT=postgresql://user:password@ep-ai.ap-southeast-1.aws.neon.tech/neondb?sslmode=require

DATABASE_URL_OPS=postgresql://user:password@ep-ops-pooler.ap-southeast-1.aws.neon.tech/neondb?sslmode=require
DATABASE_URL_OPS_DIRECT=postgresql://user:password@ep-ops.ap-southeast-1.aws.neon.tech/neondb?sslmode=require

# ── Mistral AI Key Pool ──────────────────────────────────────
MISTRAL_KEY_M1=mstrl_bulk_ingestion_key
MISTRAL_KEY_M2=mstrl_quality_generation_key
MISTRAL_KEY_M3=mstrl_interactive_eval_key
MISTRAL_API_KEY=mstrl_primary_key

# ── Groq Cloud Key Pool ──────────────────────────────────────
GROQ_KEY_G1=gsk_realtime_voice_whisper_key
GROQ_KEY_G2=gsk_executive_assistant_llama33_key
GROQ_KEY_G3=gsk_high_volume_verification_nli_key

# ── S3 / Backblaze B2 Object Storage ─────────────────────────
OBJECT_STORE_PROVIDER=s3
OBJECT_STORE_ENDPOINT=https://s3.us-east-005.backblazeb2.com
OBJECT_STORE_BUCKET=accreditiq-vault
OBJECT_STORE_REGION=us-east-005
OBJECT_STORE_ACCESS_KEY_ID=your_storage_access_key_id
OBJECT_STORE_SECRET_ACCESS_KEY=your_storage_secret_access_key

# ── Cryptographic Security & Envelope Encryption ─────────────
# 256-bit Ed25519 DER/PKCS8 Keypair base64 encoded
JWT_PRIVATE_KEY=your_ed25519_private_key_b64
JWT_PUBLIC_KEY=your_ed25519_public_key_b64
REFRESH_TOKEN_SECRET=your_32byte_hex_refresh_secret
DATA_ENCRYPTION_KEY=your_32byte_hex_aes256_key
```

### 30.2 Single-Command Development Launch
To start both the Vite frontend (`http://localhost:5173`) and Express backend API (`http://localhost:3001`) simultaneously:
```bash
npm run dev:all
```

Alternatively, run in separate terminals:
```bash
# Terminal 1: Backend Express API Server
npm run server

# Terminal 2: Frontend Vite Dev Server
npm run dev
```

---

## 31. Complete Project Directory & File Tree Reference

```
ACreditIQ-main-main/
├── ACCREDITIQ_PROJECT_MASTER_DOCUMENTATION.md  # Complete Technical Knowledge Base
├── CREDENTIALS.env                             # Master Environment & API Secrets
├── package.json                                # Frontend manifest & dev:all concurrent script
├── tsconfig.json                               # TypeScript compiler configuration
├── vite.config.ts                              # Vite dev server with /api proxy to :3001
├── index.html                                  # HTML5 entry template
├── public/                                     # Static assets, branding, and logos
│   ├── logo.jpeg                               # TSSM BSCOER college crest
│   ├── chatbot-icon.png                        # AccreditIQ assistant avatar
│   └── Dashboard.png                           # Dashboard preview screenshot
│
├── src/                                        # Frontend React 18 Application
│   ├── App.tsx                                 # HashRouter, protected routes, and modal mounting
│   ├── main.tsx                                # React DOM entry point
│   ├── index.css                               # Global CSS design tokens, HSL variables
│   │
│   ├── components/
│   │   ├── calculator/
│   │   │   └── CalculationTraceModal.tsx       # Deterministic math proof modal
│   │   ├── charts/
│   │   │   ├── MarksDistributionChart.tsx      # Recharts C1–C9 marks bar chart
│   │   │   └── ReadinessRing.tsx               # Circular SVG readiness gauge
│   │   ├── connect/                            # AccreditIQ Connect Collaboration Suite
│   │   │   ├── AckTrackerModal.tsx             # Broadcast read & acknowledgement tracker
│   │   │   ├── ActionItemsReviewModal.tsx      # Formal action item review dialog
│   │   │   ├── AnnouncementComposerModal.tsx   # Leadership announcement broadcast composer
│   │   │   ├── CallBar.tsx                     # Active call floating persistent bar
│   │   │   ├── CallRoomModal.tsx               # LiveKit audio/video conferencing modal
│   │   │   ├── ConnectCompactPanel.tsx         # Compact sidebar connect widget
│   │   │   ├── ConnectDock.tsx                 # Floating dock launcher for chat
│   │   │   ├── ConnectSettingsModal.tsx        # User notification & sound preferences
│   │   │   ├── ConversationList.tsx            # Left-rail conversation & channel selector
│   │   │   ├── ConversationView.tsx            # Main real-time chat & message stream
│   │   │   ├── GovernanceModal.tsx             # Data retention & legal hold controls
│   │   │   ├── IncomingCallBanner.tsx          # Real-time incoming call alert banner
│   │   │   ├── MessageComposer.tsx             # Rich text, attachment & card composer
│   │   │   ├── PollCardView.tsx                # Interactive real-time polling widget
│   │   │   ├── QuickSwitcher.tsx               # Cmd+K / Ctrl+K quick channel switcher
│   │   │   ├── RequestCardView.tsx             # Structured request & evidence card
│   │   │   └── ThreadDrawer.tsx                # Side-panel message thread viewer
│   │   ├── dashboard/
│   │   │   ├── ActivityFeed.tsx                # Immutable audit log
│   │   │   ├── AIInsightsPanel.tsx             # Contextual AI recommendations
│   │   │   ├── AuditSimulator.tsx              # NBA audit simulation & grading
│   │   │   ├── ClaimVerificationModal.tsx      # NLI claim entailment modal
│   │   │   ├── COPOMapping.tsx                 # CO-PO articulation studio
│   │   │   ├── CriteriaGrid.tsx                # C1–C9 cluster grid
│   │   │   ├── CriterionCard.tsx               # Individual criterion KPI card
│   │   │   ├── DeadlineBanner.tsx              # Countdown banner to SAR deadline
│   │   │   ├── EventsPanel.tsx                 # Event Evidence Gate EVD-07 tracker
│   │   │   ├── EvidenceHealthBar.tsx           # Uploaded vs missing health bar
│   │   │   ├── EvidencePanel.tsx               # Document vault uploader & list
│   │   │   ├── ExamBloomAuditor.tsx            # Bloom Taxonomy question paper auditor
│   │   │   ├── ExportPanel.tsx                 # Report export triggers
│   │   │   ├── GapsPanel.tsx                   # Compliance gaps tracker
│   │   │   ├── QuickActionsBar.tsx             # Header quick action triggers
│   │   │   ├── RiskHeatmap.tsx                 # Risk distribution categorizer
│   │   │   ├── SubmissionReadinessChecklist.tsx# Pre-submission compliance checks
│   │   │   └── TasksPanel.tsx                  # Task queue & delegation
│   │   ├── exec/                               # Executive Leadership Suite (Director/Principal)
│   │   │   ├── ActivityHeatmapCalendar.tsx     # GitHub-style activity density calendar
│   │   │   ├── ApprovalPipelineWidget.tsx      # 5-tier approval pipeline tracker
│   │   │   ├── AuditReadinessChips.tsx         # Fast readiness status indicator chips
│   │   │   ├── CalculationDrawer.tsx           # Side-drawer calculation inspector
│   │   │   ├── CommunicationHealthWidget.tsx   # Connect message velocity & overdue cards
│   │   │   ├── DailyPulseCard.tsx              # Leadership daily summary metric
│   │   │   ├── DepartmentFactSheet.tsx         # Quick department statistics modal
│   │   │   ├── DirectorPortfolioHeatmap.tsx    # Multi-college comparative readiness matrix
│   │   │   ├── EvidenceHealthWidget.tsx        # Departmental evidence verification status
│   │   │   ├── ExecHeader.tsx                  # Executive header with scope & date picker
│   │   │   ├── ExecutiveBriefingModal.tsx      # One-click AI briefing for board meetings
│   │   │   ├── ExplainMetricModal.tsx          # Contextual metric explainer
│   │   │   ├── FacultyWorkTable.tsx            # Faculty task and criterion assignments
│   │   │   ├── KnowledgeHubModal.tsx           # Compliance reference documentation hub
│   │   │   ├── KpiStrip.tsx                    # Executive KPI strip (Readiness, At-Risk, SFR)
│   │   │   ├── MarksAtRiskWaterfall.tsx        # Potential mark loss waterfall chart
│   │   │   ├── MarksBulletChart.tsx            # Target vs Actual bullet graph
│   │   │   ├── Next30DaysTimeline.tsx          # Key audit milestone timeline
│   │   │   ├── OutcomesSnapshot.tsx            # CO/PO attainment snapshot
│   │   │   ├── ProgressVsPlan.tsx              # Planned vs actual progress chart
│   │   │   ├── ReadinessHero.tsx               # Main executive readiness ring & projection
│   │   │   ├── RiskHeatmapMatrix.tsx           # Criteria vs Department risk matrix
│   │   │   ├── SmartInsightsPanel.tsx          # AI executive recommendations
│   │   │   ├── WhatChangedWidget.tsx           # Hash-chained 24h change feed
│   │   │   └── WorkloadBalance.tsx             # Faculty workload distribution gauge
│   │   ├── layout/
│   │   │   ├── AIChatBot.tsx                   # Floating multimodal voice & text assistant
│   │   │   ├── DashboardShell.tsx              # Global application layout shell
│   │   │   ├── Sidebar.tsx                     # Navigational sidebar
│   │   │   └── TopBar.tsx                      # Top bar with profile and tenant selector
│   │   └── ui/
│   │       ├── AIQueryBox.tsx                  # Inline prompt query input
│   │       ├── Icon.tsx                        # SVG icon library
│   │       ├── KPITile.tsx                     # Metric card
│   │       ├── PageTransition.tsx              # View transition wrapper
│   │       ├── RoleGate.tsx                    # Role-based visibility gate
│   │       └── StatusBadge.tsx                 # Status indicator badge
│   │
│   ├── config/
│   │   └── api.ts                              # API_BASE URL configuration (:3001 fallback)
│   ├── data/
│   │   ├── criteriaData.ts                     # Criteria definitions and checklists
│   │   ├── mockData.ts                         # Development fallback data
│   │   └── sarCriteriaData.ts                  # Official NBA tables & column headers
│   ├── hooks/
│   │   ├── useAIQuery.ts                       # AI prompt hook
│   │   └── useDashboardData.ts                 # React Query data fetching hooks
│   ├── pages/
│   │   ├── AdminPage.tsx                       # User provisioning & admin console
│   │   ├── CriterionWorkspace.tsx              # Sub-criterion editor & evidence linker
│   │   ├── DashboardPage.tsx                   # Unified accreditation dashboard
│   │   ├── DocumentSearchPage.tsx              # Cross-document search engine
│   │   ├── ExecDashboardPage.tsx               # Executive multi-institution dashboard
│   │   ├── FacultyDashboardPage.tsx            # Individual faculty workstation
│   │   ├── FirstLoginPasswordChangePage.tsx    # Forced password reset page
│   │   ├── LandingPage.css                     # Landing page styles & 3D tilt
│   │   ├── LandingPage.tsx                     # 3D interactive landing page
│   │   ├── LoginPage.css                       # Lamp lighting & shadow animations
│   │   ├── LoginPage.tsx                       # Interactive lamp authentication
│   │   ├── MessagesPage.tsx                    # Full-page Connect messaging workstation
│   │   ├── MfaChallengePage.tsx                # TOTP MFA verification challenge
│   │   ├── PartAPage.tsx                       # Part A Institutional Information
│   │   ├── PartDPage.tsx                       # Part D Declarations & Signatures
│   │   ├── ReportsPage.tsx                     # SAR reports preview & export
│   │   ├── SARGeneratorPage.tsx                # AI SAR narrative generator & scorer
│   │   ├── SARProgressPage.tsx                 # High-level marks summary
│   │   ├── ScopeSelectionPage.tsx              # Multi-institution scope selector
│   │   └── SettingsPage.tsx                    # Institutional settings & cycles
│   ├── store/
│   │   ├── authSlice.ts                        # Authentication & identity state
│   │   ├── connectSlice.ts                     # Real-time messaging & call state
│   │   ├── index.ts                            # Redux store configuration
│   │   ├── notificationsSlice.ts               # Toast notifications
│   │   └── uiSlice.ts                          # UI navigation and panel state
│   └── types/
│       └── index.ts                            # Master TypeScript domain interfaces
│
└── server/                                     # Express.js Backend API
    ├── package.json                            # Backend dependencies & test scripts
    ├── src/
    │   ├── index.js                            # Express & WebSocket server bootstrap
    │   ├── calculators/
    │   │   ├── nbaCalculators.js               # 11 deterministic NBA math engines
    │   │   └── nbaCalculators.test.js          # Unit tests for calculators
    │   ├── db/
    │   │   ├── migrateDomains.js               # 5-domain Neon database migration runner
    │   │   ├── pool.js                         # 5-domain connection pool manager
    │   │   ├── schema.sql                      # Reference schema
    │   │   ├── seedAcademic.js                 # Academic courses & CO-PO seed data
    │   │   ├── seedDomains.js                  # Initial institutional roles seed data
    │   │   └── migrations/                     # Incremental production migrations
    │   │       ├── 001_persona_core_rls.js     # User identity, RLS & audit schemas
    │   │       ├── 002_exec_dashboards_schema.js # Executive snapshots & org nodes
    │   │       └── 003_connect_schema.js       # Real-time Connect communication tables
    │   ├── middleware/
    │   │   └── authContext.js                  # Ed25519 JWT verification & scope resolver
    │   ├── packs/
    │   │   └── nba_gapc_v4_tier2_ug.json       # Official GAPC V4.0 criteria pack
    │   ├── realtime/
    │   │   └── wsServer.js                     # WebSocket server (/ws/connect)
    │   ├── routes/
    │   │   ├── academic.js                     # Courses, CO-PO, Bloom's audit routes
    │   │   ├── adminUsers.js                   # Administrative user management routes
    │   │   ├── ai.js                           # AI chat, file upload, CO-PO map routes
    │   │   ├── approvals.js                    # 5-tier institutional approval routes
    │   │   ├── auth.js                         # Login, MFA, refresh, password reset routes
    │   │   ├── calculator.js                   # 11 mathematical calculator routes
    │   │   ├── claims.js                       # NLI claim verification routes
    │   │   ├── connect.js                      # AccreditIQ Connect REST endpoints
    │   │   ├── dashboard.js                    # Dashboard summary, gaps, tasks routes
    │   │   ├── events.js                       # Event Evidence Gate EVD-07 routes
    │   │   ├── exec.js                         # Executive dashboard & portfolio routes
    │   │   ├── org.js                          # Org tree, colleges, departments routes
    │   │   ├── pdf.js                          # Headless Chromium PDF export route
    │   │   ├── simulation.js                   # Audit simulator & grading routes
    │   │   └── vault.js                        # Document vault & hybrid search routes
    │   ├── services/
    │   │   ├── aiGateway.js                    # 6-pool AI Gateway with key failover
    │   │   ├── authCrypto.js                   # Ed25519 JWT, PBKDF2 & AES-256 envelope crypto
    │   │   ├── capabilities.js                 # Role-based capability resolution
    │   │   ├── changeEventService.js           # Audit change feed & delta capture
    │   │   ├── connectChannels.js              # Default channel provisioning
    │   │   ├── connectPermissions.js           # Real-time communication permission matrix
    │   │   ├── connectRetention.js             # Data retention & legal hold service
    │   │   ├── dashboardService.js             # Dashboard metric aggregator
    │   │   ├── execService.js                  # Executive portfolio & readiness aggregator
    │   │   ├── ingestService.js                # Document text chunking & vector ingestion
    │   │   ├── pushService.js                  # Web Push notification dispatcher
    │   │   ├── snapshotService.js              # Daily readiness snapshot & caching
    │   │   └── storageService.js               # S3 & Backblaze B2 object storage service
    │   └── templates/
    │       └── sar-report.hbs                  # Handlebars official SAR PDF template
    └── uploads/                                # Temporary local upload directory
```

---

*Documentation compiled for the AccreditIQ platform. Calibrated for the National Board of Accreditation (NBA) GAPC V4.0 framework. This document represents the complete, exhaustive technical specification of every feature, component, algorithm, file, configuration, and data structure across the entire codebase.*
