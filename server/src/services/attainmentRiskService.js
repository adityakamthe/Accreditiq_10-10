/**
 * AccreditIQ — Early-Warning Student Attainment Risk Service (OUT-09, ML-6)
 *
 * Implements Continuous & Formative Assessment Risk Forecasting:
 * 1. Multi-tier student risk stratification (High Risk, Moderate Risk, On Track)
 * 2. Vulnerable Course Outcome (CO) detection (< 60% cohort attainment threshold)
 * 3. Summative CO attainment forecasting
 * 4. Automated pedagogical remediation action item generator
 * 5. Program-wide early warning oversight
 */

'use strict';

const pool = require('../db/pool');
const { decryptPII } = require('./authCrypto');

/**
 * Evaluates student attainment risk and cohort vulnerability for a course
 */
async function computeCourseAttainmentRisk({ tenantId, courseId, targetThreshold = 60 }) {
  if (!tenantId || !courseId) {
    throw new Error('tenantId and courseId are required.');
  }

  // 1. Fetch Course Details
  const cRes = await pool.academic.query(`
    SELECT id, code, title, semester, academic_year
    FROM courses
    WHERE id = $1 AND tenant_id = $2
  `, [courseId, tenantId]);

  if (cRes.rows.length === 0) {
    throw new Error('Course not found.');
  }
  const course = cRes.rows[0];

  // 2. Fetch Course Outcomes
  const coRes = await pool.academic.query(`
    SELECT id, co_number, statement, bloom_level
    FROM course_outcomes
    WHERE course_id = $1 AND tenant_id = $2
    ORDER BY co_number ASC
  `, [courseId, tenantId]);

  const courseOutcomes = coRes.rows;

  // 3. Fetch Student Assessments
  const saRes = await pool.academic.query(`
    SELECT id, score, max_score, attainment_percentage, encrypted_student_pii, exam_type
    FROM student_assessments
    WHERE course_id = $1 AND tenant_id = $2
  `, [courseId, tenantId]);

  if (saRes.rows.length === 0) {
    return {
      course,
      totalStudents: 0,
      riskBreakdown: { highRiskCount: 0, moderateRiskCount: 0, onTrackCount: 0 },
      students: [],
      vulnerableCOs: [],
      remediationPlan: [],
    };
  }

  // Aggregate by student rollNo
  const studentMap = {};
  const coCohortTracker = {};
  for (const co of courseOutcomes) {
    coCohortTracker[co.co_number] = { assessedCount: 0, attainedCount: 0, statement: co.statement, bloomLevel: co.bloom_level };
  }

  for (const row of saRes.rows) {
    let pii = null;
    try {
      if (row.encrypted_student_pii) {
        pii = JSON.parse(decryptPII(row.encrypted_student_pii));
      }
    } catch (e) {
      console.warn('Could not decrypt PII for assessment:', row.id);
    }

    const rollNo = pii?.rollNo || row.id.substring(0, 8);
    const name = pii?.name || `Student ${rollNo}`;

    if (!studentMap[rollNo]) {
      studentMap[rollNo] = {
        rollNo,
        name,
        totalScore: 0,
        totalMaxScore: 0,
        coPerformance: {},
        failedCOs: [],
      };
    }

    const st = studentMap[rollNo];
    st.totalScore += parseFloat(row.score) || 0;
    st.totalMaxScore += parseFloat(row.max_score) || 0;

    // Process detailed CO performance if available
    if (pii && pii.coScores) {
      for (const [coNum, coData] of Object.entries(pii.coScores)) {
        if (!st.coPerformance[coNum]) {
          st.coPerformance[coNum] = { score: 0, maxScore: 0 };
        }
        st.coPerformance[coNum].score += coData.score;
        st.coPerformance[coNum].maxScore += coData.maxScore;
      }
    }
  }

  const studentsList = [];
  let highRiskCount = 0;
  let moderateRiskCount = 0;
  let onTrackCount = 0;

  for (const st of Object.values(studentMap)) {
    const overallPct = st.totalMaxScore > 0 ? (st.totalScore / st.totalMaxScore) * 100 : 0;
    st.overallPercentage = Math.round(overallPct * 10) / 10;

    // Check failed COs
    for (const [coNum, coData] of Object.entries(st.coPerformance)) {
      const coPct = coData.maxScore > 0 ? (coData.score / coData.maxScore) * 100 : 0;
      const passed = coPct >= targetThreshold;

      if (coCohortTracker[coNum]) {
        coCohortTracker[coNum].assessedCount += 1;
        if (passed) {
          coCohortTracker[coNum].attainedCount += 1;
        }
      }

      if (!passed) {
        st.failedCOs.push({ coNum, percentage: Math.round(coPct * 10) / 10 });
      }
    }

    // Risk Stratification
    if (st.overallPercentage < 45 || st.failedCOs.length >= 3) {
      st.riskLevel = 'high';
      highRiskCount++;
    } else if (
      (st.overallPercentage >= 45 && st.overallPercentage < targetThreshold) ||
      (st.failedCOs.length >= 1 && st.failedCOs.length <= 2)
    ) {
      st.riskLevel = 'moderate';
      moderateRiskCount++;
    } else {
      st.riskLevel = 'on_track';
      onTrackCount++;
    }

    studentsList.push(st);
  }

  // Detect Vulnerable COs
  const vulnerableCOs = [];
  const remediationPlan = [];

  for (const [coNum, data] of Object.entries(coCohortTracker)) {
    if (data.assessedCount > 0) {
      const attainmentPct = Math.round((data.attainedCount / data.assessedCount) * 1000) / 10;
      if (attainmentPct < targetThreshold) {
        const severity = attainmentPct < 40 ? 'High' : 'Moderate';
        vulnerableCOs.push({
          coNumber: coNum,
          statement: data.statement,
          bloomLevel: data.bloomLevel,
          attainmentPercentage: attainmentPct,
          attainedCount: data.attainedCount,
          totalAssessed: data.assessedCount,
          severity,
        });

        remediationPlan.push({
          coNumber: coNum,
          priority: severity,
          action: `Schedule ${severity === 'High' ? 2 : 1} targeted remedial tutorial session(s) on "${data.statement}". Provide focused practice worksheets and peer study mentoring.`,
          targetStudentsCount: data.assessedCount - data.attainedCount,
        });
      }
    }
  }

  // Projected Summative Risk
  let projectedRisk = 'Low';
  if (highRiskCount >= studentsList.length * 0.25 || vulnerableCOs.length >= 2) {
    projectedRisk = 'High';
  } else if (moderateRiskCount >= studentsList.length * 0.3 || vulnerableCOs.length === 1) {
    projectedRisk = 'Moderate';
  }

  return {
    course,
    totalStudents: studentsList.length,
    riskBreakdown: {
      highRiskCount,
      moderateRiskCount,
      onTrackCount,
      highRiskPercentage: studentsList.length > 0 ? Math.round((highRiskCount / studentsList.length) * 1000) / 10 : 0,
      moderateRiskPercentage: studentsList.length > 0 ? Math.round((moderateRiskCount / studentsList.length) * 1000) / 10 : 0,
      onTrackPercentage: studentsList.length > 0 ? Math.round((onTrackCount / studentsList.length) * 1000) / 10 : 0,
    },
    projectedSummativeRisk: projectedRisk,
    students: studentsList,
    vulnerableCOs,
    remediationPlan,
  };
}

/**
 * Computes early warning summary across all courses in a program
 */
async function computeProgramEarlyWarningSummary({ tenantId, programId, targetThreshold = 60 }) {
  if (!tenantId || !programId) {
    throw new Error('tenantId and programId are required.');
  }

  const cRes = await pool.academic.query(`
    SELECT id, code, title, semester
    FROM courses
    WHERE program_id = $1 AND tenant_id = $2
    ORDER BY semester ASC, code ASC
  `, [programId, tenantId]);

  const courseRisks = [];
  let totalHighRiskStudents = 0;
  let totalVulnerableCOs = 0;

  for (const c of cRes.rows) {
    const risk = await computeCourseAttainmentRisk({
      tenantId,
      courseId: c.id,
      targetThreshold,
    });

    totalHighRiskStudents += risk.riskBreakdown.highRiskCount;
    totalVulnerableCOs += risk.vulnerableCOs.length;

    courseRisks.push({
      courseId: c.id,
      code: c.code,
      title: c.title,
      semester: c.semester,
      totalStudents: risk.totalStudents,
      riskBreakdown: risk.riskBreakdown,
      projectedSummativeRisk: risk.projectedSummativeRisk,
      vulnerableCOsCount: risk.vulnerableCOs.length,
    });
  }

  return {
    programId,
    courseRisks,
    summary: {
      totalCoursesAudited: cRes.rows.length,
      totalHighRiskStudents,
      totalVulnerableCOs,
    },
  };
}

module.exports = {
  computeCourseAttainmentRisk,
  computeProgramEarlyWarningSummary,
};

