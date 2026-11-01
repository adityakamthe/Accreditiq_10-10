/**
 * AccreditIQ — Calculator API Routes
 * 
 * Exposes the 11 deterministic NBA GAPC V4.0 calculation engines.
 * Each endpoint returns numerical result, step-by-step trace, and warning flags.
 */

const express = require('express');
const router = express.Router();
const calc = require('../calculators/nbaCalculators');

// POST /api/calculator/co-attainment
router.post('/co-attainment', (req, res) => {
  try {
    const { internalScore, externalScore, weightInternal, weightExternal } = req.body;
    const result = calc.calculateCOAttainmentDirect(
      parseFloat(internalScore),
      parseFloat(externalScore),
      weightInternal ? parseFloat(weightInternal) : 0.8,
      weightExternal ? parseFloat(weightExternal) : 0.2
    );
    res.json({ success: true, result });
  } catch (err) {
    res.status(400).json({ success: false, error: err.message });
  }
});

// POST /api/calculator/po-attainment-direct
router.post('/po-attainment-direct', (req, res) => {
  try {
    const { mappings } = req.body; // Array of { coAttainment, mappingLevel }
    const result = calc.calculatePOAttainmentDirect(mappings);
    res.json({ success: true, result });
  } catch (err) {
    res.status(400).json({ success: false, error: err.message });
  }
});

// POST /api/calculator/po-attainment-overall
router.post('/po-attainment-overall', (req, res) => {
  try {
    const { directPO, indirectPO, weightDirect, weightIndirect } = req.body;
    const result = calc.calculatePOAttainmentOverall(
      parseFloat(directPO),
      parseFloat(indirectPO),
      weightDirect ? parseFloat(weightDirect) : 0.8,
      weightIndirect ? parseFloat(weightIndirect) : 0.2
    );
    res.json({ success: true, result });
  } catch (err) {
    res.status(400).json({ success: false, error: err.message });
  }
});

// POST /api/calculator/enrolment-ratio (Criterion 4.1)
router.post('/enrolment-ratio', (req, res) => {
  try {
    const { admittedStudents, sanctionedIntake } = req.body;
    const result = calc.calculateEnrolmentRatio(parseInt(admittedStudents), parseInt(sanctionedIntake));
    res.json({ success: true, result });
  } catch (err) {
    res.status(400).json({ success: false, error: err.message });
  }
});

// POST /api/calculator/success-rate-without-backlog (Criterion 4.2.1)
router.post('/success-rate-without-backlog', (req, res) => {
  try {
    const { graduatedWithoutBacklog, totalAdmitted } = req.body;
    const result = calc.calculateSuccessRateWithoutBacklog(
      parseInt(graduatedWithoutBacklog),
      parseInt(totalAdmitted)
    );
    res.json({ success: true, result });
  } catch (err) {
    res.status(400).json({ success: false, error: err.message });
  }
});

// POST /api/calculator/success-rate-with-backlog (Criterion 4.2.2)
router.post('/success-rate-with-backlog', (req, res) => {
  try {
    const { graduatedWithBacklog, totalAdmitted } = req.body;
    const result = calc.calculateSuccessRateWithBacklog(
      parseInt(graduatedWithBacklog),
      parseInt(totalAdmitted)
    );
    res.json({ success: true, result });
  } catch (err) {
    res.status(400).json({ success: false, error: err.message });
  }
});

// POST /api/calculator/api-index (Criterion 4.3 - Academic Performance Index)
router.post('/api-index', (req, res) => {
  try {
    const { studentCGPAs } = req.body;
    const result = calc.calculateAcademicPerformanceIndex(studentCGPAs);
    res.json({ success: true, result });
  } catch (err) {
    res.status(400).json({ success: false, error: err.message });
  }
});

// POST /api/calculator/placement-index (Criterion 4.4 - Placement & Higher Studies)
router.post('/placement-index', (req, res) => {
  try {
    const { placedCount, higherStudiesCount, entrepreneursCount, totalGraduates } = req.body;
    const result = calc.calculatePlacementIndex(
      parseInt(placedCount || 0),
      parseInt(higherStudiesCount || 0),
      parseInt(entrepreneursCount || 0),
      parseInt(totalGraduates)
    );
    res.json({ success: true, result });
  } catch (err) {
    res.status(400).json({ success: false, error: err.message });
  }
});

// POST /api/calculator/sfr (Criterion 5.1 - Student-Faculty Ratio)
router.post('/sfr', (req, res) => {
  try {
    let { totalStudents3Years, totalFaculty3Years, u1, u2, u3, f } = req.body;
    if (totalStudents3Years === undefined && (u1 !== undefined || u2 !== undefined || u3 !== undefined)) {
      totalStudents3Years = (Number(u1) || 0) + (Number(u2) || 0) + (Number(u3) || 0);
    }
    if (totalFaculty3Years === undefined && f !== undefined) {
      totalFaculty3Years = Number(f) || 1;
    }
    const result = calc.calculateStudentFacultyRatio(parseInt(totalStudents3Years), parseInt(totalFaculty3Years));
    res.json({ success: true, result });
  } catch (err) {
    res.status(400).json({ success: false, error: err.message });
  }
});

// POST /api/calculator/fqi (Criterion 5.2 - Faculty Qualification Index)
router.post('/fqi', (req, res) => {
  try {
    const { phdCount, pgCount, ugCount, totalFacultyRequired } = req.body;
    const result = calc.calculateFacultyQualificationIndex(
      parseInt(phdCount),
      parseInt(pgCount),
      parseInt(ugCount || 0),
      parseInt(totalFacultyRequired)
    );
    res.json({ success: true, result });
  } catch (err) {
    res.status(400).json({ success: false, error: err.message });
  }
});

// POST /api/calculator/cadre (Criterion 5.3 - Faculty Cadre Ratio)
router.post('/cadre', (req, res) => {
  try {
    const { professors, associateProfessors, assistantProfessors, totalRequired } = req.body;
    const result = calc.calculateFacultyCadreRatio(
      parseInt(professors),
      parseInt(associateProfessors),
      parseInt(assistantProfessors),
      parseInt(totalRequired)
    );
    res.json({ success: true, result });
  } catch (err) {
    res.status(400).json({ success: false, error: err.message });
  }
});

// POST /api/calculator/fysfr (Criterion 8.1 - First Year SFR)
router.post('/fysfr', (req, res) => {
  try {
    const { firstYearStudents, firstYearFaculty } = req.body;
    const result = calc.calculateFirstYearSFR(parseInt(firstYearStudents), parseInt(firstYearFaculty));
    res.json({ success: true, result });
  } catch (err) {
    res.status(400).json({ success: false, error: err.message });
  }
});

// POST /api/calculator/retention (Criterion 5.4 - Faculty Retention)
router.post('/retention', (req, res) => {
  try {
    const { facultyRetained, totalBaseYear } = req.body;
    const result = calc.calculateFacultyRetention(parseInt(facultyRetained), parseInt(totalBaseYear));
    res.json({ success: true, result });
  } catch (err) {
    res.status(400).json({ success: false, error: err.message });
  }
});

// POST /api/calculator/research (Criterion 5.6 - Research & IPR)
router.post('/research', (req, res) => {
  try {
    const { scopusPapers, bookChapters, patentsGranted, facultyCount } = req.body;
    const result = calc.calculateResearchPublications(
      parseInt(scopusPapers || 0),
      parseInt(bookChapters || 0),
      parseInt(patentsGranted || 0),
      parseInt(facultyCount)
    );
    res.json({ success: true, result });
  } catch (err) {
    res.status(400).json({ success: false, error: err.message });
  }
});

// POST /api/calculator/continuous-improvement (Criterion 7)
router.post('/continuous-improvement', (req, res) => {
  try {
    const { atrActionsTakenCount, atrClosedCount, academicAuditScore } = req.body;
    const result = calc.calculateContinuousImprovement(
      parseInt(atrActionsTakenCount),
      parseInt(atrClosedCount),
      parseFloat(academicAuditScore)
    );
    res.json({ success: true, result });
  } catch (err) {
    res.status(400).json({ success: false, error: err.message });
  }
});

// POST /api/calculator/mentoring (Criterion 9.1 - Mentoring Ratio)
router.post('/mentoring', (req, res) => {
  try {
    const { totalStudents, totalMentors, counselingSessionsPerSem } = req.body;
    const result = calc.calculateMentoringRatio(
      parseInt(totalStudents),
      parseInt(totalMentors),
      counselingSessionsPerSem ? parseInt(counselingSessionsPerSem) : 2
    );
    res.json({ success: true, result });
  } catch (err) {
    res.status(400).json({ success: false, error: err.message });
  }
});

// POST /api/calculator/criterion4-summary (Criterion 4 3-Year Rolling Evaluation)
router.post('/criterion4-summary', (req, res) => {
  try {
    const { years = [] } = req.body;
    if (!Array.isArray(years) || years.length === 0) {
      return res.status(400).json({ success: false, error: 'Array of academic years data required.' });
    }

    let sumEnrolment = 0;
    let sumSI = 0;
    let sumAPI = 0;
    let sumPlacement = 0;

    const breakdown = years.map((y) => {
      const enrolment = y.intake > 0 ? (y.admitted / y.intake) * 100 : 0;
      const si1 = parseFloat(y.si1) || 0;
      const si2 = parseFloat(y.si2) || 0;
      const si = (0.6 * si1) + (0.4 * si2);
      const api = parseFloat(y.api) || 0;
      const placement = y.graduates > 0 ? (parseFloat(y.placed || 0) / parseFloat(y.graduates)) : 0;

      sumEnrolment += enrolment;
      sumSI += si;
      sumAPI += api;
      sumPlacement += placement;

      return {
        year: y.year,
        enrolmentRatio: Math.round(enrolment * 10) / 10,
        successRateIndex: Math.round(si * 100) / 100,
        apiIndex: api,
        placementIndex: Math.round(placement * 100) / 100,
      };
    });

    const count = years.length;
    const averageEnrolmentRatio = Math.round((sumEnrolment / count) * 10) / 10;
    const averageSuccessRate = Math.round((sumSI / count) * 100) / 100;
    const averageAPI = Math.round((sumAPI / count) * 100) / 100;
    const averagePlacementIndex = Math.round((sumPlacement / count) * 100) / 100;

    // Component Marks out of 100
    const m41 = Math.max(0, Math.min(20, Math.round(((averageEnrolmentRatio - 70) / 30) * 20 * 10) / 10));
    const m42 = Math.min(40, Math.round(averageSuccessRate * 40 * 10) / 10);
    const m43 = Math.min(20, Math.round((averageAPI / 10) * 20 * 10) / 10);
    const m44 = Math.min(20, Math.round(averagePlacementIndex * 20 * 10) / 10);
    const estimatedCriterion4Marks = Math.round((m41 + m42 + m43 + m44) * 10) / 10;

    res.json({
      success: true,
      summary: {
        averageEnrolmentRatio,
        averageSuccessRate,
        averageAPI,
        averagePlacementIndex,
        marksBreakdown: {
          enrolmentMarks: m41,
          successRateMarks: m42,
          academicPerformanceMarks: m43,
          placementMarks: m44,
        },
        estimatedCriterion4Marks,
        breakdown,
      },
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/calculator/criterion5-summary (Criterion 5 3-Year Rolling Evaluation)
router.post('/criterion5-summary', (req, res) => {
  try {
    const { years = [] } = req.body;
    if (!Array.isArray(years) || years.length === 0) {
      return res.status(400).json({ success: false, error: 'Array of academic years data required.' });
    }

    let totalStudents = 0;
    let totalFaculty = 0;
    let sumFQI = 0;
    let sumRetention = 0;

    const breakdown = years.map((y) => {
      const s = parseInt(y.students) || 0;
      const f = parseInt(y.faculty) || 1;
      totalStudents += s;
      totalFaculty += f;

      const fqiRes = calc.calculateFacultyQualificationIndex(parseInt(y.phd || 0), parseInt(y.pg || 0), 0, f);
      sumFQI += fqiRes.value;

      const ret = (parseInt(y.base || 0) > 0) ? (parseInt(y.retained || 0) / parseInt(y.base)) * 100 : 80;
      sumRetention += ret;

      return {
        year: y.year,
        sfr: Math.round((s / f) * 10) / 10,
        fqi: fqiRes.value,
        retentionRate: Math.round(ret * 10) / 10,
      };
    });

    const count = years.length;
    const averageSFR = totalFaculty > 0 ? Math.round((totalStudents / totalFaculty) * 10) / 10 : 15;
    const averageFQI = Math.round((sumFQI / count) * 100) / 100;
    const averageRetentionRate = Math.round((sumRetention / count) * 10) / 10;

    // Component Marks out of 150
    let sfrMarks = 0;
    if (averageSFR <= 15) sfrMarks = 20;
    else if (averageSFR <= 20) sfrMarks = 15;
    else if (averageSFR <= 25) sfrMarks = 10;

    const fqiMarks = Math.min(30, Math.round((averageFQI / 10) * 30 * 10) / 10);
    const cadreMarks = 16; // Standard benchmark default
    const retentionMarks = Math.min(25, Math.round((averageRetentionRate / 100) * 25 * 10) / 10);
    const innovationMarks = 16;
    const researchMarks = 25;

    const estimatedCriterion5Marks = Math.round((sfrMarks + fqiMarks + cadreMarks + retentionMarks + innovationMarks + researchMarks) * 10) / 10;

    res.json({
      success: true,
      summary: {
        averageSFR,
        averageFQI,
        averageRetentionRate,
        marksBreakdown: {
          sfrMarks,
          fqiMarks,
          cadreMarks,
          retentionMarks,
          innovationMarks,
          researchMarks,
        },
        estimatedCriterion5Marks,
        breakdown,
      },
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;
