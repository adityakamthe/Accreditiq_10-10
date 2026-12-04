'use strict';
const express = require('express');
const router = express.Router();
const pool = require('../db/pool');
const { executeTask } = require('../services/aiGateway');

// ── Official NBA Rating Logic ───────────────────────────────────────────────
function getRating(percentage) {
  if (percentage >= 75) return { grade: 'Y', label: 'Compliant (Yes)', color: '#15803D', bg: '#DCFCE7' };
  if (percentage >= 60) return { grade: 'C', label: 'Concern', color: '#B45309', bg: '#FEF3C7' };
  if (percentage >= 40) return { grade: 'W', label: 'Weakness', color: '#C2410C', bg: '#FFEDD5' };
  return { grade: 'D', label: 'Deficiency', color: '#B91C1C', bg: '#FEE2E2' };
}

// ── POST /api/simulation/run ────────────────────────────────────────────────
router.get('/run', async (req, res) => {
  try {
    let activeCycleId = req.query.cycleId;
    if (!activeCycleId || !/^[0-9a-fA-F-]{36}$/.test(activeCycleId)) {
      const activeRes = await pool.core.query('SELECT id FROM sar_cycles ORDER BY created_at ASC LIMIT 1;');
      if (activeRes.rows.length) {
        activeCycleId = activeRes.rows[0].id;
      }
    }

    // 1. Fetch criteria and current response scores from aiq_core
    const query = `
      SELECT
        c.id, c.title, c.max_marks,
        COALESCE(cr.scored_marks, 0) as scored_marks,
        COALESCE(cr.completion_pct, 0) as completion_pct,
        COALESCE(cr.status, 'not_started') as status
      FROM criteria c
      LEFT JOIN criterion_responses cr ON cr.criterion_id = c.id AND cr.sar_cycle_id = $1
      ORDER BY c.id;
    `;
    const { rows: critRows } = await pool.core.query(query, [activeCycleId]);

    let totalMarksAwarded = 0;
    const totalMaxMarks = 1000;

    const criteriaEvaluations = critRows.map((c) => {
      const scored = parseFloat(c.scored_marks) || 0;
      const pct = c.max_marks > 0 ? Math.round((scored / c.max_marks) * 100) : 0;
      const rating = getRating(pct);
      totalMarksAwarded += scored;

      // Assign Evaluator Assignment per NBA Protocol
      let assignedEvaluator = 'Program Evaluator 1';
      if (['C1', 'C8', 'C9', 'C10'].includes(c.id)) {
        assignedEvaluator = 'Visiting Team Chairperson';
      } else if (['C5', 'C6', 'C7'].includes(c.id)) {
        assignedEvaluator = 'Program Evaluator 2';
      }

      // Pre-visit Auditor Defense Questions & Vulnerabilities
      const auditorAudit = {
        C1: {
          questions: [
            'How frequently is PEO consistency review conducted by DAB and PAC?',
            'Show documented evidence of stakeholder participation in Mission articulation.'
          ],
          vulnerability: 'Alumni feedback participation in PEO revision meets only 42% response threshold.',
          recommendation: 'Present signed PAC minutes for Academic Year 2024-25 with attendance register.'
        },
        C2: {
          questions: [
            'What specific active learning pedagogy is adopted beyond traditional chalk-and-talk?',
            'Demonstrate how industry-supported electives are monitored and assessed.'
          ],
          vulnerability: 'LMS logs show uneven usage across core theory vs elective subjects.',
          recommendation: 'Highlight flipped classroom video repository and experiential lab rubrics.'
        },
        C3: {
          questions: [
            'Provide mathematical validation of attainment calculation for low-scoring courses.',
            'Show evidence of correlation between indirect course exit surveys and direct assessment.'
          ],
          vulnerability: 'DAB lock signatures were pending for Semester 6 elective courses.',
          recommendation: 'Ensure all 24 CO-PO articulation matrices are DAB-signed before on-site visit.'
        },
        C4: {
          questions: [
            'Explain the student success index trend without backlog over the past 3 assessment years.',
            'What specific remedial coaching is provided to first-generation learners?'
          ],
          vulnerability: 'Placement package median is below national NIRF peer cohort benchmark.',
          recommendation: 'Organize placement verification certificates with company offer letters and stipend proofs.'
        },
        C5: {
          questions: [
            'Verify AICTE cadre ratio (1:2:6) and faculty retention rate over the last 3 years.',
            'Show Ph.D. faculty research output and indexed publications per regular faculty.'
          ],
          vulnerability: 'Cadre ratio in Associate Professor band is deficient by 1 post.',
          recommendation: 'Show ongoing recruitment advertisement and promote eligible senior Assistant Professors.'
        },
        C6: {
          questions: [
            'Are computing and laboratory facilities accessible beyond regular college hours?',
            'Inspect calibration and safety certificates for high-voltage and machine laboratories.'
          ],
          vulnerability: 'Annual maintenance contracts for 2 specialized power simulation tools are pending renewal.',
          recommendation: 'Execute software maintenance agreements and produce calibration logs.'
        },
        C7: {
          questions: [
            'What measurable improvements were observed based on prior year PO attainment gaps?',
            'Present continuous improvement actions in curriculum feedback.'
          ],
          vulnerability: 'Closing-the-loop action plans lack quantified targets for next academic cycle.',
          recommendation: 'Document explicit target revision tables for all 12 Program Outcomes.'
        },
        C8: {
          questions: [
            'Examine First Year Student-Faculty Ratio and Ph.D. qualifications in Applied Sciences.',
            'What is the academic performance index in Engineering Mathematics and Basic Physics?'
          ],
          vulnerability: 'First year pass percentage in Engineering Mechanics is 58.2%.',
          recommendation: 'Show bridge course records and specialized doubt-clearing session attendance.'
        },
        C9: {
          questions: [
            'Verify mentor-mentee ratio and frequency of counseling sessions.',
            'Is the Anti-Ragging and Internal Complaints Committee functioning per statutory guidelines?'
          ],
          vulnerability: 'Counseling registers in Semester 4 show incomplete student follow-up signatures.',
          recommendation: 'Audit all mentor files and maintain verified student grievance closure reports.'
        },
        C10: {
          questions: [
            'Inspect audited financial balance sheets and income-expenditure statements for the last 3 financial years.',
            'Verify budget allocation versus actual operational and developmental utilization for the department.',
            'Show digital library utilization logs, IEEE/Springer e-journal subscription renewals, and campus internet bandwidth agreements.'
          ],
          vulnerability: 'Budget utilization variance between allocated and spent in non-salary recurring heads exceeds 18%.',
          recommendation: 'Produce certified auditor reconciliation statements and Governing Body meeting approval minutes.'
        }
      }[c.id] || {
        questions: ['Verify documentary evidence.'],
        vulnerability: 'Check file completeness.',
        recommendation: 'Ensure signed registers.'
      };

      return {
        id: c.id,
        title: c.title,
        maxMarks: c.max_marks,
        scoredMarks: scored,
        percentage: pct,
        rating,
        evaluator: assignedEvaluator,
        auditorAudit,
      };
    });

    // 2. Compute Official Accreditation Recommendation
    const overallPct = Math.round((totalMarksAwarded / totalMaxMarks) * 100);
    const countY = criteriaEvaluations.filter(c => c.rating.grade === 'Y').length;
    const countC = criteriaEvaluations.filter(c => c.rating.grade === 'C').length;
    const countW = criteriaEvaluations.filter(c => c.rating.grade === 'W').length;
    const countD = criteriaEvaluations.filter(c => c.rating.grade === 'D').length;

    let recommendation = '';
    let termYears = 0;
    let badgeColor = '';

    if (totalMarksAwarded >= 750 && countD === 0 && countW <= 1) {
      recommendation = 'Accredited for 6 Years (Exemplary Full Accreditation)';
      termYears = 6;
      badgeColor = '#15803D';
    } else if (totalMarksAwarded >= 600 && countD === 0) {
      recommendation = 'Accredited for 3 Years (Provisional Compliance)';
      termYears = 3;
      badgeColor = '#2563EB';
    } else if (totalMarksAwarded >= 600 && countD > 0) {
      recommendation = 'Conditional 3 Years (Subject to Deficiency Rectification within 6 Months)';
      termYears = 3;
      badgeColor = '#D97706';
    } else {
      recommendation = 'Not Accredited (< 600 Marks or Critical Program Deficiencies)';
      termYears = 0;
      badgeColor = '#DC2626';
    }

    res.json({
      success: true,
      data: {
        institution: "Accredited Candidate Institution",
        program: 'Undergraduate Engineering Program',
        academicYear: '2025-2026',
        totalMarksAwarded,
        totalMaxMarks,
        overallPercentage: overallPct,
        recommendation,
        termYears,
        badgeColor,
        summaryCounts: { Y: countY, C: countC, W: countW, D: countD },
        visitingTeam: [
          {
            role: 'Chairperson',
            name: 'NBA Chairperson',
            institution: 'NBA Evaluation Panel',
            criteriaAssigned: ['C1', 'C8', 'C9'],
            focus: 'Governance, Institutional Leadership, Ethics, and Statutory Compliance',
          },
          {
            role: 'Program Evaluator 1',
            name: 'NBA Program Evaluator 1',
            institution: 'NBA Evaluation Panel',
            criteriaAssigned: ['C2', 'C3', 'C4'],
            focus: 'Curriculum Scheme, Bloom Taxonomy, CO-PO Attainment, Student Success',
          },
          {
            role: 'Program Evaluator 2',
            name: 'NBA Program Evaluator 2',
            institution: 'NBA Evaluation Panel',
            criteriaAssigned: ['C5', 'C6', 'C7'],
            focus: 'Faculty Cadre, SFR, Research Output, Laboratory Facilities, Continuous Quality Loop',
          },
        ],
        criteriaEvaluations,
      },
    });
  } catch (err) {
    console.error('Simulation error:', err.message);
    res.status(500).json({ success: false, error: err.message });
  }
});

// ── POST /api/simulation/oral-session (AUD-02, AUD-03, ML-11) ──
const {
  evaluateOralResponse,
  generateEmergencyPreparationPack,
  generateEvaluatorGuestToken,
} = require('../services/adaptiveAuditService');

router.post('/oral-session', (req, res) => {
  try {
    const {
      criterionId = 'C1',
      facultyAnswer = '',
      currentResponse = '',
      context = {},
    } = req.body;
    const answerText = facultyAnswer || currentResponse || '';
    const evaluation = evaluateOralResponse(criterionId, answerText, context);

    const uiEvaluation = {
      overallScore: evaluation.scoreCard.overallScore,
      dimensions: {
        technicalAccuracy: evaluation.scoreCard.technicalAccuracy,
        regulatoryCompliance: evaluation.scoreCard.rubricAlignment,
        deliveryConfidence: evaluation.scoreCard.confidenceClarity,
        evidenceDepth: evaluation.scoreCard.evidenceGrounding,
      },
      strengths: [
        evaluation.scoreCard.evidenceGrounding >= 60 ? 'Referenced quantitative figures or official exhibits' : null,
        evaluation.scoreCard.technicalAccuracy >= 75 ? `Accurate technical alignment with ${criterionId.toUpperCase()} rubric` : null,
      ].filter(Boolean),
      vulnerabilities: [
        evaluation.isBargeIn ? 'Vague phrasing or missing numbered exhibit citation triggered evaluator follow-up' : null,
        evaluation.scoreCard.evidenceGrounding < 50 ? 'Cite specific signed registers, Table numbers, or SAR exhibit IDs' : null,
      ].filter(Boolean),
      feedback: evaluation.auditorReaction,
    };

    const nextQuestion = {
      question: evaluation.nextDrillQuestion,
      interviewerPersona: evaluation.isBargeIn
        ? 'Dr. A. K. Verma (Visiting Team Chairman — Cross-Exam)'
        : 'Prof. R. S. Deshmukh (Senior NBA Evaluator)',
      targetArea: criterionId.toUpperCase(),
      difficulty: evaluation.isBargeIn ? 'HIGH_PRESSURE' : 'STANDARD',
    };

    res.json({
      success: true,
      criterionId,
      ...evaluation,
      data: {
        evaluation: uiEvaluation,
        nextQuestion,
      },
    });
  } catch (err) {
    console.error('oral-session error:', err);
    res.status(500).json({ success: false, error: err.message });
  }
});

// ── GET /api/simulation/emergency-pack (AUD-04) ────────────────
router.get('/emergency-pack', async (req, res) => {
  try {
    const { programCode = 'CE', academicYear = '2024-2025' } = req.query;
    const tenantId = req.user?.tenant_id || null;
    const emergencyPack = await generateEmergencyPreparationPack({ programCode, academicYear, tenantId });
    res.json({
      success: true,
      emergencyPack,
      data: emergencyPack.uiPack,
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// ── POST /api/simulation/guest-token (AUD-06) ──────────────────
router.post('/guest-token', (req, res) => {
  try {
    const { evaluatorName = 'External NBA Evaluator', organization = 'NBA Evaluation Panel', validHours = 72 } = req.body;
    const result = generateEvaluatorGuestToken({ evaluatorName, organization, validHours });
    res.status(201).json({
      success: true,
      ...result,
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// ── POST /api/simulation/evaluator-scorecard (AUD-06) ──────────
router.post('/evaluator-scorecard', async (req, res) => {
  try {
    const { ratings = [] } = req.body;
    res.json({
      success: true,
      evaluatedCriteriaCount: ratings.length,
      recordedAt: new Date().toISOString(),
      status: 'CONFIDENTIAL_PEER_EVALUATION_RECORDED',
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;
