/**
 * AccreditIQ — Deterministic NBA GAPC V4.0 Calculators
 * 
 * Invariant: "Math is Code, Language is Model"
 * Every calculator returns an object:
 * {
 *   value: number,       // Rounded numerical result
 *   rawValue: number,    // Exact unrounded result
 *   steps: string[],     // Step-by-step mathematical trace for "Show Calculation" UI
 *   warnings: string[]   // Potential accreditation risks (e.g., cadre skew, low SFR)
 * }
 */

/**
 * 1. Direct CO Attainment
 * Computes course outcome attainment combining internal continuous assessment and end-sem external exam.
 * Standard NBA weights: default 80% Internal / 20% External or 70/30 depending on university.
 */
function calculateCOAttainmentDirect(internalScore, externalScore, weightInternal = 0.8, weightExternal = 0.2) {
  const steps = [];
  const warnings = [];

  if (Math.abs(weightInternal + weightExternal - 1.0) > 0.001) {
    warnings.push(`Weights must sum to 1.0 (got internal=${weightInternal}, external=${weightExternal})`);
  }

  const internalContrib = internalScore * weightInternal;
  const externalContrib = externalScore * weightExternal;
  const rawValue = internalContrib + externalContrib;
  const value = Math.round(rawValue * 100) / 100;

  steps.push(`Internal Assessment Attainment: ${internalScore} × ${weightInternal * 100}% = ${internalContrib.toFixed(3)}`);
  steps.push(`External University Attainment: ${externalScore} × ${weightExternal * 100}% = ${externalContrib.toFixed(3)}`);
  steps.push(`Total Direct CO Attainment: ${internalContrib.toFixed(3)} + ${externalContrib.toFixed(3)} = ${value}`);

  if (value < 1.8) {
    warnings.push(`CO Attainment (${value}) is below the standard minimum target of 1.8/3.0.`);
  }

  return { value, rawValue, steps, warnings };
}

/**
 * 2. Direct PO Attainment from CO-PO Articulation Matrix
 * PO_j = Sum(CO_i * MappingLevel_ij) / Sum(MappingLevel_ij)
 * @param {Array<{coAttainment: number, mappingLevel: number}>} mappings
 */
function calculatePOAttainmentDirect(mappings) {
  const steps = [];
  const warnings = [];

  let weightedSum = 0;
  let totalWeights = 0;

  mappings.forEach((m, idx) => {
    if (m.mappingLevel > 0) {
      const contrib = m.coAttainment * m.mappingLevel;
      weightedSum += contrib;
      totalWeights += m.mappingLevel;
      steps.push(`CO${idx + 1}: Attainment ${m.coAttainment} × Level ${m.mappingLevel} = ${contrib.toFixed(3)}`);
    } else {
      steps.push(`CO${idx + 1}: Not mapped to this PO (Level 0)`);
    }
  });

  if (totalWeights === 0) {
    warnings.push('No Course Outcomes are mapped to this Program Outcome (total weight = 0).');
    return { value: 0, rawValue: 0, steps, warnings };
  }

  const rawValue = weightedSum / totalWeights;
  const value = Math.round(rawValue * 100) / 100;

  steps.push(`Numerator (Sum of Weighted Attainments): ${weightedSum.toFixed(3)}`);
  steps.push(`Denominator (Sum of Mapping Levels): ${totalWeights}`);
  steps.push(`Direct PO Attainment = ${weightedSum.toFixed(3)} / ${totalWeights} = ${value}`);

  return { value, rawValue, steps, warnings };
}

/**
 * 3. Overall PO Attainment
 * Overall PO = 80% Direct PO Attainment + 20% Indirect PO Attainment (Surveys)
 */
function calculatePOAttainmentOverall(directPO, indirectPO, weightDirect = 0.8, weightIndirect = 0.2) {
  const steps = [];
  const warnings = [];

  const directContrib = directPO * weightDirect;
  const indirectContrib = indirectPO * weightIndirect;
  const rawValue = directContrib + indirectContrib;
  const value = Math.round(rawValue * 100) / 100;

  steps.push(`Direct Assessment Contribution: ${directPO} × ${weightDirect * 100}% = ${directContrib.toFixed(3)}`);
  steps.push(`Indirect Survey Contribution: ${indirectPO} × ${weightIndirect * 100}% = ${indirectContrib.toFixed(3)}`);
  steps.push(`Overall PO Attainment = ${directContrib.toFixed(3)} + ${indirectContrib.toFixed(3)} = ${value}`);

  if (value < 2.0) {
    warnings.push(`Overall PO Attainment (${value}) is below target threshold 2.0/3.0. Action Taken Report (ATR) required.`);
  }

  return { value, rawValue, steps, warnings };
}

/**
 * 4. Enrolment Ratio (Criterion 4.1)
 * Enrolment Ratio = (Total Admitted Students / Sanctioned Intake) * 100
 */
function calculateEnrolmentRatio(admittedStudents, sanctionedIntake) {
  const steps = [];
  const warnings = [];

  if (sanctionedIntake <= 0) {
    throw new Error('Sanctioned intake must be greater than zero');
  }

  const rawValue = (admittedStudents / sanctionedIntake) * 100;
  const value = Math.round(rawValue * 100) / 100;

  steps.push(`Admitted Students: ${admittedStudents}`);
  steps.push(`Sanctioned Intake: ${sanctionedIntake}`);
  steps.push(`Enrolment Ratio = (${admittedStudents} / ${sanctionedIntake}) × 100 = ${value}%`);

  let marks = 0;
  if (value >= 90) marks = 20;
  else if (value >= 80) marks = 18;
  else if (value >= 70) marks = 16;
  else if (value >= 60) marks = 14;
  else {
    marks = 0;
    warnings.push(`Enrolment ratio ${value}% is below 60%; NBA awards 0 marks for this category.`);
  }

  steps.push(`Awarded Marks (out of 20): ${marks}`);
  return { value, rawValue, marks, steps, warnings };
}

/**
 * 5. Success Rate Without Backlog in Stipulated Time (Criterion 4.2.1)
 * Success Rate = (Graduated without backlogs / Total Admitted including lateral entry) * 100
 */
function calculateSuccessRateWithoutBacklog(graduatedWithoutBacklog, totalAdmitted) {
  const steps = [];
  const warnings = [];

  if (totalAdmitted <= 0) throw new Error('Total admitted must be greater than zero');

  const rawValue = (graduatedWithoutBacklog / totalAdmitted) * 100;
  const value = Math.round(rawValue * 100) / 100;

  steps.push(`Students graduated without backlog in 4 years: ${graduatedWithoutBacklog}`);
  steps.push(`Total students admitted in cohort: ${totalAdmitted}`);
  steps.push(`Success Rate Without Backlog = (${graduatedWithoutBacklog} / ${totalAdmitted}) × 100 = ${value}%`);

  // Max marks: 25 for Tier-II UG
  const marks = Math.min(25, Math.round((value / 100) * 25 * 100) / 100);
  steps.push(`Estimated NBA Marks (out of 25) = ${marks}`);

  if (value < 40) {
    warnings.push(`Low graduation rate without backlog (${value}%). At least 50% recommended.`);
  }

  return { value, rawValue, marks, steps, warnings };
}

/**
 * 6. Success Rate With Backlog in Stipulated Time (Criterion 4.2.2)
 * Success Rate = (Graduated with backlogs / Total Admitted) * 100
 */
function calculateSuccessRateWithBacklog(graduatedWithBacklog, totalAdmitted) {
  const steps = [];
  const warnings = [];

  if (totalAdmitted <= 0) throw new Error('Total admitted must be greater than zero');

  const rawValue = (graduatedWithBacklog / totalAdmitted) * 100;
  const value = Math.round(rawValue * 100) / 100;

  steps.push(`Students graduated with backlogs: ${graduatedWithBacklog}`);
  steps.push(`Total admitted: ${totalAdmitted}`);
  steps.push(`Success Rate With Backlog = (${graduatedWithBacklog} / ${totalAdmitted}) × 100 = ${value}%`);

  // Max marks: 15 for Tier-II UG
  const marks = Math.min(15, Math.round((value / 100) * 15 * 100) / 100);
  steps.push(`Estimated NBA Marks (out of 15) = ${marks}`);

  return { value, rawValue, marks, steps, warnings };
}

/**
 * 7. Academic Performance Index - API (Criterion 4.3)
 * API = Mean CGPA of graduates (or percentage converted to 10-point scale)
 */
function calculateAcademicPerformanceIndex(studentCGPAs) {
  const steps = [];
  const warnings = [];

  if (!studentCGPAs || studentCGPAs.length === 0) {
    throw new Error('Student CGPA array cannot be empty');
  }

  const sum = studentCGPAs.reduce((acc, score) => acc + score, 0);
  const rawValue = sum / studentCGPAs.length;
  const value = Math.round(rawValue * 100) / 100;

  steps.push(`Total Graduating Students Analyzed: ${studentCGPAs.length}`);
  steps.push(`Sum of CGPAs: ${sum.toFixed(2)}`);
  steps.push(`Academic Performance Index (API) = ${sum.toFixed(2)} / ${studentCGPAs.length} = ${value} / 10.0`);

  // Max marks: 10 or 15 in Criterion 4.3
  const marks = Math.round((value / 10.0) * 15 * 100) / 100;
  steps.push(`Estimated Criterion 4.3 Marks (out of 15) = ${marks}`);

  return { value, rawValue, marks, steps, warnings };
}

/**
 * 8. Placement and Higher Studies Index (Criterion 4.4)
 * Index = ((Placed + Higher Studies + Entrepreneurs) / Total Eligible/Admitted) * 100
 */
function calculatePlacementIndex(placedCount, higherStudiesCount, entrepreneursCount, totalGraduates) {
  const steps = [];
  const warnings = [];

  if (totalGraduates <= 0) throw new Error('Total graduates must be greater than zero');

  const successfulStudents = placedCount + higherStudiesCount + entrepreneursCount;
  const rawValue = (successfulStudents / totalGraduates) * 100;
  const value = Math.round(rawValue * 100) / 100;

  steps.push(`Campus Placements: ${placedCount}`);
  steps.push(`Higher Studies Admissions: ${higherStudiesCount}`);
  steps.push(`Entrepreneurs: ${entrepreneursCount}`);
  steps.push(`Total Successful Graduates: ${successfulStudents}`);
  steps.push(`Placement Index = (${successfulStudents} / ${totalGraduates}) × 100 = ${value}%`);

  // Tier-II Criterion 4.4 is typically 30 or 40 marks
  const marks = Math.min(30, Math.round((value / 100) * 30 * 100) / 100);
  steps.push(`Estimated Criterion 4.4 Marks (out of 30) = ${marks}`);

  if (value < 60) {
    warnings.push(`Placement index (${value}%) is below the desirable NBA benchmark of 70%.`);
  }

  return { value, rawValue, marks, steps, warnings };
}

/**
 * 9. Student-Faculty Ratio - SFR (Criterion 5.1)
 * SFR = (S1 + S2 + S3) / (F1 + F2 + F3)
 * Target: <= 15:1 for full marks (20 marks), <= 20:1 for partial marks.
 */
function calculateStudentFacultyRatio(totalStudents3Years, totalFaculty3Years) {
  const steps = [];
  const warnings = [];

  if (totalFaculty3Years <= 0) throw new Error('Total faculty count must be greater than zero');

  const rawValue = totalStudents3Years / totalFaculty3Years;
  const value = Math.round(rawValue * 100) / 100;

  steps.push(`Total Students over 3 Assessment Years (UG): ${totalStudents3Years}`);
  steps.push(`Total Regular Faculty over 3 Assessment Years: ${totalFaculty3Years}`);
  steps.push(`SFR = ${totalStudents3Years} / ${totalFaculty3Years} = ${value} : 1`);

  let marks = 0;
  if (value <= 15) {
    marks = 20;
    steps.push('SFR <= 15: Full 20 marks awarded.');
  } else if (value <= 20) {
    marks = Math.round((20 - (value - 15) * 2) * 100) / 100;
    steps.push(`SFR between 15 and 20: Partial marks awarded = ${marks} / 20`);
    warnings.push(`SFR is ${value}:1 (exceeds 15:1 target).`);
  } else {
    marks = 0;
    steps.push('SFR > 20: 0 marks awarded.');
    warnings.push(`CRITICAL: SFR is ${value}:1 (> 20:1). NBA requires SFR <= 20:1 to qualify.`);
  }

  return { value, rawValue, marks, steps, warnings };
}

/**
 * 10. Faculty Qualification Index - FQI (Criterion 5.2)
 * FQI = 2.5 * (10X + 6Y + 4Z) / F
 * X = Faculty with Ph.D., Y = Post Graduate, Z = Under Graduate, F = Required Faculty count
 */
function calculateFacultyQualificationIndex(phdCount, pgCount, ugCount, totalFacultyRequired) {
  const steps = [];
  const warnings = [];

  if (totalFacultyRequired <= 0) throw new Error('Total faculty required must be greater than zero');

  const weightedSum = (10 * phdCount) + (6 * pgCount) + (4 * ugCount);
  const rawValue = (2.5 * weightedSum) / totalFacultyRequired;
  const value = Math.min(20, Math.round(rawValue * 100) / 100);

  steps.push(`Ph.D. Faculty (X): ${phdCount} × 10 = ${phdCount * 10}`);
  steps.push(`Post-Graduate Faculty (Y): ${pgCount} × 6 = ${pgCount * 6}`);
  steps.push(`Under-Graduate Faculty (Z): ${ugCount} × 4 = ${ugCount * 4}`);
  steps.push(`Total Weighted Score: ${weightedSum}`);
  steps.push(`FQI = 2.5 × (${weightedSum}) / ${totalFacultyRequired} = ${value} (max 20 marks)`);

  if (phdCount === 0) {
    warnings.push('Zero Ph.D. holders in the department. Severely impacts Criterion 5.2 score.');
  }

  return { value, rawValue, marks: value, steps, warnings };
}

/**
 * 11. Faculty Cadre Ratio (Criterion 5.3)
 * Target Cadre Ratio = 1 Professor : 2 Associate Professors : 6 Assistant Professors
 */
function calculateFacultyCadreRatio(professors, associateProfessors, assistantProfessors, totalRequired) {
  const steps = [];
  const warnings = [];

  // Required proportions for 1:2:6 ratio
  const reqProf = Math.round((1 / 9) * totalRequired * 100) / 100;
  const reqAssoc = Math.round((2 / 9) * totalRequired * 100) / 100;
  const reqAsst = Math.round((6 / 9) * totalRequired * 100) / 100;

  steps.push(`Actual Cadre: Professors=${professors}, Associate=${associateProfessors}, Assistant=${assistantProfessors}`);
  steps.push(`Required Cadre (1:2:6 for ${totalRequired} faculty): Professors ≥ ${reqProf}, Associate ≥ ${reqAssoc}, Assistant ≥ ${reqAsst}`);

  // NBA scoring components (max 20 marks)
  let profMarks = (professors / reqProf) * 8;
  if (profMarks > 8) profMarks = 8;

  let assocMarks = (associateProfessors / reqAssoc) * 6;
  if (assocMarks > 6) assocMarks = 6;

  let asstMarks = (assistantProfessors / reqAsst) * 6;
  if (asstMarks > 6) asstMarks = 6;

  const totalMarks = Math.min(20, Math.round((profMarks + assocMarks + asstMarks) * 100) / 100);

  steps.push(`Professor Component Score: ${profMarks.toFixed(2)} / 8.0`);
  steps.push(`Associate Professor Component Score: ${assocMarks.toFixed(2)} / 6.0`);
  steps.push(`Assistant Professor Component Score: ${asstMarks.toFixed(2)} / 6.0`);
  steps.push(`Total Cadre Ratio Marks: ${totalMarks} / 20.0`);

  if (professors < 1) {
    warnings.push('Department lacks a dedicated Professor cadre member. May attract an NBA deficiency.');
  }

  return { value: totalMarks, marks: totalMarks, steps, warnings };
}

/**
 * 12. First Year Student-Faculty Ratio - FYSFR (Criterion 8.1)
 * FYSFR = S / F
 * Full 5 marks for SFR <= 20:1; partial down to 25:1; 0 marks if > 25:1.
 */
function calculateFirstYearSFR(firstYearStudents, firstYearFaculty) {
  const steps = [];
  const warnings = [];

  if (firstYearFaculty <= 0) throw new Error('First year faculty count must be greater than zero');

  const rawValue = firstYearStudents / firstYearFaculty;
  const value = Math.round(rawValue * 100) / 100;

  steps.push(`First Year Students (Intake): ${firstYearStudents}`);
  steps.push(`First Year Teaching Faculty: ${firstYearFaculty}`);
  steps.push(`FYSFR = ${firstYearStudents} / ${firstYearFaculty} = ${value} : 1`);

  let marks = 0;
  if (value <= 20) {
    marks = 5;
    steps.push('FYSFR <= 20: Full 5.0 marks awarded.');
  } else if (value <= 25) {
    marks = Math.round((5 - (value - 20) * 1.0) * 100) / 100;
    steps.push(`FYSFR between 20 and 25: Partial marks = ${marks} / 5.0`);
    warnings.push(`FYSFR is ${value}:1 (exceeds 20:1 ideal ratio).`);
  } else {
    marks = 0;
    steps.push('FYSFR > 25: 0 marks awarded.');
    warnings.push(`CRITICAL: First Year SFR (${value}:1) exceeds 25:1 limit.`);
  }

  return { value, rawValue, marks, steps, warnings };
}

/**
 * 13. Faculty Retention Ratio (Criterion 5.4)
 * Retention = (Faculty Retained over 3 assessment years / Faculty in base year) * 100
 * Max 25 marks.
 */
function calculateFacultyRetention(facultyRetained, totalBaseYear) {
  const steps = [];
  const warnings = [];

  if (totalBaseYear <= 0) throw new Error('Total base year faculty must be greater than zero');

  const rawValue = (facultyRetained / totalBaseYear) * 100;
  const value = Math.min(100, Math.round(rawValue * 100) / 100);

  steps.push(`Faculty Retained for 3+ years: ${facultyRetained}`);
  steps.push(`Faculty in Base Year: ${totalBaseYear}`);
  steps.push(`Faculty Retention Rate = (${facultyRetained} / ${totalBaseYear}) × 100 = ${value}%`);

  let marks = 0;
  if (value >= 90) marks = 25;
  else if (value >= 75) marks = 20;
  else if (value >= 60) marks = 15;
  else if (value >= 50) marks = 10;
  else {
    marks = 0;
    warnings.push(`Faculty retention (${value}%) is below 50%. Serious institutional stability concern.`);
  }

  steps.push(`Awarded Retention Marks (out of 25) = ${marks}`);
  return { value, rawValue, marks, steps, warnings };
}

/**
 * 14. Faculty Research Publications & IPR (Criterion 5.6)
 * Points = (Scopus*5 + BookChapters*3 + Patents*10) / TotalFaculty
 * Max 75 marks.
 */
function calculateResearchPublications(scopusPapers, bookChapters, patentsGranted, facultyCount) {
  const steps = [];
  const warnings = [];

  if (facultyCount <= 0) throw new Error('Faculty count must be greater than zero');

  const scopusPoints = scopusPapers * 5;
  const chapterPoints = bookChapters * 3;
  const patentPoints = patentsGranted * 10;
  const totalPoints = scopusPoints + chapterPoints + patentPoints;
  const rawIndex = totalPoints / facultyCount;
  const marks = Math.min(75, Math.round(rawIndex * 15 * 100) / 100);

  steps.push(`Scopus / SCI Papers: ${scopusPapers} × 5 = ${scopusPoints} pts`);
  steps.push(`Book Chapters / Monographs: ${bookChapters} × 3 = ${chapterPoints} pts`);
  steps.push(`Patents Granted: ${patentsGranted} × 10 = ${patentPoints} pts`);
  steps.push(`Total Research Output Points: ${totalPoints} across ${facultyCount} faculty members`);
  steps.push(`Research Productivity Index = ${totalPoints} / ${facultyCount} = ${rawIndex.toFixed(2)}`);
  steps.push(`Awarded Criterion 5.6 Marks (out of 75) = ${marks}`);

  if (scopusPapers < facultyCount) {
    warnings.push(`Average Scopus publications per faculty (${(scopusPapers / facultyCount).toFixed(2)}) is below 1.0.`);
  }

  return { value: marks, marks, rawValue: rawIndex, steps, warnings };
}

/**
 * 15. Continuous Improvement & ATR Closing Loop (Criterion 7)
 * Evaluates Action Taken Reports (ATRs) and internal/external academic audit scores.
 * Max 50 marks (C7.1: 30 marks ATR, C7.2: 20 marks Audit).
 */
function calculateContinuousImprovement(atrActionsTakenCount, atrClosedCount, academicAuditScore) {
  const steps = [];
  const warnings = [];

  if (atrActionsTakenCount <= 0) throw new Error('ATR actions taken count must be greater than zero');

  const closureRate = Math.min(100, (atrClosedCount / atrActionsTakenCount) * 100);
  const atrMarks = Math.min(30, Math.round((closureRate / 100) * 30 * 100) / 100);
  const auditMarks = Math.min(20, Math.round((Math.min(100, academicAuditScore) / 100) * 20 * 100) / 100);
  const totalMarks = Math.min(50, Math.round((atrMarks + auditMarks) * 100) / 100);

  steps.push(`ATR Actions Defined: ${atrActionsTakenCount}, Successfully Closed: ${atrClosedCount}`);
  steps.push(`ATR Closure Compliance: ${closureRate.toFixed(1)}% -> ${atrMarks} / 30 marks`);
  steps.push(`Academic Audit Compliance: ${academicAuditScore}% -> ${auditMarks} / 20 marks`);
  steps.push(`Total Criterion 7 Continuous Improvement Marks = ${atrMarks} + ${auditMarks} = ${totalMarks} / 50`);

  if (closureRate < 70) {
    warnings.push(`ATR closure rate (${closureRate.toFixed(1)}%) is under 70%. NBA expects closing of all loop items.`);
  }

  return { value: totalMarks, marks: totalMarks, atrMarks, auditMarks, steps, warnings };
}

/**
 * 16. Student Mentoring & Support Index (Criterion 9.1)
 * Ratio = Total Students / Mentors
 * Max 15 marks.
 */
function calculateMentoringRatio(totalStudents, totalMentors, counselingSessionsPerSem = 2) {
  const steps = [];
  const warnings = [];

  if (totalMentors <= 0) throw new Error('Total mentors must be greater than zero');

  const rawValue = totalStudents / totalMentors;
  const value = Math.round(rawValue * 100) / 100;

  steps.push(`Total Enrolled Students: ${totalStudents}`);
  steps.push(`Active Faculty Mentors: ${totalMentors}`);
  steps.push(`Student-Mentor Ratio = ${totalStudents} / ${totalMentors} = ${value} : 1`);
  steps.push(`Counseling Sessions per Semester: ${counselingSessionsPerSem}`);

  let marks = 0;
  if (value <= 20 && counselingSessionsPerSem >= 2) {
    marks = 15;
    steps.push('Mentor ratio <= 20:1 with 2+ sessions: Full 15 marks.');
  } else if (value <= 30) {
    marks = 10;
    steps.push('Mentor ratio between 20 and 30: 10 marks awarded.');
    warnings.push(`Mentoring ratio is ${value}:1 (recommended <= 20:1).`);
  } else {
    marks = 5;
    steps.push('Mentor ratio > 30: 5 marks awarded.');
    warnings.push(`High mentor load (${value}:1).`);
  }

  return { value: marks, marks, ratio: value, steps, warnings };
}

module.exports = {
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
};
