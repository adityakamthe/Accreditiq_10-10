# ACCREDITIQ — AI-Powered NBA Accreditation Intelligence Platform
## Master Technical Specification & Project Knowledge Base
**Framework:** National Board of Accreditation (NBA) GAPC V4.0 (Graduate Attributes & Professional Competencies) · Tier-II Undergraduate Engineering Programs  
**Benchmark Program:** Bachelor of Engineering (B.E. Electrical Engineering & Electronics and Telecommunication Engineering — E&TC)  
**Partner Institution:** TSSM's Bhivarabai Sawant College of Engineering and Research (BSCOER), Narhe, Pune (Affiliated to Savitribai Phule Pune University — SPPU, NAAC A+)  
**Version:** 2.0.0 Enterprise Master Edition (October 2026)  
**Total Accreditation Score:** 1,000 Marks  

---

## Table of Contents
1. [Executive Summary & Architectural Philosophy](#1-executive-summary--architectural-philosophy)
2. [Problem Statement & Higher Education Accreditation Landscape](#2-problem-statement--higher-education-accreditation-landscape)
3. [NBA Accreditation & GAPC V4.0 Framework (1,000 Marks)](#3-nba-accreditation--gapc-v40-framework-1000-marks)
4. [Exhaustive 1,000-Mark Criteria Breakdown (Part A, C1–C9, Part D)](#4-exhaustive-1000-mark-criteria-breakdown-part-a-c1c9-part-d)
5. [End-to-End Enterprise System Architecture](#5-end-to-end-enterprise-system-architecture)
6. [5-Domain Distributed Database Architecture (Neon Serverless PostgreSQL)](#6-5-domain-distributed-database-architecture-neon-serverless-postgresql)
7. [Cryptographic Security, Authentication & DPDP Act Compliance](#7-cryptographic-security-authentication--dpdp-act-compliance)
8. [Multi-Pool Enterprise AI Gateway (6 Key Pools & Task Routing)](#8-multi-pool-enterprise-ai-gateway-6-key-pools--task-routing)
9. [The 11 Deterministic NBA GAPC V4.0 Mathematical Calculators](#9-the-11-deterministic-nba-gapc-v40-mathematical-calculators)
10. [Calculation Trace Engine & Mathematical Transparency Modal](#10-calculation-trace-engine--mathematical-transparency-modal)
11. [Natural Language Inference (NLI) Claim Verification Engine](#11-natural-language-inference-nli-claim-verification-engine)
12. [Bloom's Taxonomy Cognitive Balance Exam Paper Auditor](#12-blooms-taxonomy-cognitive-balance-exam-paper-auditor)
13. [Event Evidence Gate EVD-07 (Pre-Audit Evidence Capture)](#13-event-evidence-gate-evd-07-pre-audit-evidence-capture)
14. [5-Tier Institutional Approval Workflow & State Machine](#14-5-tier-institutional-approval-workflow--state-machine)
15. [Visiting Committee Audit Simulator & Readiness Engine](#15-visiting-committee-audit-simulator--readiness-engine)
16. [Evidence Vault, Object Storage & Hybrid RRF Vector Search](#16-evidence-vault-object-storage--hybrid-rrf-vector-search)
17. [Automated CO-PO Mapping Studio & Attainment Engine](#17-automated-co-po-mapping-studio--attainment-engine)
18. [Voice Assistant & Multimodal Engine ("Hey AccreditIQ")](#18-voice-assistant--multimodal-engine-hey-accreditiq)
19. [Flagship SAR Report Generator & Puppeteer PDF Export](#19-flagship-sar-report-generator--puppeteer-pdf-export)
20. [Complete Feature Inventory & Frontend Modules](#20-complete-feature-inventory--frontend-modules)
21. [Exhaustive REST, SSE & Multipart API Specification](#21-exhaustive-rest-sse--multipart-api-specification)
22. [Frontend Architecture, Navigation Flow & State Management](#22-frontend-architecture-navigation-flow--state-management)
23. [Frontend Design System, Typography & Theming Tokens](#23-frontend-design-system-typography--theming-tokens)
24. [Complete TypeScript Type System Reference](#24-complete-typescript-type-system-reference)
25. [Public Assets, Demonstration Fixtures & Mock Datasets](#25-public-assets-demonstration-fixtures--mock-datasets)
26. [Installation, Environment Variables & Production Deployment](#26-installation-environment-variables--production-deployment)
27. [Complete Project Directory & File Tree Reference](#27-complete-project-directory--file-tree-reference)

---

## 1. Executive Summary & Architectural Philosophy

**AccreditIQ** is an enterprise-grade AI-native accreditation intelligence platform purpose-built for engineering colleges preparing for **National Board of Accreditation (NBA)** audits under the revised **GAPC V4.0 (January 2025/2026)** standard.

### 1.1 The Core Mission
> *"Transform NBA Self-Assessment Report (SAR) preparation from a 6-month manual ordeal into a streamlined 6-week automated workflow, eliminating evidence fragmentation, enforcing zero hallucination through deterministic mathematics and NLI claim verification, and empowering academic leaders with a 24/7 AI evaluator copilot."*

### 1.2 Core Architectural Principles
1. **"Math is Code, Language is Model"**:
   - Numerical scores (SFR, FQI, Cadre Ratio, API, Placement Index, CO-PO Attainment) are computed strictly by deterministic, unit-tested JavaScript algorithms. LLMs are never permitted to guess, extrapolate, or hallucinate mathematical scores.
2. **Zero-Hallucination Natural Language Inference (NLI)**:
   - Institutional claims inside SAR narratives are extracted and cross-checked against premise evidence documents stored in the object vault using Groq G3 high-speed NLI models (`ENTAILMENT`, `CONTRADICTION`, `NEUTRAL`).
3. **5-Domain Microservice Database Segregation**:
   - Rather than a monolithic database, the system partitions state across 5 specialized Neon serverless PostgreSQL instances: Core, Evidence, Academic, AI Runs, and Operations.
4. **Strict Evidence Gate Enforcement**:
   - Institutional events and criteria cannot be marked complete without cryptographically verifiable, multi-point physical proof attachments (Attendance sheets, Geotagged lab photos, Activity reports).
5. **Multi-Key AI Gateway with Automatic Provider Failover**:
   - Abstract task execution routes requests across 6 dedicated API key pools across Mistral AI and Groq Cloud, ensuring high uptime and zero user disruption during rate limits.
6. **DPDP Act (India 2023) Compliant Envelope Encryption**:
   - All student-identifiable examination marks and enrollment records are encrypted at rest using AES-256-GCM authenticated envelope encryption.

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

---

## 3. NBA Accreditation & GAPC V4.0 Framework (1,000 Marks)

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

## 4. Exhaustive 1,000-Mark Criteria Breakdown (Part A, C1–C9, Part D)

Every sub-criterion, mark distribution, required documentation, official table numbering, and evaluation formula is formally modeled in AccreditIQ:

### PART A: Institutional Information (Prerequisites)
- **A1. Institutional Information**: Name, address, year of establishment (2010), AICTE approval letters, affiliating university (Savitribai Phule Pune University — SPPU).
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

## 5. End-to-End Enterprise System Architecture

AccreditIQ uses a modern, cloud-native, multi-tier decoupled architecture designed for high throughput, sub-second query latency, and zero data leakage:

```
┌─────────────────────────────────────────────────────────────────────────────────┐
│                        FRONTEND CLIENT TIER (React 18)                          │
│   Vite · TypeScript · Vanilla CSS Tokens · Redux Toolkit · React Query · Vapi   │
└────────────────────────────────────────┬────────────────────────────────────────┘
                                         │ HTTPS / REST / SSE / WebRTC
                                         ▼
┌─────────────────────────────────────────────────────────────────────────────────┐
│                       EXPRESS.JS ENTERPRISE API GATEWAY                         │
│   Ed25519 Auth · AES-256-GCM Envelope Crypto · Puppeteer PDF · Multer · B2      │
├────────────────────┬───────────────────┬───────────────────┬────────────────────┤
│ 11 NBA Calculators │ NLI Claim Verifier│ Exam Bloom Auditor│ EVD-07 EvidenceGate│
└─────────┬──────────┴─────────┬─────────┴─────────┬─────────┴──────────┬─────────┘
          │                    │                   │                    │
          ▼                    ▼                   ▼                    ▼
┌──────────────────┐ ┌───────────────────┐ ┌───────────────────┐ ┌───────────────────┐
│ MULTI-POOL AI    │ │ 5 NEON POSTGRES   │ │ BACKBLAZE B2      │ │ VAPI AUDIO WEBRTC │
│ GATEWAY (6 POOLS)│ │ MICRO-DATABASES   │ │ OBJECT VAULT      │ │ VOICE ASSISTANT   │
│ Mistral M1, M2,M3│ │ aiq_core, evidence│ │ Encrypted PDFs,   │ │ Real-time spoken  │
│ Groq G1, G2, G3  │ │ academic, ai, ops │ │ SHA-256 Hashes    │ │ peer audit defense│
└──────────────────┘ └───────────────────┘ └───────────────────┘ └───────────────────┘
```

---

## 6. 5-Domain Distributed Database Architecture (Neon Serverless PostgreSQL)

AccreditIQ abandons monolithic database coupling in favor of **5 segregated domain databases** hosted on Neon Serverless PostgreSQL (`server/src/db/migrateDomains.js`):

```
                   ┌──────────────────────────────────────────────┐
                   │        AccreditIQ DB Connection Pool         │
                   │           (server/src/db/pool.js)            │
                   └──────────────────────┬───────────────────────┘
          ┌─────────────────┬─────────────┼─────────────┬─────────────────┐
          ▼                 ▼             ▼             ▼                 ▼
   ┌─────────────┐   ┌─────────────┐┌───────────┐ ┌───────────┐    ┌─────────────┐
   │  aiq_core   │   │aiq_evidence ││aiq_acad   │ │  aiq_ai   │    │   aiq_ops   │
   │Tenants,Users│   │Vault, Hashes││Courses,   │ │Trust Runs,│    │Outbox Relay,│
   │SAR Cycles,  │   │pgvector     ││CO-PO, DAB,│ │NLI Claims,│    │Immutable    │
   │Approvals    │   │tsvector     ││AES PII    │ │Prompts    │    │Hash Chain   │
   └─────────────┘   └─────────────┘└───────────┘ └───────────┘    └─────────────┘
```

### 6.1 Database 1: `aiq_core` (Tenancy, Access, Approvals & Tasks)
- **`tenants`**: Multi-institution tenancy (`id`, `name`, `code`, `established_year`).
- **`departments`**: Academic units (`id`, `tenant_id`, `name`, `code: EE / ENTC`).
- **`users`**: Administrative and faculty records (`id`, `name`, `email`, `role`, `is_active`).
- **`criteria`**: Master definitions of C1 through C9 with max marks and clusters.
- **`sar_cycles`**: Institutional accreditation cycles (`academic_year`, `status`, `submission_deadline`).
- **`criterion_responses`**: Official criteria responses, text, word counts, scored marks, and completion percentages.
- **`sar_approvals`**: 5-Tier approval ledger (`tier`, `approver_user_id`, `action: APPROVED / RETURNED`, `comments`).
- **`tasks`**: Action item queue (`criterion_id`, `assigned_to`, `due_date`, `priority`, `status`).

### 6.2 Database 2: `aiq_evidence` (Vault Files, pgvector & Proofs)
- **`evidence_files`**: Uploaded institutional proof metadata (`b2_file_id`, `file_name`, `mime_type`, `size_bytes`, `sha256_hash`, `storage_url`).
- **`evidence_links`**: Multi-point criterion mapping (`criterion_id`, `subcriterion_code`, `page_number`, `region_anchor`, `verification_status`).
- **`knowledge_chunks`**: RAG vector retrieval store (`embedding vector(1024)`, `tsv_content tsvector GENERATED ALWAYS AS (to_tsvector('english', content)) STORED`). GIN indexed for hybrid keyword search.
- **`department_events`**: Pre-audit event tracker (`department_code`, `title`, `event_type`, `start_date`, `end_date`, `venue`, `coordinator_name`, `status`).
- **`event_proofs`**: Mandatory proof attachments (`event_id`, `proof_type: ATTENDANCE / GEOTAG_PHOTO / REPORT`, `storage_url`, `sha256_hash`, `verified`).

### 6.3 Database 3: `aiq_academic` (Curriculum, CO-PO Matrices & Encrypted Assessments)
- **`programs`**: Degree programs (`tenant_id`, `department_id`, `name`, `code`).
- **`courses`**: Individual course offerings (`code`, `title`, `semester`, `academic_year`, `syllabus_pdf_url`).
- **`course_outcomes`**: Measurable CO statements (`co_number`, `statement`, `bloom_level`).
- **`articulation_matrix`**: Mapping matrix with justifications and DAB locks (`co_id`, `target_code: PO1–PO12/PSO`, `mapping_level: 0–3`, `justification`, `is_locked`).
- **`student_assessments`**: Student examination records (`encrypted_student_pii`, `exam_type`, `score`, `max_score`, `attainment_percentage`).

### 6.4 Database 4: `aiq_ai` (Audit Trail, NLI Claim Verifications & Prompt Registry)
- **`ai_runs`**: Trust record ledger recording every AI invocation (`ai_run_id`, `task`, `provider`, `pool`, `model`, `latency_ms`, `prompt_tokens`, `completion_tokens`, `total_tokens`).
- **`claim_verifications`**: NLI claim entailment evaluations (`claim_text`, `evidence_file_id`, `verdict: ENTAILMENT / CONTRADICTION / NEUTRAL`, `confidence`).
- **`prompt_versions`**: Versioned system prompt registry (`task`, `version`, `system_prompt`, `is_active`).

### 6.5 Database 5: `aiq_ops` (Outbox Relay, Cryptographic Audit Chain & Rate Limits)
- **`outbox`**: Transactional outbox table implementing reliable event sourcing (`aggregate_type`, `event_type`, `payload`, `status: PENDING / PROCESSING / COMPLETED / FAILED`).
- **`activity_log`**: SHA-256 hash-chained immutable audit log (`sequence_num`, `prev_hash`, `curr_hash`, `actor_id`, `action`, `entity`, `payload`).
- **`rate_limits`**: High-speed token bucket rate limiting (`tokens_remaining`, `last_refill`).

---

## 7. Cryptographic Security, Authentication & DPDP Act Compliance

AccreditIQ implements a zero-external-dependency cryptographic layer built using native Node.js `crypto` (`server/src/services/authCrypto.js`):

### 7.1 Asymmetric Ed25519 JWT Authentication
- **Access Tokens**: 15-minute access JWTs signed using Ed25519 asymmetric Edwards-curve digital signatures (`alg: 'EdDSA'`). Eliminates shared symmetric secret vulnerabilities.
- **Refresh Tokens**: Rotating 7-day HMAC-SHA256 tokens transmitted in HTTP-only, secure, `SameSite=Lax` cookies with random 16-byte nonce generation.

### 7.2 AES-256-GCM Envelope Encryption for Student PII (DPDP Act 2023)
To comply with India's **Digital Personal Data Protection (DPDP) Act 2023**, student identifying data (Roll numbers, Student Names, Raw CIE Marks) is encrypted before database insertion:
- Cipher: `aes-256-gcm`
- Initialization Vector: Random 96-bit (12-byte) IV per record
- Format: `iv_hex : auth_tag_hex : ciphertext_hex`
- Authentication Tag verification prevents ciphertext tampering.

### 7.3 PBKDF2 Password Hashing
- Algorithm: PBKDF2 with SHA-512
- Iterations: 100,000 rounds
- Salt: 16-byte cryptographically secure random salt
- Timing-safe equality checks (`crypto.timingSafeEqual`) prevent timing attack side-channels.

---

## 8. Multi-Pool Enterprise AI Gateway (6 Key Pools & Task Routing)

The platform isolates all external LLM communications through an intelligent gateway (`server/src/services/aiGateway.js`):

```
                                  ┌──────────────────────────────┐
                                  │      AI Gateway Router       │
                                  │(server/src/services/aiGateway)│
                                  └──────────────┬───────────────┘
                    ┌────────────────────────────┴───────────────────────────┐
                    ▼                                                        ▼
         ┌─────────────────────┐                                  ┌─────────────────────┐
         │ Mistral Key Pools   │                                  │   Groq Key Pools    │
         ├─────────────────────┤                                  ├─────────────────────┤
         │ Pool M1: Bulk Ingest│                                  │ Pool G1: Whisper &  │
         │   & Embeddings      │                                  │   Voice STT/Chat    │
         │ Pool M2: Grounded   │                                  │ Pool G2: Executive  │
         │   SAR Generation    │                                  │   Assistant         │
         │ Pool M3: Interactive│                                  │ Pool G3: High-Speed │
         │   & Reserve Chat    │                                  │   NLI & Bloom Audit │
         └─────────────────────┘                                  └─────────────────────┘
```

### 8.1 Key Pools & Model Allocations
| Provider | Pool | Primary Model | Dedicated Task Responsibility | Fallback |
| :--- | :---: | :--- | :--- | :--- |
| **Mistral** | **M1** | `mistral-embed` | Vector embedding generation (1024-dim) | — |
| **Mistral** | **M1** | `mistral-ocr-latest` | PDF document optical character recognition | — |
| **Mistral** | **M2** | `ministral-8b-latest` | Grounded SAR narrative generation & CO-PO justifications | Groq Pool G3 |
| **Mistral** | **M3** | `ministral-8b-latest` | Evaluation harness & reserve interactive chat | Groq Pool G3 |
| **Groq** | **G1** | `whisper-large-v3-turbo` | Real-time voice speech-to-text transcription | — |
| **Groq** | **G1** | `qwen/qwen3.8-27b` | Low-latency voice conversational responses | — |
| **Groq** | **G2** | `openai/gpt-oss-120b` | Executive institutional accreditation synthesis | — |
| **Groq** | **G3** | `openai/gpt-oss-20b` | NLI claim verification & Bloom's taxonomy classifier | — |

### 8.2 Invariants & Failover Mechanics
1. Features request an abstract task identifier (`sar_draft`, `nli_claim_verify`, `bloom_classify`, `copo_justify`). They never request models or keys directly.
2. If primary Mistral calls encounter rate limits or timeouts, the gateway automatically falls over to Groq (`qwen/qwen3.8-27b`).
3. Every execution writes an immutable telemetry record into `aiq_ai.ai_runs` tracking latency, token usage, and prompt hashes.

---

## 9. The 11 Deterministic NBA GAPC V4.0 Mathematical Calculators

Located in [`server/src/calculators/nbaCalculators.js`](file:///c:/Users/Aditya/OneDrive/Documents/NBA_FINAL/ACreditIQ-main-main/server/src/calculators/nbaCalculators.js):

### 9.1 Calculator 1: Direct CO Attainment
- **Formula**:
  $$\text{CO Direct} = (\text{Internal Score} \times W_{\text{internal}}) + (\text{External Score} \times W_{\text{external}})$$
  Standard NBA Tier-II Weights: $W_{\text{internal}} = 0.80$, $W_{\text{external}} = 0.20$.
- **Warning Threshold**: Emits warning if $\text{CO Direct} < 1.8 / 3.0$.

### 9.2 Calculator 2: Direct PO Attainment from Articulation Matrix
- **Formula**:
  $$\text{PO}_j = \frac{\sum_{i=1}^n (\text{CO}_i \times \text{Mapping Level}_{ij})}{\sum_{i=1}^n \text{Mapping Level}_{ij}}$$
- **Handling**: Emits warning if $\sum \text{Mapping Level}_{ij} = 0$.

### 9.3 Calculator 3: Overall PO Attainment
- **Formula**:
  $$\text{Overall PO} = (0.80 \times \text{Direct PO}) + (0.20 \times \text{Indirect PO Exit Survey})$$
- **Warning Threshold**: Emits warning if $\text{Overall PO} < 2.0 / 3.0$ (Action Taken Report mandatory).

### 9.4 Calculator 4: Enrolment Ratio (Criterion 4.1)
- **Formula**:
  $$\text{ER} = \left(\frac{\text{Admitted Students}}{\text{Sanctioned Intake}}\right) \times 100$$
- **Scoring**: $\ge 90\% \rightarrow 20\text{m}; \ge 80\% \rightarrow 18\text{m}; \ge 70\% \rightarrow 16\text{m}; \ge 60\% \rightarrow 14\text{m}; < 60\% \rightarrow 0\text{m}$.

### 9.5 Calculator 5: Success Rate Without Backlog (Criterion 4.2.1)
- **Formula**:
  $$\text{Success Rate} = \left(\frac{\text{Graduates without backlogs in 4 years}}{\text{Total admitted in cohort}}\right) \times 100$$
- **Marks**: $\min\left(25, \frac{\text{Success Rate}}{100} \times 25\right)$.

### 9.6 Calculator 6: Success Rate With Backlog (Criterion 4.2.2)
- **Formula**:
  $$\text{Success Rate With Backlog} = \left(\frac{\text{Graduates with backlogs in 4 years}}{\text{Total admitted in cohort}}\right) \times 100$$
- **Marks**: $\min\left(15, \frac{\text{Success Rate With Backlog}}{100} \times 15\right)$.

### 9.7 Calculator 7: Academic Performance Index (API) (Criterion 4.3)
- **Formula**:
  $$\text{API} = \frac{\sum \text{CGPA of graduating students}}{N}$$
- **Marks**: $\min\left(15, \frac{\text{API}}{10.0} \times 15\right)$.

### 9.8 Calculator 8: Placement & Higher Studies Index (Criterion 4.4)
- **Formula**:
  $$\text{Index} = \left(\frac{\text{Placed} + \text{Higher Studies} + \text{Entrepreneurs}}{\text{Total Graduates}}\right) \times 100$$
- **Marks**: $\min\left(30, \frac{\text{Index}}{100} \times 30\right)$.

### 9.9 Calculator 9: Student-Faculty Ratio (SFR) (Criterion 5.1)
- **Formula**:
  $$\text{SFR} = \frac{S_1 + S_2 + S_3}{F_1 + F_2 + F_3}$$
- **Scoring**:
  - $\text{SFR} \le 15.0 \rightarrow 20\text{ Marks}$
  - $15.0 < \text{SFR} \le 20.0 \rightarrow 20 - (\text{SFR} - 15) \times 2\text{ Marks}$
  - $\text{SFR} > 20.0 \rightarrow 0\text{ Marks}$ (Critical program deficiency)

### 9.10 Calculator 10: Faculty Qualification Index (FQI) (Criterion 5.2)
- **Formula**:
  $$\text{FQI} = 2.5 \times \frac{(10X + 6Y + 4Z)}{F} \quad [\text{Max 20 Marks}]$$
  $X = \text{Ph.D. holders}$, $Y = \text{Postgraduates (M.Tech/M.E.)}$, $Z = \text{B.Tech/B.E.}$, $F = \text{Required Faculty Count}$.
- **Warning**: Flags if $X = 0$ (zero Ph.D. faculty).

### 9.11 Calculator 11: Faculty Cadre Ratio (Criterion 5.3)
- **Formula**: Standard AICTE/NBA ratio $1 \text{ Professor} : 2 \text{ Associate} : 6 \text{ Assistant}$.
- **Target Distribution**: $\text{Prof} = \frac{1}{9} F$, $\text{Associate} = \frac{2}{9} F$, $\text{Assistant} = \frac{6}{9} F$.
- **Scoring Breakdown**:
  $$\text{Prof Score} = \min\left(8, \frac{\text{Actual Prof}}{\text{Required Prof}} \times 8\right)$$
  $$\text{Assoc Score} = \min\left(6, \frac{\text{Actual Assoc}}{\text{Required Assoc}} \times 6\right)$$
  $$\text{Asst Score} = \min\left(6, \frac{\text{Actual Asst}}{\text{Required Asst}} \times 6\right)$$
  $$\text{Total Cadre Score} = \min(20, \text{Prof Score} + \text{Assoc Score} + \text{Asst Score})$$

---

## 10. Calculation Trace Engine & Mathematical Transparency Modal

Component: [`src/components/calculator/CalculationTraceModal.tsx`](file:///c:/Users/Aditya/OneDrive/Documents/NBA_FINAL/ACreditIQ-main-main/src/components/calculator/CalculationTraceModal.tsx)

### 10.1 UI Capabilities
- Embedded into sub-criterion cards displaying a formula banner with a dedicated **"🔢 Show Calculation Trace"** button.
- Slide-over glassmorphic modal with:
  1. Live input parameter controls (e.g., student counts, faculty cadre numbers, admitted cohorts).
  2. One-click re-calculation triggering `/api/calculator/:type`.
  3. Formatted step-by-step mathematical trace listing every intermediate multiplication, division, and weighted sum.
  4. Prominent warning banners identifying accreditation risks (e.g., cadre skew, low graduation rates, SFR $> 15:1$).

---

## 11. Natural Language Inference (NLI) Claim Verification Engine

Component: [`src/components/dashboard/ClaimVerificationModal.tsx`](file:///c:/Users/Aditya/OneDrive/Documents/NBA_FINAL/ACreditIQ-main-main/src/components/dashboard/ClaimVerificationModal.tsx)  
Backend Routes: [`server/src/routes/claims.js`](file:///c:/Users/Aditya/OneDrive/Documents/NBA_FINAL/ACreditIQ-main-main/server/src/routes/claims.js)

### 11.1 Problem Solved
LLMs drafting accreditation narratives frequently invent statistics (e.g., claiming 95% placement or 10 Ph.D. faculty when records indicate fewer). AccreditIQ eliminates this with automated NLI entailment testing.

### 11.2 Verification Pipeline
1. **Premise**: Official institutional evidence text retrieved from Backblaze B2 vault files.
2. **Hypothesis**: Specific factual claim from the SAR narrative (e.g., *"The student faculty ratio is 15:1"*).
3. **Model**: Groq Cloud Pool G3 (`openai/gpt-oss-20b`) at `temperature: 0.0`.
4. **Verdicts**:
   - `ENTAILMENT`: Directly backed by premise text.
   - `CONTRADICTION`: Directly conflicts with premise numbers.
   - `NEUTRAL`: Unsupported assertion (not mentioned in premise).
5. **Full Narrative Verification (`/api/claims/verify-narrative`)**: Extracts 3–5 key numerical claims from an entire drafted section, verifies each against indexed evidence chunks, and returns a verified claim percentage score.

---

## 12. Bloom's Taxonomy Cognitive Balance Exam Paper Auditor

Component: [`src/components/dashboard/ExamBloomAuditor.tsx`](file:///c:/Users/Aditya/OneDrive/Documents/NBA_FINAL/ACreditIQ-main-main/src/components/dashboard/ExamBloomAuditor.tsx)  
Backend Route: `POST /api/academic/audit-exam` ([`server/src/routes/academic.js`](file:///c:/Users/Aditya/OneDrive/Documents/NBA_FINAL/ACreditIQ-main-main/server/src/routes/academic.js))

### 12.1 Regulatory Mandate
Under NBA GAPC V4.0 (Criterion 2 & 3), Tier-II programs must audit Continuous Internal Evaluation (CIE) question papers to guarantee that at least **60% of marks** test Higher Order Thinking Skills (HOTS).

### 12.2 Classification Engine
- Questions are categorized into Bloom's Revised Taxonomy levels:
  - **LOTS (Lower Order Thinking Skills)**:
    - `L1`: Remembering (State, Define, Recall)
    - `L2`: Understanding (Explain, Describe, Illustrate)
  - **HOTS (Higher Order Thinking Skills)**:
    - `L3`: Applying (Calculate, Solve, Implement)
    - `L4`: Analyzing (Differentiate, Compare, Deconstruct)
    - `L5`: Evaluating (Assess, Validate, Justify)
    - `L6`: Creating (Design, Formulate, Synthesize)
- Returns: Total marks, LOTS vs HOTS percentages, compliance verdict (`COMPLIANT` if $\text{HOTS} \ge 60\%$), question-by-question justifications, and actionable recommendations to elevate questions to higher cognitive levels.

---

## 13. Event Evidence Gate EVD-07 (Pre-Audit Evidence Capture)

Component: [`src/components/dashboard/EventsPanel.tsx`](file:///c:/Users/Aditya/OneDrive/Documents/NBA_FINAL/ACreditIQ-main-main/src/components/dashboard/EventsPanel.tsx)  
Backend Route: [`server/src/routes/events.js`](file:///c:/Users/Aditya/OneDrive/Documents/NBA_FINAL/ACreditIQ-main-main/server/src/routes/events.js)

### 13.1 Strict Verification State Machine
Engineering departments conduct hundreds of guest lectures, workshops, industrial visits, and FDPs. If proof is not collected at event conclusion, it is permanently lost.
- Event Statuses: `SCHEDULED` $\rightarrow$ `IN_PROGRESS` $\rightarrow$ `COMPLETED` (or `CANCELLED`).
- **Evidence Gate EVD-07 Rule**:
  > Transition to `COMPLETED` is strictly prohibited by server-side database validation unless the event has all 3 verified proof records attached:
  1. `ATTENDANCE`: Student & faculty attendance sheets with signatures.
  2. `GEOTAG_PHOTO`: High-resolution photograph with embedded GPS coordinates and date-time watermark.
  3. `REPORT`: Comprehensive activity report signed by the event coordinator and HOD.
- Attempting to complete an event without these attachments triggers an **HTTP 422 Unprocessable Entity** response listing the exact missing proofs.

---

## 14. 5-Tier Institutional Approval Workflow & State Machine

Component: `ApprovalChainBar` ([`src/pages/CriterionWorkspace.tsx`](file:///c:/Users/Aditya/OneDrive/Documents/NBA_FINAL/ACreditIQ-main-main/src/pages/CriterionWorkspace.tsx))  
Backend Route: [`server/src/routes/approvals.js`](file:///c:/Users/Aditya/OneDrive/Documents/NBA_FINAL/ACreditIQ-main-main/server/src/routes/approvals.js)

### 14.1 Approval Stepper Hierarchy
Criterion responses progress through a 5-tier institutional chain:
```
[1. Faculty Lead] ──► [2. Module Coordinator] ──► [3. HOD Review] ──► [4. NBA Coordinator] ──► [5. Principal Sign-off]
```

### 14.2 Operational States
- `not_started`: No narrative or evidence entered.
- `in_progress`: Drafting by assigned faculty lead.
- `ready_for_review`: Submitted for module coordinator review.
- `in_review`: Under active departmental review.
- `approved`: Sign-off approved at all 5 tiers.
- `returned`: Rejected with mandatory feedback comment; reverts to faculty lead for revisions.

---

## 15. Visiting Committee Audit Simulator & Readiness Engine

Component: [`src/components/dashboard/AuditSimulator.tsx`](file:///c:/Users/Aditya/OneDrive/Documents/NBA_FINAL/ACreditIQ-main-main/src/components/dashboard/AuditSimulator.tsx)  
Backend Route: [`server/src/routes/simulation.js`](file:///c:/Users/Aditya/OneDrive/Documents/NBA_FINAL/ACreditIQ-main-main/server/src/routes/simulation.js)

### 15.1 Official NBA Grading Calibration
Every criterion is scored and classified according to official NBA Peer Review rules:
- **`Y` (Compliant / Yes)**: $\ge 75\%$ marks awarded.
- **`C` (Concern)**: $60\% - 74\%$ marks awarded.
- **`W` (Weakness)**: $40\% - 59\%$ marks awarded.
- **`D` (Deficiency)**: $< 40\%$ marks awarded.

### 15.2 Accreditation Term Prediction Rules
| Term Prediction | Mathematical Condition |
| :--- | :--- |
| **Accredited for 6 Years (Exemplary)** | Total $\ge 750\text{ Marks}$, $0\text{ Deficiencies (D)}$, and $\le 1\text{ Weakness (W)}$ |
| **Accredited for 3 Years (Provisional)** | Total $\ge 600\text{ Marks}$ and $0\text{ Deficiencies (D)}$ |
| **Conditional 3 Years (Subject to Compliance)** | Total $\ge 600\text{ Marks}$ but with $> 0\text{ Deficiencies (D)}$ |
| **Not Accredited** | Total $< 600\text{ Marks}$ or Critical Program Deficiencies (SFR $> 20:1$, zero Ph.D.) |

### 15.3 Mock Peer Visiting Team Assignment
The simulator assigns criteria to specific visiting committee members:
1. **Visiting Team Chairperson** (Prof. Dr. S. K. Bhattacharya, Former Director, NIT): Assigns C1 (Governance), C8 (Continuous Improvement), C9 (Student Support).
2. **Program Evaluator 1** (Prof. Dr. Ramesh Chandra, Senior Professor, IIT Roorkee): Assigns C2 (Teaching-Learning), C3 (Assessments), C4 (Student Success).
3. **Program Evaluator 2** (Prof. Dr. Vandana Sharma, Professor & Head, COEP): Assigns C5 (Faculty), C6 (Research), C7 (Facilities).
- Features **Pre-Visit Auditor Defense Questions**, vulnerability detection, and strategic recommendations for all 9 criteria.

---

## 16. Evidence Vault, Object Storage & Hybrid RRF Vector Search

Component: [`src/components/dashboard/EvidencePanel.tsx`](file:///c:/Users/Aditya/OneDrive/Documents/NBA_FINAL/ACreditIQ-main-main/src/components/dashboard/EvidencePanel.tsx)  
Backend Services: [`storageService.js`](file:///c:/Users/Aditya/OneDrive/Documents/NBA_FINAL/ACreditIQ-main-main/server/src/services/storageService.js), [`ingestService.js`](file:///c:/Users/Aditya/OneDrive/Documents/NBA_FINAL/ACreditIQ-main-main/server/src/services/ingestService.js)  
Backend Routes: [`server/src/routes/vault.js`](file:///c:/Users/Aditya/OneDrive/Documents/NBA_FINAL/ACreditIQ-main-main/server/src/routes/vault.js)

### 16.1 Storage Providers & SHA-256 Integrity
- Supports Backblaze B2 and AWS S3 object storage with fallback to local disk uploads.
- Generates a **SHA-256 cryptographic digest** of every file buffer during upload. Hashes are recorded in `aiq_evidence.evidence_files` to detect accidental file overwrites or unauthorized file tampering.

### 16.2 Hybrid Reciprocal Rank Fusion (RRF) Search
The vault search engine combines two complementary retrieval algorithms:
1. **Semantic Dense Vector Search**: `pgvector` cosine similarity ($1 - \text{cosine\_distance}$) over 1024-dimensional Mistral embeddings.
2. **Keyword Sparse Search**: PostgreSQL `tsvector` with BM25-like ranking via `ts_rank_cd(tsv_content, plainto_tsquery('english', query))`.
- **RRF Score Combination**:
  $$\text{RRF Score} = \frac{1}{60 + \text{Rank}_{\text{dense}}} + \frac{1}{60 + \text{Rank}_{\text{sparse}}}$$
- Provides accurate retrieval for exact course codes (`EE301`, `ENTC402`) and conceptual queries (*"remedial classes for slow learners"*).

---

## 17. Automated CO-PO Mapping Studio & Attainment Engine

Component: [`src/components/dashboard/COPOMapping.tsx`](file:///c:/Users/Aditya/OneDrive/Documents/NBA_FINAL/ACreditIQ-main-main/src/components/dashboard/COPOMapping.tsx)  
Backend Routes: [`server/src/routes/academic.js`](file:///c:/Users/Aditya/OneDrive/Documents/NBA_FINAL/ACreditIQ-main-main/server/src/routes/academic.js)

### 17.1 Articulation Matrix Studio
- Full interactive $6 \times 12$ matrix mapping CO1–CO6 to PO1–PO12 and PSOs.
- Correlation Levels:
  - Level 3 (High): Green (`#DCFCE7`, `#15803D`)
  - Level 2 (Medium): Amber (`#FEF3C7`, `#B45309`)
  - Level 1 (Low): Blue (`#DBEAFE`, `#1D4ED8`)
  - Level 0 (None): Neutral (`—`)
- **Department Advisory Board (DAB) Lock**: HOD and NBA Coordinator can lock articulation matrices (`is_locked = true`), preventing accidental edits before submission.
- **AI Justification Generator (`/api/academic/courses/:id/generate-ai`)**: Generates correlation levels with Bloom's Taxonomy justifications for all 12 Program Outcomes.

---

## 18. Voice Assistant & Multimodal Engine ("Hey AccreditIQ")

Component: [`src/components/layout/AIChatBot.tsx`](file:///c:/Users/Aditya/OneDrive/Documents/NBA_FINAL/ACreditIQ-main-main/src/components/layout/AIChatBot.tsx)

### 18.1 Hands-Free Voice Activation
- Continuous background wake-word recognition via Web Speech API (`"Hey AccreditIQ"`, `"Hey Accredit"`).
- Two-tone Web Audio API frequency sweep chime (587.33 Hz $\rightarrow$ 880.00 Hz).
- Floating Gemini-style ambient wake card with animated SVG audio waveform visualizer.

### 18.2 Real-Time Spoken Audit Defense via Vapi SDK
- Integrated `@vapi-ai/web` real-time WebRTC audio gateway.
- Public Key: `7e47046c-0277-493e-bdb2-246f9203fbbf`, Assistant ID: `92afbe2a-2a68-4540-902a-47955e298229`.
- Simulates an on-site peer committee oral interview. Faculty can practice defending Course Outcomes, placement trends, and budget allocations in natural spoken conversation.

---

## 19. Flagship SAR Report Generator & Puppeteer PDF Export

Component: [`src/pages/SARGeneratorPage.tsx`](file:///c:/Users/Aditya/OneDrive/Documents/NBA_FINAL/ACreditIQ-main-main/src/pages/SARGeneratorPage.tsx)  
Backend Routes: [`server/src/routes/pdf.js`](file:///c:/Users/Aditya/OneDrive/Documents/NBA_FINAL/ACreditIQ-main-main/server/src/routes/pdf.js)  
Handlebars Template: [`server/src/templates/sar-report.hbs`](file:///c:/Users/Aditya/OneDrive/Documents/NBA_FINAL/ACreditIQ-main-main/server/src/templates/sar-report.hbs)

### 19.1 Official NBA Document Compilation
- Aggregates narrative sections, official markdown tables, and institutional metadata into Handlebars templates.
- Renders via headless Chromium (Puppeteer) with exact NBA typography:
  - NBA Dark Blue (`#2E5090`) headers and primary table banners.
  - Gold Accent (`#F5C542`) sub-headings.
  - Times New Roman body text at 11pt, 1.5 line height.
  - A4 margins: `20mm 18mm 25mm 18mm`.
  - Dynamic page numbering footer (`Page X of Y`).
- Automatically formats missing institutional records with high-visibility warning badges (`[__INSERT DATA__]`).

---

## 20. Complete Feature Inventory & Frontend Modules

AccreditIQ features 22 comprehensive user interfaces accessible via the application shell:

1. **Landing Page (`LandingPage.tsx`)**: 3D perspective scroll tilt, live metric counters, problem validation, feature grid, infinite marquee.
2. **Interactive Lamp Authentication (`LoginPage.tsx`)**: Gamified 0–10 luminosity slider, pre-configured institutional role selector, microphone permission prompt.
3. **Overview Dashboard (`DashboardPage.tsx`)**: Circular Readiness Ring gauge, 6 KPI metric tiles, Evidence Health Bar, Marks Distribution bar chart, Risk Heatmap, Criteria Grid, Gaps & Tasks split panels, AI Insights & Activity Feeds.
4. **Faculty Workstation (`FacultyDashboardPage.tsx`)**: Personalized dashboard filtered to logged-in faculty assignments.
5. **Criteria Matrix (`CriteriaGrid.tsx`)**: Visual breakdown across Governance, Academic, and Resource clusters.
6. **Criterion Workspace (`CriterionWorkspace.tsx`)**: Sub-criterion checklist, narrative draft editor, contextual AI query box, 5-tier approval stepper, and Calculation Trace modal drawer.
7. **Document Vault (`EvidencePanel.tsx`)**: Drag-and-drop uploader (PDF, DOCX, XLSX, CSV, TXT up to 50MB), missing evidence tracker, AI compliance analyzer.
8. **Pre-Audit Events Gate (`EventsPanel.tsx`)**: Departmental event tracker enforcing Evidence Gate EVD-07 (Attendance, Geotag Photo, Report).
9. **CO-PO Mapping Studio (`COPOMapping.tsx`)**: $6 \times 12$ correlation matrix, AI justification engine, DAB lock.
10. **Bloom Taxonomy Exam Auditor (`ExamBloomAuditor.tsx`)**: Cognitive balance evaluation for internal test papers (LOTS vs HOTS $\ge 60\%$).
11. **Visiting Audit Simulator (`AuditSimulator.tsx`)**: Y/C/W/D criterion evaluations, term prediction (6y/3y/conditional), simulated committee defense questions.
12. **AI Assistant (`AIInsightsPanel.tsx`)**: Contextual readiness advice, risk warnings, action suggestions.
13. **Export Center (`ExportPanel.tsx`)**: Instant SAR export triggers and download options.
14. **Compliance Gaps Tracker (`GapsPanel.tsx`)**: Severity-filtered gap list with cumulative mark impact calculation and inline AI resolution advisory.
15. **Task Queue (`TasksPanel.tsx`)**: Task tracking with assignees, due dates, priority tags, and AI task prioritization.
16. **Audit Trail (`ActivityFeed.tsx`)**: Immutable timeline recording all system modifications.
17. **Part A Institutional Information (`PartAPage.tsx`)**: Administrative, program, and accreditation history forms.
18. **Part D Declaration (`PartDPage.tsx`)**: Statutory compliance declarations and administrative signatures.
19. **SAR Progress Summary (`SARProgressPage.tsx`)**: Achieved marks vs maximum marks matrix.
20. **Cross-Document Search (`DocumentSearchPage.tsx`)**: Keyword search with match counting and text highlighting across all indexed documents.
21. **Reports & Preview Center (`ReportsPage.tsx`)**: Customizable report builder and executive summary generator.
22. **SAR Report Generator (`SARGeneratorPage.tsx`)**: AI narrative builder, rubric scoring, and official PDF generation.
23. **System Settings (`SettingsPage.tsx`)**: Department setup, program setup, user roles, notification configurations.
24. **Administrative Console (`AdminPage.tsx`)**: Full tenant user management and permission administration.

---

## 21. Exhaustive REST, SSE & Multipart API Specification

Running on port `3001` (`server/src/index.js`):

### 21.1 Core & Health
- `GET /health`: Comprehensive system health report (Neon Core, Evidence, Academic, AI, Ops pools, AI Gateway pools, Object Vault).
- `GET /api/health`: AI health check endpoint.

### 21.2 Authentication (`/api/auth`)
- `POST /api/auth/login`: Authenticates credentials (PBKDF2/Argon2), issues 15-minute Ed25519 access JWT and 7-day HTTP-only refresh token.
- `GET /api/auth/me`: Verifies Ed25519 access token, returns user profile, role, department, and tenant.
- `POST /api/auth/refresh`: Renews access token using rotating HMAC refresh cookie.

### 21.3 Calculators (`/api/calculator`)
- `POST /api/calculator/co-attainment`: Direct CO attainment (80% internal / 20% external).
- `POST /api/calculator/po-attainment-direct`: Direct PO attainment from articulation matrix.
- `POST /api/calculator/po-attainment-overall`: Overall PO attainment (80% direct / 20% indirect).
- `POST /api/calculator/enrolment-ratio`: Enrolment ratio and awarded marks (out of 20).
- `POST /api/calculator/sfr`: Student-Faculty Ratio and marks (out of 20).
- `POST /api/calculator/fqi`: Faculty Qualification Index (out of 20).
- `POST /api/calculator/cadre`: Faculty Cadre Ratio (1:2:6 ratio, out of 20).

### 21.4 Evidence Vault (`/api/vault`)
- `POST /api/vault/upload`: Multipart upload to Backblaze B2, computes SHA-256 hash, creates metadata record, and triggers vector embedding ingestion.
- `GET /api/vault/files`: Retrieves indexed files filtered by criterion ID.
- `POST /api/vault/search`: Hybrid RRF search combining dense pgvector embeddings and sparse tsvector full-text search.

### 21.5 Academic & Curriculum (`/api/academic`)
- `GET /api/academic/programs`: Retrieves hierarchical program and course list.
- `GET /api/academic/courses/:courseId`: Returns course outcomes, articulation matrix entries, and DAB lock status.
- `POST /api/academic/courses/:courseId/matrix`: Updates articulation matrix entries and applies DAB lock.
- `POST /api/academic/courses/:courseId/generate-ai`: AI-driven CO-PO correlation with Bloom's Taxonomy justifications.
- `GET /api/academic/courses/:courseId/attainment`: Computes direct, indirect, and combined attainment.
- `POST /api/academic/audit-exam`: Audits examination question paper for Bloom's Taxonomy cognitive balance (LOTS vs HOTS $\ge 60\%$).

### 21.6 NLI Claim Verification (`/api/claims`)
- `POST /api/claims/verify`: Single-claim entailment verification against premise evidence (`ENTAILMENT`, `CONTRADICTION`, `NEUTRAL`).
- `POST /api/claims/verify-narrative`: Full narrative claim extraction and factual verification.

### 21.7 Event Evidence Gate EVD-07 (`/api/events`)
- `GET /api/events`: Lists departmental events and attached proofs.
- `POST /api/events/:id/proof`: Attaches evidence proof (`ATTENDANCE`, `GEOTAG_PHOTO`, `REPORT`).
- `POST /api/events/:id/status`: Transitions event status; strictly enforces Evidence Gate EVD-07 for `COMPLETED`.

### 21.8 Institutional Approvals (`/api/approvals`)
- `GET /api/approvals/status/:criterionId`: Fetches approval records and current pending tier.
- `POST /api/approvals/action`: Records approval or return action across the 5 tiers.

### 21.9 Audit Simulation (`/api/simulation`)
- `GET /api/simulation/run`: Computes official NBA grades (Y/C/W/D), term prediction (6y/3y/conditional), visiting committee assignments, defense questions, and vulnerabilities.

### 21.10 AI Streaming & Documents
- `POST /api/chat`: Server-Sent Events (SSE) AI streaming endpoint with RAG context and file attachments.
- `POST /api/upload`: Multer multipart handler parsing DOCX and PDF files.
- `POST /api/copo-map`: AI syllabus CO-PO correlation generator.
- `POST /api/export-pdf`: Puppeteer headless Chromium PDF compiler via Handlebars `sar-report.hbs`.

### 21.11 Dashboard Aggregates (`/api/dashboard`)
- `GET /api/dashboard/summary`: Aggregated scores, completion percentages, evidence counts.
- `GET /api/dashboard/gaps`: Active compliance gaps and marks impact.
- `GET /api/dashboard/tasks`: Filtered task list.
- `GET /api/dashboard/activity`: Recent activity entries.
- `GET /api/dashboard/readiness`: AI readiness index.

---

## 22. Frontend Architecture, Navigation Flow & State Management

### 22.1 Authentication & Routing Flow
```
App Entry
   │
   ▼
Has Passed Landing Page? ──(No)──► LandingPage.tsx
   │ (Yes)
   ▼
Is User Authenticated?  ──(No)──► LoginPage.tsx (Interactive Lamp + Pre-Login Audio)
   │ (Yes)
   ▼
DashboardShell.tsx (TopBar + DeadlineBanner + Sidebar + AIChatBot)
   │
   ▼
DashboardPage.tsx (Active Panel View Switcher via PageTransition)
```

### 22.2 Redux Toolkit Store (`src/store/index.ts`)
- **`uiSlice.ts`**:
  - `activePanel`: Active view identifier (`overview`, `fdash`, `criteria`, `evidence`, `events`, `co-po`, `bloom`, `audit`, `insights`, `export`, `gaps`, `tasks`, `activity`, `part-a`, `part-d`, `sar`, `docsearch`, `reports`, `settings`, `sar-generator`, `C1`–`C9`).
  - `sidebarCollapsed`: Sidebar visibility toggle.
  - `selectedDepartment`: Active department filter (`Electrical` vs `ENTC`).
  - `selectedCycleId`: Active SAR cycle identifier.
- **`authSlice.ts`**:
  - `currentUser`: Authenticated user entity.
  - `isAuthenticated`: Authentication state.
- **`notificationsSlice.ts`**:
  - Toast and system notification queue.

---

## 23. Frontend Design System, Typography & Theming Tokens

AccreditIQ uses **Vanilla CSS design tokens** for consistency, accessibility, and high performance (`src/index.css`):

### 23.1 CSS Custom Properties (Theme Tokens)
```css
:root {
  --font-sans: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  --font-mono: 'JetBrains Mono', 'Fira Code', monospace;
  
  /* Color Tokens */
  --bg-page: #0B1120;
  --bg-card: #111827;
  --bg-header: #0F172A;
  --bg-row-alt: #1E293B;
  --bg-input: #0F172A;
  
  --border: #1F2937;
  --border-dk: #374151;
  
  --text-primary: #F9FAFB;
  --text-secondary: #E5E7EB;
  --text-muted: #9CA3AF;
  
  --accent: #3B82F6;
  --accent-hover: #2563EB;
  --accent-lt: rgba(59, 130, 246, 0.12);
  
  --success: #10B981;
  --success-bg: rgba(16, 185, 129, 0.12);
  
  --warning: #F59E0B;
  --warning-bg: rgba(245, 158, 11, 0.12);
  
  --danger: #EF4444;
  --danger-bg: rgba(239, 68, 68, 0.12);
  
  --radius-sm: 4px;
  --radius-md: 6px;
  --radius-lg: 8px;
  --radius-xl: 12px;
}
```

### 23.2 Aesthetic Rules
- Zero hardcoded magic numbers; all spacing uses rem scales or token variables.
- GPU-accelerated micro-animations restricted to `transform` and `opacity` (60fps guaranteed).
- Glassmorphism overlays use `backdrop-filter: blur(8px)`.
- Respects `prefers-reduced-motion` media queries for accessibility.

---

## 24. Complete TypeScript Type System Reference

Defined in [`src/types/index.ts`](file:///c:/Users/Aditya/OneDrive/Documents/NBA_FINAL/ACreditIQ-main-main/src/types/index.ts):

```typescript
export type Role = 'Admin' | 'NBA_Coordinator' | 'HOD' | 'Faculty' | 'Viewer';
export type CriterionId = 'C1' | 'C2' | 'C3' | 'C4' | 'C5' | 'C6' | 'C7' | 'C8' | 'C9';
export type RiskLevel = 'Low' | 'Medium' | 'High' | 'Critical';
export type Priority = 'High' | 'Medium' | 'Low';
export type TaskStatus = 'Pending' | 'In Progress' | 'Complete' | 'Overdue';
export type GapSeverity = 'Critical' | 'Major' | 'Minor';
export type VerificationVerdict = 'ENTAILMENT' | 'CONTRADICTION' | 'NEUTRAL';

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  roleGroup?: 'Super Admin' | 'Faculty Member';
  departmentId?: string;
  department?: string;
  departmentCode?: string;
  institution?: string;
  assignedCriteria?: CriterionId[];
}

export interface Criterion {
  id: CriterionId;
  number: number;
  title: string;
  maxMarks: number;
  scoredMarks: number;
  completionPct: number;
  aiReadinessScore: number;
  evidenceCount: number;
  requiredEvidence: number;
  gapCount: number;
  riskLevel: RiskLevel;
  incharge?: string;
  cluster: string;
}

export interface ComplianceGap {
  id: string;
  criterionId: CriterionId;
  subCriterionId?: string;
  severity: GapSeverity;
  type: 'missing_document' | 'wrong_calculation' | 'weak_criterion' | 'incomplete_data';
  description: string;
  marksImpact: number;
  recommendedFix: string;
  daysOpen: number;
  assignedTo?: string;
}

export interface Task {
  id: string;
  criterionId: CriterionId;
  title: string;
  assignedTo: string;
  assignedToName: string;
  dueDate: string;
  priority: Priority;
  status: TaskStatus;
}
```

---

## 25. Public Assets, Demonstration Fixtures & Mock Datasets

### 25.1 Demonstration Users (`src/data/mockData.ts`)
| Email | Name | System Role | Department | Scope |
| :--- | :--- | :--- | :--- | :--- |
| `principal@tssm.edu.in` | Dr. G.A. Hinge | Principal / Admin | All Departments | Full Institutional Authority |
| `hasarmuni@tssm.edu.in` | Hasarmuni Sir | NBA Coordinator | All Departments | Accreditation Management |
| `kanade@tssm.edu.in` | Kanade Sir | HOD | Electrical Engineering | Electrical Scope (C1–C9) |
| `shinde@tssm.edu.in` | Shinde Sir | HOD | Electronics & Telecom (E&TC) | E&TC Scope (C1–C9) |
| `aarti@tssm.edu.in` | Aarti Mam | Faculty | Electrical Engineering | Assigned C1, C3–C9 |
| `rewa@tssm.edu.in` | Rewa Mam | Faculty | Electronics & Telecom (E&TC) | Assigned C2 |

### 25.2 Baseline Performance Metrics
- **Overall AI Readiness**: 60% (603 of 1,000 Marks).
- **Missing Evidence Documents**: 28 missing files across C5, C6, C9.
- **Active Compliance Gaps**: 10 identified gaps (-105 marks at stake).
- **Overdue Tasks**: 4 critical action items.
- **Indexed Evidence Vault Files**: 115 supporting documents.

---

## 26. Installation, Environment Variables & Production Deployment

### 26.1 Prerequisites
- Node.js $\ge 18.0.0$ (LTS recommended)
- PostgreSQL $\ge 14.0$ with `pgvector` extension enabled
- npm $\ge 9.0.0$

### 26.2 Installation Steps
```bash
# 1. Clone repository
git clone https://github.com/aditya/accreditiq.git
cd ACreditIQ-main-main

# 2. Install frontend dependencies
npm install

# 3. Install backend dependencies
cd server
npm install
cd ..

# 4. Configure environment files (.env)
cp server/.env.example server/.env
# Update environment variables with your Neon DB and AI keys

# 5. Run database migrations
node server/src/db/migrateDomains.js

# 6. Seed academic and domain data
node server/src/db/seedAcademic.js

# 7. Start development servers
# Terminal 1 (API Server):
cd server && npm run dev

# Terminal 2 (Vite Frontend):
npm run dev
```

### 26.3 Production Environment Variables (`server/.env`)
```env
PORT=3001
FRONTEND_URL=http://localhost:5173

# ── Neon 5-Domain Database Connection Strings ────────────────
DATABASE_URL_CORE=postgresql://user:pass@ep-core.neon.tech/aiq_core?sslmode=require
DATABASE_URL_EVIDENCE=postgresql://user:pass@ep-evidence.neon.tech/aiq_evidence?sslmode=require
DATABASE_URL_ACADEMIC=postgresql://user:pass@ep-academic.neon.tech/aiq_academic?sslmode=require
DATABASE_URL_AI=postgresql://user:pass@ep-ai.neon.tech/aiq_ai?sslmode=require
DATABASE_URL_OPS=postgresql://user:pass@ep-ops.neon.tech/aiq_ops?sslmode=require

# ── Cryptography & Security (Node.js native) ────────────────
JWT_PRIVATE_KEY=your_base64_encoded_ed25519_pkcs8_private_key
JWT_PUBLIC_KEY=your_base64_encoded_ed25519_spki_public_key
REFRESH_TOKEN_SECRET=your_32_byte_secure_hex_refresh_secret
DATA_ENCRYPTION_KEY=your_64_character_hex_aes_256_key_for_pii

# ── Multi-Pool AI Gateway API Keys ──────────────────────────
# Mistral AI Key Pools
MISTRAL_KEY_M1=your_mistral_key_m1_bulk_ingest_and_embed
MISTRAL_KEY_M2=your_mistral_key_m2_sar_and_copo
MISTRAL_KEY_M3=your_mistral_key_m3_eval_and_reserve

# Groq Cloud Key Pools
GROQ_KEY_G1=your_groq_key_g1_whisper_voice
GROQ_KEY_G2=your_groq_key_g2_executive_assistant
GROQ_KEY_G3=your_groq_key_g3_high_speed_nli_and_bloom

# ── Object Storage (Backblaze B2 / AWS S3) ───────────────────
OBJECT_STORE_PROVIDER=b2
B2_APPLICATION_KEY_ID=your_b2_key_id
B2_APPLICATION_KEY=your_b2_application_key
B2_BUCKET_ID=your_b2_bucket_id
B2_BUCKET_NAME=accreditiq-vault

# ── Vapi Voice Assistant ─────────────────────────────────────
VAPI_PUBLIC_KEY=7e47046c-0277-493e-bdb2-246f9203fbbf
VAPI_ASSISTANT_ID=92afbe2a-2a68-4540-902a-47955e298229
```

---

## 27. Complete Project Directory & File Tree Reference

```
ACreditIQ-main-main/
├── ACCREDITIQ_PROJECT_MASTER_DOCUMENTATION.md  # Master Technical Knowledge File
├── package.json                               # Frontend manifest (React 18, Vite, Tailwind, Redux)
├── tsconfig.json                              # TypeScript compiler configuration
├── vite.config.ts                             # Vite configuration with path aliases
├── index.html                                 # HTML5 entry template
├── public/                                    # Static assets, branding, and logos
│   ├── logo.jpeg                              # TSSM BSCOER college crest
│   ├── accreditiq-logo.png                    # AccreditIQ branding
│   ├── Dashboard.png                          # Dashboard preview screenshot
│   └── AUDIT.png                              # Audit simulator preview screenshot
│
├── src/                                       # Frontend source code
│   ├── App.tsx                                # Main application entry & landing page gate
│   ├── main.tsx                               # React DOM root render
│   ├── index.css                              # Design system tokens and global styling
│   │
│   ├── components/                            # Modular component library
│   │   ├── calculator/
│   │   │   └── CalculationTraceModal.tsx      # Deterministic mathematical trace modal
│   │   ├── charts/
│   │   │   ├── MarksDistributionChart.tsx     # Recharts C1–C9 marks bar chart
│   │   │   └── ReadinessRing.tsx              # SVG circular readiness gauge
│   │   ├── dashboard/
│   │   │   ├── ActivityFeed.tsx               # Immutable audit trail
│   │   │   ├── AIInsightsPanel.tsx            # Contextual AI recommendations
│   │   │   ├── AuditSimulator.tsx             # NBA audit simulator & grading
│   │   │   ├── ClaimVerificationModal.tsx     # NLI claim entailment modal
│   │   │   ├── COPOMapping.tsx                # CO-PO articulation studio
│   │   │   ├── CriteriaGrid.tsx               # C1–C9 cluster grid
│   │   │   ├── CriterionCard.tsx              # Individual criterion KPI card
│   │   │   ├── DeadlineBanner.tsx             # SAR submission countdown banner
│   │   │   ├── EventsPanel.tsx                # Event Evidence Gate EVD-07 tracker
│   │   │   ├── EvidenceHealthBar.tsx          # Uploaded vs missing health bar
│   │   │   ├── EvidencePanel.tsx              # Document vault uploader & list
│   │   │   ├── ExamBloomAuditor.tsx           # Bloom Taxonomy question paper auditor
│   │   │   ├── ExportPanel.tsx                # Report export triggers
│   │   │   ├── GapsPanel.tsx                  # Compliance gaps tracker
│   │   │   ├── QuickActionsBar.tsx            # Header quick action triggers
│   │   │   ├── RiskHeatmap.tsx                # Risk distribution categorizer
│   │   │   ├── SubmissionReadinessChecklist.tsx# Pre-submission compliance checks
│   │   │   └── TasksPanel.tsx                 # Task queue & delegation
│   │   ├── layout/
│   │   │   ├── AIChatBot.tsx                  # Multimodal voice & text chatbot
│   │   │   ├── DashboardShell.tsx             # Global application shell
│   │   │   ├── Sidebar.tsx                    # Multi-tier navigational sidebar
│   │   │   └── TopBar.tsx                     # Header with user profile & college logo
│   │   └── ui/
│   │       ├── AIQueryBox.tsx                 # Inline AI prompt input
│   │       ├── Icon.tsx                       # SVG icon component library
│   │       ├── KPITile.tsx                    # Reusable KPI metric card
│   │       ├── PageTransition.tsx             # Panel view transition animation
│   │       ├── RoleGate.tsx                   # Role-based component gate
│   │       └── StatusBadge.tsx                # Colored status badge
│   │
│   ├── data/                                  # Static datasets and fixtures
│   │   ├── criteriaData.ts                    # C1–C9 sub-criteria definitions & checklists
│   │   ├── mockData.ts                        # Pre-configured users, KPIs, gaps, tasks
│   │   └── sarCriteriaData.ts                 # Official NBA tables & column headers
│   │
│   ├── hooks/                                 # Custom React hooks
│   │   ├── useAIQuery.ts                      # AI prompt query state hook
│   │   └── useDashboardData.ts                # React Query hooks for dashboard data
│   │
│   ├── pages/                                 # Application view pages
│   │   ├── AdminPage.tsx                      # Administrative user & role management
│   │   ├── CriterionWorkspace.tsx             # Interactive sub-criterion workspace
│   │   ├── DashboardPage.tsx                  # Unified accreditation dashboard
│   │   ├── DocumentSearchPage.tsx             # Cross-document full-text search
│   │   ├── FacultyDashboardPage.tsx           # Personalized faculty workstation
│   │   ├── LandingPage.tsx                    # 3D perspective scroll landing page
│   │   ├── LandingPage.css                    # Landing page animations & styles
│   │   ├── LoginPage.tsx                      # Gamified interactive lamp login page
│   │   ├── LoginPage.css                      # Lamp lighting & shadow animations
│   │   ├── PartAPage.tsx                      # Part A Institutional Information form
│   │   ├── PartDPage.tsx                      # Part D Declaration & signatures
│   │   ├── ReportsPage.tsx                    # Accreditation reports & preview
│   │   ├── SARGeneratorPage.tsx               # AI SAR narrative builder & scorer
│   │   ├── SARProgressPage.tsx                # Criteria marks summary page
│   │   └── SettingsPage.tsx                   # Institutional settings & departments
│   │
│   ├── store/                                 # Redux Toolkit store
│   │   ├── authSlice.ts                       # Authentication & user state
│   │   ├── index.ts                           # Store configuration
│   │   ├── notificationsSlice.ts              # System notification state
│   │   └── uiSlice.ts                         # Active panel, department, cycle state
│   │
│   └── types/                                 # TypeScript type definitions
│       └── index.ts                           # Domain models, roles, criteria, tasks
│
└── server/                                    # Express.js backend API
    ├── package.json                           # Backend dependencies
    ├── src/
    │   ├── index.js                           # Express entry point & route registration
    │   ├── calculators/
    │   │   ├── nbaCalculators.js              # 11 deterministic NBA math engines
    │   │   └── nbaCalculators.test.js         # Jest unit tests for calculators
    │   ├── db/
    │   │   ├── migrateDomains.js              # 5-domain Neon database schema migration
    │   │   ├── pool.js                        # Multi-database connection pool configuration
    │   │   ├── schema.sql                     # Legacy single database schema
    │   │   ├── seedAcademic.js                # Curriculum, COs, articulation seed data
    │   │   └── seedDomains.js                 # Initial domain data seed script
    │   ├── packs/
    │   │   └── nba_gapc_v4_tier2_ug.json      # Official GAPC V4.0 criteria pack
    │   ├── routes/
    │   │   ├── academic.js                    # Curriculum, CO-PO, Bloom's audit routes
    │   │   ├── ai.js                          # AI chat, file upload, CO-PO map handlers
    │   │   ├── approvals.js                   # 5-tier institutional approval routes
    │   │   ├── auth.js                        # Authentication, login, me, refresh routes
    │   │   ├── calculator.js                  # 11 NBA mathematical calculator routes
    │   │   ├── claims.js                      # NLI claim entailment verification routes
    │   │   ├── dashboard.js                   # Summary, gaps, tasks, activity routes
    │   │   ├── events.js                      # Department events & Evidence Gate EVD-07
    │   │   ├── pdf.js                         # Headless Chromium PDF compiler route
    │   │   ├── simulation.js                  # Audit simulator & visiting team routes
    │   │   └── vault.js                       # Evidence vault & hybrid search routes
    │   ├── services/
    │   │   ├── aiGateway.js                   # 6-pool AI Gateway & automatic failover
    │   │   ├── aiGateway.test.js              # AI gateway unit tests
    │   │   ├── authCrypto.js                  # Ed25519 JWT & AES-256-GCM envelope crypto
    │   │   ├── authCrypto.test.js             # Crypto engine unit tests
    │   │   ├── dashboardService.js            # Summary aggregator with mock fallback
    │   │   ├── ingestService.js               # Document text chunking & vector ingestion
    │   │   ├── ingestService.test.js          # Ingestion unit tests
    │   │   ├── storageService.js              # Backblaze B2 & S3 object storage service
    │   │   └── storageService.test.js         # Storage unit tests
    │   └── templates/
    │       └── sar-report.hbs                 # Official Handlebars PDF print template
    └── uploads/                               # Temporary storage directory for uploads
```

---

*Documentation compiled for the AccreditIQ platform. Designed and calibrated for the National Board of Accreditation (NBA) GAPC V4.0 framework. This document represents the complete, exhaustive technical specification of every feature, component, algorithm, file, configuration, and data structure in the codebase.*
