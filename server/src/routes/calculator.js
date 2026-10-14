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

module.exports = router;
