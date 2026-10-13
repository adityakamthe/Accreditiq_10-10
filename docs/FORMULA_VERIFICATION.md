# AccreditIQ — Formula, Criteria & Constant Verification Baseline (WP-0)

**Date of Audit:** October 13, 2026  
**Auditor:** Antigravity Pair Programming Engine  
**Status Rule:** Every formula, constant, mark distribution, and table number is tagged `"verified": false` until formally cross-checked against the official NBA GAPC V4.0 Tier-II specification.

---

## 1. Architectural Decision: Working Default Criteria Structure

Across the repository, **three conflicting criteria structures** exist:

1. **Structure A: Official NBA GAPC V4.0 (Tier-II UG Engineering - January 2025/2026)**
   - **Source:** [`2-SAR-UG-EG-T2-6-2-2026_Format_20260206142244 - Copy.md`](file:///c:/Users/Aditya/OneDrive/Documents/NBA_FINAL/ACreditIQ-main-main/2-SAR-UG-EG-T2-6-2-2026_Format_20260206142244%20-%20Copy.md#L508-L528), mirrored in [`sarCriteriaData.ts`](file:///c:/Users/Aditya/OneDrive/Documents/NBA_FINAL/ACreditIQ-main-main/src/data/sarCriteriaData.ts) and [`ACCREDITIQ_PROJECT_MASTER_DOCUMENTATION.md`](file:///c:/Users/Aditya/OneDrive/Documents/NBA_FINAL/ACreditIQ-main-main/ACCREDITIQ_PROJECT_MASTER_DOCUMENTATION.md#L90-L105).
   - **Criteria Count:** 9 Criteria (C1 through C8 Program-Level: 880 Marks; C9 Institution-Level: 120 Marks).
   - **Total Marks:** **1,000 Marks** (120 + 120 + 120 + 120 + 100 + 120 + 100 + 80 + 120 = 1,000).

2. **Structure B: Repository JSON Pack (`server/src/packs/nba_gapc_v4_tier2_ug.json`)**
   - **Source:** [`nba_gapc_v4_tier2_ug.json`](file:///c:/Users/Aditya/OneDrive/Documents/NBA_FINAL/ACreditIQ-main-main/server/src/packs/nba_gapc_v4_tier2_ug.json).
   - **Criteria Count:** 9 Criteria (C1:60, C2:120, C3:120, C4:150, C5:200, C6:80, C7:50, C8:50, C9:50).
   - **Total Marks:** Claims 1000 in metadata, but sums to **880 Marks**!
   - **Defect Analysis:** This JSON file reflects the legacy pre-GAPC V4.0 10-criterion format where C1–C9 totaled 880 marks and Criterion 10 ("Governance, Institutional Support & Financial Resources") had 120 marks (880 + 120 = 1,000). Omitting Criterion 10 leaves an 880-mark pack, violating the 1,000-mark requirement.

3. **Structure C: Frontend Mock Definition (`src/data/criteriaData.ts`)**
   - **Source:** [`criteriaData.ts`](file:///c:/Users/Aditya/OneDrive/Documents/NBA_FINAL/ACreditIQ-main-main/src/data/criteriaData.ts).
   - **Criteria Count:** 9 Criteria (C1:75, C2:125, C3:175, C4:100, C5:100, C6:75, C7:75, C8:75, C9:100).
   - **Total Marks:** Sums to **900 Marks**!

### Official Decision Recorded:
- **Decision:** We designate **Structure A (Official NBA GAPC V4.0 January 2025 Tier-II UG standard: 9 Criteria, 1,000 Marks)** as the **working default and single source of truth**.
- **Rationale:** `server/src/packs/nba_gapc_v4_tier2_ug.json` is provably erroneous (sums to only 880 marks). The official document `2-SAR-UG-EG-T2-6-2-2026_Format_20260206142244 - Copy.md` present in this repository contains the authentic January 2025 NBA GAPC V4.0 format. In WP-3, `nba_gapc_v4_tier2_ug.json` will be updated to align exactly with this 1,000-mark schema.

---

## 2. In-Depth Contradiction Analysis

### Contradiction 1: Total Mark Allocation Across Criteria
| Criterion | Official GAPC V4.0 (`2-SAR...md` & `sarCriteriaData.ts`) | Legacy Pack JSON (`nba_gapc_v4_tier2_ug.json`) | Frontend Mock (`criteriaData.ts`) | Working Default Decision |
| :--- | :---: | :---: | :---: | :---: |
| **C1: Curriculum / Vision & PEOs** | **120** | 60 | 75 | **120** |
| **C2: Teaching-Learning Processes**| **120** | 120 | 125 | **120** |
| **C3: Assessment / Outcomes** | **120** | 120 | 175 | **120** |
| **C4: Students' Performance** | **120** | 150 | 100 | **120** |
| **C5: Faculty Information** | **100** | 200 | 100 | **100** |
| **C6: Faculty Contributions / Facilities** | **120** | 80 | 75 | **120** |
| **C7: Facilities / Continuous Improvement** | **100** | 50 | 75 | **100** |
| **C8: Continuous Improvement / First Year**| **80** | 50 | 75 | **80** |
| **C9: Student Support & Governance** | **120** | 50 | 100 | **120** |
| **Total Marks** | **1,000** | **880 (Defective)** | **900 (Defective)** | **1,000** |

---

### Contradiction 2: Student-Faculty Ratio (SFR - Criterion 5.1)
- **Official GAPC V4.0 (`2-SAR...md`)**:
  - Max Marks: **30 Marks**
  - Formula: $\text{SFR} = S / \text{TF}$, where $S = \text{Total students (UG + PG)}$ and $\text{TF} = \text{Total regular + eligible contractual faculty}$.
  - Target benchmark: $\le 20:1$.
- **Coded in `nbaCalculators.js`**:
  - Max Marks: **20 Marks**
  - Formula: $\text{SFR} = (S_1 + S_2 + S_3) / (F_1 + F_2 + F_3)$.
  - Scoring: $\le 15:1 \rightarrow 20\text{m}$, $15 < \text{SFR} \le 20 \rightarrow 20 - (\text{SFR}-15)\times 2$, $>20 \rightarrow 0\text{m}$.
- **Resolution**:
  - In GAPC V4.0 Tier-II, Criterion 5.1 is allocated **30 marks** (not 20).
  - In WP-4, calculator parameters must be extracted into Framework Pack config (`maxMarks: 30`, `benchmark: 20`).

---

### Contradiction 3: Faculty Qualification Index (FQI - Criterion 5.2)
- **Official GAPC V4.0 (`2-SAR...md`)**:
  - Max Marks: **25 Marks**
  - Official Formula:
    $$\text{FQI} = 2.5 \times \frac{10X + 4Y}{\text{RF}}$$
    Where $X = \text{Faculty with Ph.D.}$, $Y = \text{Faculty with PG (M.Tech/M.E.)}$, $\text{RF} = \text{Required Faculty}$. (No $Z$ term for UG).
- **Coded in `nbaCalculators.js`**:
  - Max Marks: **20 Marks**
  - Formula in code:
    $$\text{FQI} = 2.5 \times \frac{10X + 6Y + 4Z}{F}$$
    Where $X = \text{Ph.D.}$, $Y = \text{PG}$, $Z = \text{UG}$, $F = \text{Required Faculty}$.
- **Coded in `criteriaData.ts`**:
  - Formula: $\text{FQI} = (3X + 2Y + 1Z) / \text{Total Faculty}$.
- **Resolution**:
  - The official formula is $2.5 \times (10X + 4Y)/\text{RF}$ with max marks 25.
  - The $6Y + 4Z$ constants in `nbaCalculators.js` belong to an older NBA Tier-I / pre-V4.0 format. Must be made pack-configurable in WP-4.

---

### Contradiction 4: Enrolment Ratio (Criterion 4.1)
- **Official GAPC V4.0 (`2-SAR...md` Table 4.1.1)**:
  - Max Marks: **20 Marks**
  - Official Formula:
    $$\text{ER} = \frac{N_1 + N_4}{N}$$
    Where $N_1 = \text{Students admitted in 1st year through centralized admission}$, $N_4 = \text{Lateral/supernumerary entry}$, $N = \text{Sanctioned intake}$.
    Average $\text{ER} = (\text{ER}_1 + \text{ER}_2 + \text{ER}_3) / 3$.
- **Coded in `nbaCalculators.js`**:
  - Formula: $\text{ER} = (\text{Admitted Students} / \text{Sanctioned Intake}) \times 100$.
- **Resolution**:
  - Coded calculation is a simplified proxy. Must support both simple $(A/S)\times 100$ and breakdown $(N_1+N_4)/N$ driven by the Framework Pack.

---

### Contradiction 5: Success Rate (Criterion 4.2)
- **Official GAPC V4.0 (`2-SAR...md` Table 4.2.1)**:
  - Max Marks: **15 Marks**
  - Official Formula: $\text{SR} = (B / A) \times 100$, where $A = \text{Students admitted in cohort}$, $B = \text{Students graduated in stipulated period}$.
- **Coded in `nbaCalculators.js` & `nba_gapc_v4_tier2_ug.json`**:
  - Total Marks: **40 Marks** split into:
    - 4.2.1: Success Rate Without Backlog (25 Marks)
    - 4.2.2: Success Rate With Backlog (15 Marks)
- **Resolution**:
  - In GAPC V4.0 Tier-II, Criterion 4.2 has **15 marks** total for Success Rate. The 25m + 15m split is the legacy Tier-II pre-GAPC V4.0 scheme.

---

### Contradiction 6: Academic Performance Index (API - Criterion 4.3)
- **Official GAPC V4.0 (`2-SAR...md`)**:
  - **4.3**: Academic Performance 1st Year = **10 Marks** ($\text{API} = \text{Mean CGPA}$)
  - **4.4**: Academic Performance 2nd Year = **10 Marks**
  - **4.5**: Academic Performance 3rd Year = **10 Marks**
  - Total for Academic Performance across years = **30 Marks**.
  - **4.6**: Placement, Higher Studies & Entrepreneurship = **30 Marks**.
  - **4.7**: Professional Activities = **25 Marks**.
- **Coded in `nbaCalculators.js`**:
  - Single API calculator for graduating students with 15 Marks max.
- **Resolution**:
  - GAPC V4.0 explicitly evaluates 1st, 2nd, and 3rd year academic performance separately (10m each).

---

### Contradiction 7: CO Attainment Calculation (Calculator 1)
- **Code Bug in `nbaCalculators.js`**:
  - Function `calculateCOAttainmentDirect(internalScore, externalScore, weightInternal = 0.8, weightExternal = 0.2)`
  - Confuses internal (CIE) vs external (SEE) evaluation weights with Direct vs Indirect attainment!
- **Official NBA Attainment Standard**:
  - Step 1: Direct CO Attainment from CIE and SEE:
    $$\text{Direct CO} = (W_{\text{CIE}} \times \text{CIE Score}) + (W_{\text{SEE}} \times \text{SEE Score})$$
    (Commonly $0.30/0.70$, $0.20/0.80$, or $0.40/0.60$ depending on university affiliate rules).
  - Step 2: Overall CO Attainment:
    $$\text{Overall CO} = (W_{\text{direct}} \times \text{Direct CO}) + (W_{\text{indirect}} \times \text{Indirect CO (Course Exit Surveys)})$$
    (NBA Tier-II default: $0.80 \times \text{Direct} + 0.20 \times \text{Indirect}$).
- **Resolution**: Must be separated into two pure, pack-configurable functions in WP-4.

---

### Contradiction 8: Program Outcomes (PO) Count (11 vs 12)
- **`nba_gapc_v4_tier2_ug.json`**: Defines **12 POs** (PO1 through PO12).
- **`sarCriteriaData.ts` (C1.3.1)**: References *"List of all 11 POs as per NBA Annexure II"*.
- **Official GAPC V4.0 (`2-SAR...md` Annexure II)**:
  - Defines Graduate Attributes / POs: In Washington Accord GAPC V4.0 (revised), there are 11 Core Graduate Attributes (GAs) aligned with UNESCO/IEA/WFEO 2021 standards, while historical NBA SARs used 12 POs.
- **Resolution**:
  - PO count and PSO definitions **must be 100% Pack-driven**. The application must never hardcode a $6 \times 12$ matrix; it must render dynamic columns based on `pack.program_outcomes.length`.

---

## 3. Exhaustive Criteria, Sub-Criteria, Marks & Formulas Register

Every item below is marked `"verified": false` pending final cross-validation with official worked examples.

```json
[
  {
    "criterion_id": "C1",
    "title": "Outcome-Based Curriculum",
    "max_marks": 120,
    "verified": false,
    "verifyNote": "Official GAPC V4.0 allocates 120m; pack JSON previously had 60m.",
    "subcriteria": [
      {
        "id": "C1.1",
        "title": "Vision, Mission and Program Educational Objectives (PEOs)",
        "marks": 40,
        "tables": ["Table 1.1.5.1"],
        "formula": null,
        "verified": false,
        "verifyNote": "5 sub-items: 1.1.1 (5m), 1.1.2 (5m), 1.1.3 (15m), 1.1.4 (5m), 1.1.5 (10m)."
      },
      {
        "id": "C1.2",
        "title": "Curriculum Structure and Features",
        "marks": 30,
        "tables": ["Table 1.2.1.1", "Table 1.2.2.1", "Table 1.2.4.1"],
        "formula": null,
        "verified": false,
        "verifyNote": "4 sub-items: 1.2.1 (5m), 1.2.2 (5m), 1.2.3 (10m), 1.2.4 (10m)."
      },
      {
        "id": "C1.3",
        "title": "PO, PSO and their Mapping with Courses",
        "marks": 15,
        "tables": ["Table 1.3.2"],
        "formula": null,
        "verified": false,
        "verifyNote": "1.3.1 (5m) PO/PSO definitions, 1.3.2 (10m) Course mapping."
      },
      {
        "id": "C1.4",
        "title": "Course Outcomes and Course Articulation Matrix",
        "marks": 25,
        "tables": ["Table 1.4.1.1", "Table 1.4.2.1"],
        "formula": null,
        "verified": false,
        "verifyNote": "1.4.1 (15m) Semester-wise COs, 1.4.2 (10m) Articulation matrix."
      },
      {
        "id": "C1.5",
        "title": "Program Articulation Matrix (PAM)",
        "marks": 10,
        "tables": ["Table 1.5.1"],
        "formula": "PAM_PO_j = Average across all core courses of Course_PO_j",
        "verified": false,
        "verifyNote": "Consolidated PAM matrix across 4-year curriculum."
      }
    ]
  },
  {
    "criterion_id": "C2",
    "title": "Outcome-Based Teaching Learning",
    "max_marks": 120,
    "verified": false,
    "verifyNote": "8 sub-criteria totaling 120m in official GAPC V4.0.",
    "subcriteria": [
      { "id": "C2.1", "title": "Processes to Ensure Quality of Teaching & Learning", "marks": 20, "verified": false, "tables": [], "formula": null },
      { "id": "C2.2", "title": "Quality of Student Capstone Project", "marks": 25, "verified": false, "tables": [], "formula": null },
      { "id": "C2.3", "title": "Internship/Industrial Training", "marks": 10, "verified": false, "tables": [], "formula": null },
      { "id": "C2.4", "title": "Seminar and Mini/Micro Projects", "marks": 10, "verified": false, "tables": [], "formula": null },
      { "id": "C2.5", "title": "Case Studies and Real-Life Examples", "marks": 10, "verified": false, "tables": [], "formula": null },
      { "id": "C2.6", "title": "SWAYAM/NPTEL/MOOC/Self Learning", "marks": 10, "verified": false, "tables": [], "formula": null },
      { "id": "C2.7", "title": "Solving Complex Engineering Problems (SDGs)", "marks": 20, "verified": false, "tables": [], "formula": null },
      { "id": "C2.8", "title": "Industry-Institute Partnerships (MoUs)", "marks": 15, "verified": false, "tables": [], "formula": null }
    ]
  },
  {
    "criterion_id": "C3",
    "title": "Outcome-Based Assessment",
    "max_marks": 120,
    "verified": false,
    "verifyNote": "Includes CO and PO attainment direct and indirect formulas.",
    "subcriteria": [
      { "id": "C3.1", "title": "Continuous Assessment Evaluation (CIE)", "marks": 10, "verified": false, "tables": [], "formula": null },
      { "id": "C3.2", "title": "Semester End Exam (SEE) Evaluation", "marks": 10, "verified": false, "tables": [], "formula": null },
      { "id": "C3.3", "title": "Evaluation of Laboratory Work and Workshop", "marks": 10, "verified": false, "tables": [], "formula": null },
      { "id": "C3.4", "title": "Evaluation of Industrial Training / Internship", "marks": 10, "verified": false, "tables": [], "formula": null },
      { "id": "C3.5", "title": "Evaluation of Projects (Multi-Stage Rubrics)", "marks": 20, "verified": false, "tables": [], "formula": null },
      { "id": "C3.6", "title": "Addressing Sustainable Development Goals (SDGs)", "marks": 10, "verified": false, "tables": [], "formula": null },
      {
        "id": "C3.7",
        "title": "Attainment of Course Outcomes",
        "marks": 25,
        "tables": ["Table 3.7.1", "Table 3.7.2"],
        "formula": "CO_Attainment = (0.80 * Direct_CO) + (0.20 * Indirect_CO)",
        "verified": false,
        "verifyNote": "Direct CO = w_cie * CIE + w_see * SEE."
      },
      {
        "id": "C3.8",
        "title": "Attainment of Program Outcomes and PSOs",
        "marks": 25,
        "tables": ["Table 3.8.1", "Table 3.8.2", "Table 3.8.3"],
        "formula": "PO_Direct = Sum(CO_i * Level_i) / Sum(Level_i); Overall_PO = (0.80 * PO_Direct) + (0.20 * PO_Indirect)",
        "verified": false,
        "verifyNote": "Indirect PO comes from graduating student exit surveys."
      }
    ]
  },
  {
    "criterion_id": "C4",
    "title": "Students' Performance",
    "max_marks": 120,
    "verified": false,
    "verifyNote": "7 sub-criteria in GAPC V4.0 (120 marks).",
    "subcriteria": [
      {
        "id": "C4.1",
        "title": "Enrolment Ratio in the First Year",
        "marks": 20,
        "tables": ["Table 4A", "Table 4.1.1", "Table 4.1.2"],
        "formula": "ER = (N1 + N4) / N; Avg_ER = (ER1 + ER2 + ER3) / 3",
        "verified": false,
        "verifyNote": ">=90% -> 20m, >=80% -> 18m, >=70% -> 16m, >=60% -> 14m, <60% -> 0m."
      },
      {
        "id": "C4.2",
        "title": "Success Rate in Stipulated Period",
        "marks": 15,
        "tables": ["Table 4C", "Table 4.2.1"],
        "formula": "SR = (B / A) * 100; Avg_SR = (SR1 + SR2 + SR3) / 3",
        "verified": false,
        "verifyNote": "Official GAPC V4.0 gives 15m; pack JSON previously split into 25m + 15m."
      },
      { "id": "C4.3", "title": "Academic Performance of First Year Students", "marks": 10, "tables": ["Table 4.3.1"], "formula": "API_1 = Mean CGPA", "verified": false },
      { "id": "C4.4", "title": "Academic Performance of Second Year Students", "marks": 10, "tables": ["Table 4.4.1"], "formula": "API_2 = Mean CGPA", "verified": false },
      { "id": "C4.5", "title": "Academic Performance of Third Year Students", "marks": 10, "tables": ["Table 4.5.1"], "formula": "API_3 = Mean CGPA", "verified": false },
      {
        "id": "C4.6",
        "title": "Placement, Higher Studies and Entrepreneurship",
        "marks": 30,
        "tables": ["Table 4.6.1"],
        "formula": "PI = ((Placed + HigherStudies + Entrepreneurs) / TotalGraduating) * 100",
        "verified": false,
        "verifyNote": "Marks = min(30, (PI / 100) * 30)."
      },
      {
        "id": "C4.7",
        "title": "Professional Activities and Student Chapters",
        "marks": 25,
        "tables": ["Table 4.7.1.1", "Table 4.7.2.1", "Table 4.7.4.1"],
        "formula": null,
        "verified": false,
        "verifyNote": "4 sub-items: Clubs (5m), Events (10m), Dept Pubs (5m), Student Pubs (5m)."
      }
    ]
  },
  {
    "criterion_id": "C5",
    "title": "Faculty Information",
    "max_marks": 100,
    "verified": false,
    "verifyNote": "5 sub-criteria in GAPC V4.0 (100 marks).",
    "subcriteria": [
      {
        "id": "C5.1",
        "title": "Student-Faculty Ratio (SFR)",
        "marks": 30,
        "tables": ["Table 5A", "Table 5.1.2"],
        "formula": "SFR = S / TF; Target <= 20:1",
        "verified": false,
        "verifyNote": "Official GAPC V4.0 allocates 30m; coded calculator assumed 20m."
      },
      {
        "id": "C5.2",
        "title": "Faculty Qualification Index (FQI)",
        "marks": 25,
        "tables": ["Table 5.2.1"],
        "formula": "FQI = 2.5 * [(10X + 4Y) / RF]",
        "verified": false,
        "verifyNote": "Official constant is 10X+4Y; coded calculator used 10X+6Y+4Z."
      },
      {
        "id": "C5.3",
        "title": "Faculty Cadre Proportion",
        "marks": 25,
        "tables": ["Table 5.3.1"],
        "formula": "Cadre Ratio = 1 Prof : 2 Assoc : 6 Asst",
        "verified": false,
        "verifyNote": "Max 25m in official document; coded calculator assumed 20m."
      },
      {
        "id": "C5.4",
        "title": "Visiting/Adjunct Faculty/Professor of Practice",
        "marks": 10,
        "tables": ["Table 5.4.1"],
        "formula": null,
        "verified": false
      },
      {
        "id": "C5.5",
        "title": "Faculty Retention",
        "marks": 10,
        "tables": ["Table 5.5.1"],
        "formula": "FR = (((A*0)+(B*1)+(C*2)+(D*3)+(E*4))/RF) * 2.50",
        "verified": false,
        "verifyNote": "Weighted tenure index over 5 experience bands."
      }
    ]
  },
  {
    "criterion_id": "C6",
    "title": "Faculty Contributions",
    "max_marks": 120,
    "verified": false,
    "verifyNote": "2 sub-criteria in GAPC V4.0 (120 marks).",
    "subcriteria": [
      {
        "id": "C6.1",
        "title": "Professional Development Activities (FDPs, STTPs, MOOCs)",
        "marks": 60,
        "tables": ["Table 6.1.1.1", "Table 6.1.2.1.1", "Table 6.1.3.1", "Table 6.1.4.1"],
        "formula": null,
        "verified": false
      },
      {
        "id": "C6.2",
        "title": "Research, Publications and Consultancy",
        "marks": 60,
        "tables": ["Table 6.2.1.1", "Table 6.2.2.1", "Table 6.2.3.1", "Table 6.2.5.1"],
        "formula": null,
        "verified": false
      }
    ]
  },
  {
    "criterion_id": "C7",
    "title": "Facilities and Technical Support",
    "max_marks": 100,
    "verified": false,
    "verifyNote": "4 sub-criteria in GAPC V4.0 (100 marks).",
    "subcriteria": [
      { "id": "C7.1", "title": "Adequacy of Infrastructure (Classrooms, Labs)", "marks": 30, "tables": [], "formula": null, "verified": false },
      { "id": "C7.2", "title": "Equipment and Software in Laboratories", "marks": 30, "tables": [], "formula": null, "verified": false },
      { "id": "C7.3", "title": "Maintenance and Safety Measures", "marks": 20, "tables": [], "formula": null, "verified": false },
      { "id": "C7.4", "title": "Library and Information Resources", "marks": 20, "tables": [], "formula": null, "verified": false }
    ]
  },
  {
    "criterion_id": "C8",
    "title": "Continuous Improvement",
    "max_marks": 80,
    "verified": false,
    "verifyNote": "2 sub-criteria in GAPC V4.0 (80 marks).",
    "subcriteria": [
      { "id": "C8.1", "title": "Actions Taken Based on Assessment Results (ATRs)", "marks": 40, "tables": [], "formula": null, "verified": false },
      { "id": "C8.2", "title": "Academic Audit Findings and Compliance", "marks": 40, "tables": [], "formula": null, "verified": false }
    ]
  },
  {
    "criterion_id": "C9",
    "title": "Student Support and Governance",
    "max_marks": 120,
    "verified": false,
    "verifyNote": "Institution-level criterion in GAPC V4.0 (120 marks).",
    "subcriteria": [
      { "id": "C9.1", "title": "Governance Structure", "marks": 25, "tables": [], "formula": null, "verified": false },
      { "id": "C9.2", "title": "Budget and Financial Support", "marks": 25, "tables": [], "formula": null, "verified": false },
      { "id": "C9.3", "title": "Student Mentoring and Counseling", "marks": 25, "tables": [], "formula": null, "verified": false },
      { "id": "C9.4", "title": "Anti-Ragging and Student Welfare", "marks": 20, "tables": [], "formula": null, "verified": false },
      { "id": "C9.5", "title": "E-Governance and ICT Infrastructure", "marks": 25, "tables": [], "formula": null, "verified": false }
    ]
  }
]
```
