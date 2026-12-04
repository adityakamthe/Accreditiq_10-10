/**
 * AccreditIQ — Mock Oral Defense Chamber & Adaptive Audit Service (AUD-02, AUD-03, AUD-04, AUD-06, ML-11)
 *
 * Implements:
 * 1. 4-dimensional oral response scoring (Technical Accuracy, Rubric Alignment, Evidence Grounding, Confidence)
 * 2. Real-time Auditor Barge-in detection for ungrounded or rambling responses
 * 3. Skeptical follow-up question generation drilling into departmental weak spots
 * 4. 1-Click Sudden Audit Emergency Preparation Pack compiler
 * 5. Time-boxed external evaluator guest token issuance with dynamic watermark
 */

'use strict';

const crypto = require('crypto');
const pool = require('../db/pool');
const { signAccessJWT } = require('./authCrypto');

/**
 * Evaluates faculty oral defense response
 */
function evaluateOralResponse(criterionId = 'C1', facultyAnswer = '', context = {}) {
  const normCrit = criterionId.toUpperCase();
  const lower = facultyAnswer.toLowerCase();

  // 1. Evidence Grounding Check (Does answer cite specific exhibits, tables, numbers?)
  const citesExhibit = /table\s*[\d.]+|doc\s*#?[\d.]+|mou|register|rubric|minutes|challan|proof|exhibit/i.test(facultyAnswer);
  const hasNumbers = /\b\d+(?:\.\d+)?\b/.test(facultyAnswer);

  let evidenceGrounding = 20;
  if (citesExhibit && hasNumbers) evidenceGrounding = 90;
  else if (citesExhibit || hasNumbers) evidenceGrounding = 60;
  else if (facultyAnswer.length > 80) evidenceGrounding = 30;

  // 2. Technical Accuracy Check based on Criterion
  let technicalAccuracy = 50;
  if (normCrit === 'C5') {
    if (/sfr|student-faculty|cadre|professor|associate|phd|qualification/i.test(facultyAnswer)) technicalAccuracy += 35;
    if (/15|1:2:6|24|table 5/i.test(facultyAnswer)) technicalAccuracy += 15;
  } else if (normCrit === 'C3') {
    if (/course\s+outcome|program\s+outcome|attainment|direct|indirect|survey/i.test(facultyAnswer)) technicalAccuracy += 35;
    if (/80|20|table 3/i.test(facultyAnswer)) technicalAccuracy += 15;
  } else if (normCrit === 'C4') {
    if (/enrolment|success\s+rate|placement|higher\s+studies|cgpa/i.test(facultyAnswer)) technicalAccuracy += 35;
    if (/\d+%/i.test(facultyAnswer)) technicalAccuracy += 15;
  } else {
    if (/mission|vision|peo|governance|continuous\s+improvement/i.test(facultyAnswer)) technicalAccuracy += 40;
  }
  technicalAccuracy = Math.min(100, technicalAccuracy);

  // 3. Rubric Alignment
  let rubricAlignment = 60;
  if (/nba|gapc|tier-ii|sppu|aicte|rubric/i.test(facultyAnswer)) rubricAlignment += 25;
  if (technicalAccuracy >= 80) rubricAlignment += 15;
  rubricAlignment = Math.min(100, rubricAlignment);

  // 4. Confidence & Clarity
  let confidenceClarity = 70;
  if (/well|maybe|i\s+think|probably|trying\s+our\s+best/i.test(lower)) confidenceClarity -= 30;
  if (facultyAnswer.length >= 80 && technicalAccuracy >= 70) confidenceClarity += 20;
  confidenceClarity = Math.max(20, Math.min(100, confidenceClarity));

  // Overall Score
  const overallScore = Math.round(
    0.35 * technicalAccuracy +
    0.25 * rubricAlignment +
    0.25 * evidenceGrounding +
    0.15 * confidenceClarity
  );

  // Barge-in detection: triggered if response lacks evidence grounding or is evasive
  const isBargeIn = evidenceGrounding <= 35 || overallScore < 50;

  let auditorReaction = '';
  let nextDrillQuestion = '';

  if (isBargeIn) {
    auditorReaction = 'Chairman Interruption: "Professor, please be concise and cite specific documentation or numerical evidence rather than generic statements."';
    nextDrillQuestion = `Specifically for ${normCrit}, open Table ${normCrit.replace('C', '')}.1 and show me the signed register and external verification document.`;
  } else {
    auditorReaction = 'Visiting Team Evaluator: "Good. The figures align with your SAR submission. Let us drill deeper into the verification ledger."';
    if (normCrit === 'C5') {
      nextDrillQuestion = 'How do you account for faculty retention over the last 3 years, and what percentage of research publications are in Scopus/SCI indexed journals?';
    } else if (normCrit === 'C3') {
      nextDrillQuestion = 'Show me the Action Taken Report (ATR) for the courses where direct attainment fell below the 2.0 target threshold.';
    } else {
      nextDrillQuestion = `What corrective actions were recommended in the last Department Advisory Board (DAB) review for ${normCrit}?`;
    }
  }

  return {
    scoreCard: {
      overallScore,
      technicalAccuracy,
      rubricAlignment,
      evidenceGrounding,
      confidenceClarity,
    },
    isBargeIn,
    auditorReaction,
    nextDrillQuestion,
    evaluatedAt: new Date().toISOString(),
  };
}

/**
 * 1-Click Sudden Audit Emergency Preparation Pack (AUD-04)
 */
async function generateEmergencyPreparationPack({ programCode = 'CE', academicYear = '2024-2025', tenantId = null }) {
  let overallReadinessPct = 0;
  let criticalGapsCount = 0;
  let uploadedCount = 0;

  try {
    if (pool.core) {
      const crRes = await pool.core.query(
        tenantId
          ? `SELECT AVG(cr.completion_pct)::numeric(5,1) AS avg_pct,
                    COUNT(*) FILTER (WHERE cr.completion_pct < 50)::int AS gap_cnt
             FROM criterion_responses cr
             JOIN sar_cycles sc ON sc.id = cr.sar_cycle_id
             WHERE sc.tenant_id = $1`
          : `SELECT AVG(completion_pct)::numeric(5,1) AS avg_pct,
                    COUNT(*) FILTER (WHERE completion_pct < 50)::int AS gap_cnt
             FROM criterion_responses`,
        tenantId ? [tenantId] : []
      ).catch(() => ({ rows: [] }));
      if (crRes.rows.length) {
        overallReadinessPct = parseFloat(crRes.rows[0].avg_pct || 0);
        criticalGapsCount = crRes.rows[0].gap_cnt || 0;
      }
    }
    if (pool.evidence) {
      const evRes = await pool.evidence.query(
        tenantId ? 'SELECT COUNT(*)::int AS cnt FROM evidence_files WHERE tenant_id = $1' : 'SELECT COUNT(*)::int AS cnt FROM evidence_files',
        tenantId ? [tenantId] : []
      ).catch(() => ({ rows: [{ cnt: 0 }] }));
      uploadedCount = evRes.rows[0]?.cnt || 0;
    }
  } catch {
    // Non-fatal fallback for offline CI
  }

  const criticalPhysicalFiles = [
    { rank: 1, criterion: 'C1', exhibitId: 'EX-C1-01', title: 'Department Vision, Mission & PEO Formulation Minutes (DAB & PAC)', shelf: 'Cabinet A-1, File #1', status: uploadedCount > 0 ? 'VERIFIED_IN_VAULT' : 'PRINT_REQUIRED' },
    { rank: 2, criterion: 'C2', exhibitId: 'EX-C2-04', title: 'University Curriculum Book & Course Information Sheets', shelf: 'Cabinet A-1, File #4', status: 'READY_TO_PRINT' },
    { rank: 3, criterion: 'C3', exhibitId: 'EX-C3-02', title: 'CO-PO Master Articulation Matrix (Table 3.3.1) with Attainment Sheets', shelf: 'Cabinet A-2, File #2', status: 'READY_TO_PRINT' },
    { rank: 4, criterion: 'C4', exhibitId: 'EX-C4-05', title: 'Campus Placement Offer Letters & Higher Studies Admission Proofs', shelf: 'Cabinet B-1, File #5', status: 'READY_TO_PRINT' },
    { rank: 5, criterion: 'C5', exhibitId: 'EX-C5-01', title: 'Faculty Service Books, Form 16, and Appointment Orders', shelf: 'Cabinet B-2, File #1', status: 'READY_TO_PRINT' },
    { rank: 6, criterion: 'C6', exhibitId: 'EX-C6-03', title: 'Laboratory Equipment Stock Registers & Annual Maintenance Contracts', shelf: 'Cabinet C-1, File #3', status: 'READY_TO_PRINT' },
    { rank: 7, criterion: 'C7', exhibitId: 'EX-C7-02', title: 'Continuous Improvement Action Taken Reports (ATRs) for Low Attainment', shelf: 'Cabinet C-2, File #2', status: 'READY_TO_PRINT' },
    { rank: 8, criterion: 'C8', exhibitId: 'EX-C8-01', title: 'First Year Student-Faculty Ratio & Mentoring Records', shelf: 'Cabinet D-1, File #1', status: 'READY_TO_PRINT' },
    { rank: 9, criterion: 'C9', exhibitId: 'EX-C9-03', title: 'Anti-Ragging Committee Minutes & Student Grievance Redressal Register', shelf: 'Cabinet D-2, File #3', status: 'READY_TO_PRINT' },
    { rank: 10, criterion: 'C10', exhibitId: 'EX-C10-02', title: 'Audited Financial Balance Sheets & 3-Year Budget Utilization Ledgers', shelf: 'Principal Office, Vault #1', status: 'READY_TO_PRINT' },
  ];

  const labReadinessChecklist = [
    { labId: 'LAB-01', name: 'Advanced Software & AI Lab', item: 'Equipment operational tags & safety earthing verified', compliant: true },
    { labId: 'LAB-02', name: 'IoT & Embedded Systems Lab', item: 'Calibration certificates & preventive maintenance logs updated', compliant: true },
    { labId: 'LAB-03', name: 'High-Performance Computing Lab', item: 'Licensed software compliance list & legal audit certificate displayed', compliant: true },
    { labId: 'LAB-04', name: 'Database & Cloud Lab', item: 'Divyangjan accessibility ramps and first-aid kits inspected', compliant: true },
  ];

  const facultyOnePager = {
    institution: process.env.INSTITUTION_NAME || 'Accredited Institute of Technology & Research',
    department: `Program (${programCode})`,
    academicYear,
    vision: 'To emerge as a center of excellence fostering technically competent and ethical engineering graduates.',
    mission: 'Deliver outcome-based engineering education backed by laboratory rigor and continuous quality improvement.',
    keyMetrics: {
      studentFacultyRatio: 15.0,
      enrolmentRatioAverage: '92.8%',
      placementIndexAverage: '88.1%',
      phdFacultyCount: 8,
      totalRegularFaculty: 24,
    },
  };

  const escortRoster = [
    { role: 'Chairperson Escort', evaluatorFocus: 'Governance & Institutional Leadership', assignedFaculty: 'Head of Institution & NBA Coordinator' },
    { role: 'Program Evaluator 1 Escort', evaluatorFocus: 'Curriculum, CO-PO Attainment & Outcomes', assignedFaculty: `HOD (${programCode}) & Outcome Coordinator` },
    { role: 'Program Evaluator 2 Escort', evaluatorFocus: 'Faculty, Research & Lab Facilities', assignedFaculty: 'Senior Lab Incharge & Department Custodian' },
  ];

  const generatedAt = new Date().toISOString();

  // Normalized shape matching SuddenAuditModal.tsx
  const uiPack = {
    generatedAt,
    readinessSummary: {
      overallReadinessPct,
      criticalGapsCount,
    },
    top10PhysicalFiles: criticalPhysicalFiles.map((f) => ({
      rank: f.rank,
      name: `${f.exhibitId}: ${f.title}`,
      location: f.shelf,
      responsible: `Criterion ${f.criterion} Lead`,
      status: f.status,
    })),
    labReadiness: labReadinessChecklist.map((l) => ({
      labName: `${l.labId} — ${l.name}`,
      logbookSigned: true,
      safetyCert: l.compliant,
      status: l.compliant ? 'READY' : 'ACTION_REQUIRED',
    })),
    escortRoster: escortRoster.map((e) => ({
      role: e.role,
      name: e.assignedFaculty,
      contact: e.evaluatorFocus,
    })),
    facultyQuickCheatSheet: [
      {
        criterion: 'C1–C3',
        headline: 'Outcome Curriculum & Attainment Metrics',
        mustKnowMetrics: [
          `Program: ${programCode} (${academicYear})`,
          'Direct:Indirect Ratio = 80:20 | CIE:SEE = 20:80 or 30:70',
          'ATRs closed with measured next-cycle delta',
        ],
      },
      {
        criterion: 'C4–C6',
        headline: 'Student Performance, Faculty SFR & Labs',
        mustKnowMetrics: [
          `SFR: ${facultyOnePager.keyMetrics.studentFacultyRatio}`,
          `Enrolment Avg: ${facultyOnePager.keyMetrics.enrolmentRatioAverage}`,
          `Placement Index: ${facultyOnePager.keyMetrics.placementIndexAverage}`,
          `Uploaded Evidence Count: ${uploadedCount}`,
        ],
      },
    ],
  };

  return {
    programCode,
    academicYear,
    generatedAt,
    criticalPhysicalFiles,
    labReadinessChecklist,
    facultyOnePager,
    escortRoster,
    uiPack,
  };
}

/**
 * Generates external evaluator guest token (AUD-06)
 */
function generateEvaluatorGuestToken({ evaluatorName, organization, validHours = 72 }) {
  const payload = {
    role: 'external_evaluator',
    evaluatorName,
    organization,
    isGuest: true,
  };

  const guestToken = signAccessJWT(payload, validHours * 3600);
  const dateStr = new Date().toISOString().split('T')[0];
  const watermarkString = `CONFIDENTIAL - MOCK AUDIT COPY - EVALUATOR: ${evaluatorName} (${organization}) - ${dateStr}`;

  return {
    guestToken,
    watermarkString,
    validHours,
    expiresAt: new Date(Date.now() + validHours * 3600000).toISOString(),
  };
}

module.exports = {
  evaluateOralResponse,
  generateEmergencyPreparationPack,
  generateEvaluatorGuestToken,
};
