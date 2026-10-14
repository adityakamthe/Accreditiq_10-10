/**
 * Golden Test Suite for Deterministic NBA Calculators
 * Validates 100% of the 11 NBA GAPC V4.0 calculation engines.
 */

const assert = require('assert');
const {
  calculateCOAttainmentDirect,
  calculatePOAttainmentDirect,
  calculatePOAttainmentOverall,
  calculateEnrolmentRatio,
  calculateSuccessRateWithoutBacklog,
  calculateSuccessRateWithBacklog,
  calculateAcademicPerformanceIndex,
  calculatePlacementIndex,
  calculateStudentFacultyRatio,
  calculateFacultyQualificationIndex,
  calculateFacultyCadreRatio,
  calculateFirstYearSFR,
  calculateFacultyRetention,
  calculateResearchPublications,
  calculateContinuousImprovement,
  calculateMentoringRatio,
} = require('./nbaCalculators');

function runTests() {
  console.log('\n🧪 Running NBA Golden Calculator Tests...\n');

  // Test 1: CO Attainment Direct
  {
    const res = calculateCOAttainmentDirect(2.4, 2.1, 0.8, 0.2);
    assert.strictEqual(res.value, 2.34, 'CO direct should be 2.34');
    assert.ok(res.steps.length >= 3, 'Should produce step trace');
    console.log('✅ Test 1: CO Attainment Direct Passed');
  }

  // Test 2: PO Attainment Direct
  {
    const mappings = [
      { coAttainment: 2.5, mappingLevel: 3 },
      { coAttainment: 2.0, mappingLevel: 2 },
      { coAttainment: 1.8, mappingLevel: 1 },
      { coAttainment: 2.2, mappingLevel: 0 }, // unmapped
    ];
    // Numerator: (2.5*3) + (2.0*2) + (1.8*1) = 7.5 + 4.0 + 1.8 = 13.3
    // Denominator: 3 + 2 + 1 = 6
    // 13.3 / 6 = 2.2166... => 2.22
    const res = calculatePOAttainmentDirect(mappings);
    assert.strictEqual(res.value, 2.22, 'PO direct should be 2.22');
    console.log('✅ Test 2: PO Attainment Direct Passed');
  }

  // Test 3: PO Attainment Overall
  {
    const res = calculatePOAttainmentOverall(2.22, 2.40, 0.8, 0.2);
    // (2.22 * 0.8) + (2.40 * 0.2) = 1.776 + 0.48 = 2.256 => 2.26
    assert.strictEqual(res.value, 2.26, 'Overall PO should be 2.26');
    console.log('✅ Test 3: PO Attainment Overall Passed');
  }

  // Test 4: Enrolment Ratio
  {
    const res = calculateEnrolmentRatio(56, 60);
    // 56 / 60 * 100 = 93.33%
    assert.strictEqual(res.value, 93.33);
    assert.strictEqual(res.marks, 20); // >= 90% gives 20 marks
    console.log('✅ Test 4: Enrolment Ratio Passed');
  }

  // Test 5: Success Rate Without Backlog
  {
    const res = calculateSuccessRateWithoutBacklog(36, 60);
    // 36 / 60 * 100 = 60.00%
    assert.strictEqual(res.value, 60);
    assert.strictEqual(res.marks, 15); // (60/100)*25 = 15
    console.log('✅ Test 5: Success Rate Without Backlog Passed');
  }

  // Test 6: Success Rate With Backlog
  {
    const res = calculateSuccessRateWithBacklog(12, 60);
    // 12 / 60 * 100 = 20.00%
    assert.strictEqual(res.value, 20);
    assert.strictEqual(res.marks, 3); // (20/100)*15 = 3
    console.log('✅ Test 6: Success Rate With Backlog Passed');
  }

  // Test 7: Academic Performance Index (API)
  {
    const cgpAs = [8.2, 7.5, 9.1, 6.8, 8.4];
    // Sum = 40, Avg = 8.0
    const res = calculateAcademicPerformanceIndex(cgpAs);
    assert.strictEqual(res.value, 8.0);
    assert.strictEqual(res.marks, 12); // (8.0/10)*15 = 12
    console.log('✅ Test 7: API Index Passed');
  }

  // Test 8: Placement Index
  {
    const res = calculatePlacementIndex(42, 6, 2, 60);
    // Total successful: 50. 50/60*100 = 83.33%
    assert.strictEqual(res.value, 83.33);
    assert.strictEqual(res.marks, 25); // (83.33/100)*30 = 25
    console.log('✅ Test 8: Placement Index Passed');
  }

  // Test 9: Student-Faculty Ratio (SFR)
  {
    const res = calculateStudentFacultyRatio(360, 24);
    // SFR = 360 / 24 = 15.0 => Full 20 marks
    assert.strictEqual(res.value, 15);
    assert.strictEqual(res.marks, 20);
    console.log('✅ Test 9: SFR Passed');
  }

  // Test 10: Faculty Qualification Index (FQI)
  {
    // 4 PhDs, 16 PGs, 0 UGs, required 20
    // Score = 2.5 * (4*10 + 16*6 + 0) / 20 = 2.5 * (40 + 96) / 20 = 2.5 * 136 / 20 = 17.0
    const res = calculateFacultyQualificationIndex(4, 16, 0, 20);
    assert.strictEqual(res.value, 17);
    console.log('✅ Test 10: FQI Passed');
  }

  // Test 11: Cadre Ratio
  {
    // Required 1:2:6 for 18 faculty => Prof: 2, Assoc: 4, Asst: 12
    // If actual is 2 Profs, 4 Assoc, 12 Asst => full marks 20
    const res = calculateFacultyCadreRatio(2, 4, 12, 18);
    assert.strictEqual(res.value, 20);
    console.log('✅ Test 11: Faculty Cadre Ratio Passed');
  }

  // Test 12: First Year SFR (Criterion 8.1)
  {
    const resFull = calculateFirstYearSFR(120, 6);
    assert.strictEqual(resFull.value, 20);
    assert.strictEqual(resFull.marks, 5);

    const resPartial = calculateFirstYearSFR(132, 6);
    assert.strictEqual(resPartial.value, 22);
    assert.strictEqual(resPartial.marks, 3);

    const resZero = calculateFirstYearSFR(180, 6);
    assert.strictEqual(resZero.value, 30);
    assert.strictEqual(resZero.marks, 0);
    console.log('✅ Test 12: First Year SFR Passed (boundary & edge cases verified)');
  }

  // Test 13: Faculty Retention (Criterion 5.4)
  {
    const res90 = calculateFacultyRetention(18, 20);
    assert.strictEqual(res90.value, 90);
    assert.strictEqual(res90.marks, 25);

    const res60 = calculateFacultyRetention(12, 20);
    assert.strictEqual(res60.value, 60);
    assert.strictEqual(res60.marks, 15);
    console.log('✅ Test 13: Faculty Retention Passed');
  }

  // Test 14: Research Publications & IPR (Criterion 5.6)
  {
    // 10 faculty: 15 Scopus papers, 5 chapters, 2 patents
    // Points = 15*5 + 5*3 + 2*10 = 75 + 15 + 20 = 110. Index = 11.0. Marks = min(75, 11*15) = 75.
    const res = calculateResearchPublications(15, 5, 2, 10);
    assert.strictEqual(res.marks, 75);
    console.log('✅ Test 14: Research Publications & IPR Passed');
  }

  // Test 15: Continuous Improvement & ATR Closing Loop (Criterion 7)
  {
    const res = calculateContinuousImprovement(10, 9, 85);
    // Closure: 90% -> 27 marks. Audit: 85% -> 17 marks. Total = 44 marks.
    assert.strictEqual(res.atrMarks, 27);
    assert.strictEqual(res.auditMarks, 17);
    assert.strictEqual(res.value, 44);
    console.log('✅ Test 15: Continuous Improvement Passed');
  }

  // Test 16: Student Mentoring (Criterion 9.1)
  {
    const resFull = calculateMentoringRatio(240, 12, 2);
    assert.strictEqual(resFull.value, 15);

    const resPartial = calculateMentoringRatio(250, 10, 2);
    assert.strictEqual(resPartial.value, 10);
    console.log('✅ Test 16: Student Mentoring Passed');
  }

  console.log('\n🎉 ALL 16 NBA GAPC V4.0 CALCULATORS PASSED GOLDEN VERIFICATION!\n');
}

runTests();
