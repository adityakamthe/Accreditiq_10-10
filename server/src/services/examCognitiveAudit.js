/**
 * AccreditIQ — Exam Cognitive Coverage & Question-to-CO Audit Service (OUT-08, ML-5)
 *
 * Implements:
 * 1. Automated Bloom's Taxonomy Level classification for examination questions
 * 2. Question-to-CO cognitive gap detection (under-challenging vs aligned vs rigorous)
 * 3. LOTS (L1+L2: Remember & Understand) vs HOTS (L3-L6: Apply to Create) curves
 * 4. Accreditation balance scoring against AICTE/NBA Tier-II engineering benchmarks
 * 5. Course-level cognitive profile aggregation
 */

'use strict';

const pool = require('../db/pool');
const { classifyBloomVerb } = require('./bloomValidator');

const LEVEL_NAMES = {
  1: 'L1: Remember',
  2: 'L2: Understand',
  3: 'L3: Apply',
  4: 'L4: Analyze',
  5: 'L5: Evaluate',
  6: 'L6: Create',
};

function parseLevelNum(levelStr) {
  if (!levelStr) return 3;
  const m = levelStr.match(/L([1-6])/i);
  if (m) return parseInt(m[1], 10);
  if (/remember/i.test(levelStr)) return 1;
  if (/understand/i.test(levelStr)) return 2;
  if (/apply/i.test(levelStr)) return 3;
  if (/analy/i.test(levelStr)) return 4;
  if (/eval/i.test(levelStr)) return 5;
  if (/create|design/i.test(levelStr)) return 6;
  return 3;
}

/**
 * Audits an examination question paper for cognitive level distribution & CO alignment
 */
function auditExamCognitiveCoverage(questions = [], { courseId = null, coTargets = {} } = {}) {
  if (!Array.isArray(questions) || questions.length === 0) {
    return {
      totalMarks: 0,
      totalQuestions: 0,
      auditedQuestions: [],
      marksDistribution: {},
      lotsMarks: 0,
      hotsMarks: 0,
      lotsPercentage: 0,
      hotsPercentage: 0,
      balanceScore: 0,
      recommendation: 'No questions provided for cognitive audit.',
      alignmentMismatches: [],
    };
  }

  let totalMarks = 0;
  const levelMarks = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 };
  const auditedQuestions = [];
  const alignmentMismatches = [];

  for (let idx = 0; idx < questions.length; idx++) {
    const q = questions[idx];
    const qNum = q.qNum || `Q${idx + 1}`;
    const marks = parseFloat(q.marks) || 0;
    totalMarks += marks;

    // Classify question's cognitive level using Bloom action verb
    const classified = classifyBloomVerb(q.text || '');
    const qLevelNum = parseLevelNum(classified.level);
    const qBloomName = LEVEL_NAMES[qLevelNum];

    levelMarks[qLevelNum] += marks;

    // Resolve target Bloom level for this question's target CO
    let targetBloomStr = q.targetBloom || null;
    if (!targetBloomStr && q.targetCO && coTargets[q.targetCO]) {
      targetBloomStr = coTargets[q.targetCO];
    }

    let alignmentStatus = 'aligned';
    let warning = null;

    if (targetBloomStr) {
      const targetLvlNum = parseLevelNum(targetBloomStr);
      const targetBloomName = LEVEL_NAMES[targetLvlNum];

      if (qLevelNum < targetLvlNum) {
        alignmentStatus = 'under_challenging';
        warning = `Under-challenging item: ${qNum} tests ${qBloomName} but target ${q.targetCO || 'CO'} specifies ${targetBloomName}`;
        alignmentMismatches.push({
          qNum,
          questionText: q.text,
          marks,
          targetCO: q.targetCO || 'Unspecified',
          questionBloom: qBloomName,
          targetBloom: targetBloomName,
          gap: targetLvlNum - qLevelNum,
          warning,
        });
      } else if (qLevelNum > targetLvlNum) {
        alignmentStatus = 'rigorous';
      }
    }

    auditedQuestions.push({
      qNum,
      text: q.text,
      marks,
      targetCO: q.targetCO || null,
      bloomLevel: qBloomName,
      bloomLevelNum: qLevelNum,
      actionVerb: classified.verb,
      alignmentStatus,
      warning,
    });
  }

  // LOTS vs HOTS Computation
  const lotsMarks = levelMarks[1] + levelMarks[2];
  const hotsMarks = levelMarks[3] + levelMarks[4] + levelMarks[5] + levelMarks[6];

  const lotsPercentage = totalMarks > 0
    ? Math.round((lotsMarks / totalMarks) * 1000) / 10
    : 0;
  const hotsPercentage = totalMarks > 0
    ? Math.round((hotsMarks / totalMarks) * 1000) / 10
    : 0;

  const marksDistribution = {};
  for (let l = 1; l <= 6; l++) {
    marksDistribution[LEVEL_NAMES[l]] = {
      marks: levelMarks[l],
      percentage: totalMarks > 0 ? Math.round((levelMarks[l] / totalMarks) * 1000) / 10 : 0,
    };
  }

  // Accreditation Balance Score Calculation (0-100)
  // AICTE Benchmark: >= 60% HOTS, <= 40% LOTS
  let balanceScore = 0;
  if (hotsPercentage >= 60) {
    balanceScore = 80 + Math.min(20, (hotsPercentage - 60) * 0.8);
  } else {
    balanceScore = Math.max(10, hotsPercentage * 1.33);
  }
  // Penalize cognitive mismatches
  balanceScore = Math.max(0, Math.round(balanceScore - (alignmentMismatches.length * 4)));

  // Generate Accreditation Recommendation
  let recommendation;
  if (hotsPercentage >= 60 && alignmentMismatches.length === 0) {
    recommendation = `Cognitive Rigor Meets NBA Tier-II Benchmark (HOTS: ${hotsPercentage}%). Assessment questions are accurately aligned with target Course Outcomes.`;
  } else if (hotsPercentage >= 60 && alignmentMismatches.length > 0) {
    recommendation = `Overall HOTS threshold satisfied (${hotsPercentage}%), but ${alignmentMismatches.length} item(s) are under-challenging relative to target CO Bloom levels. Revise flagged questions to match target verbs.`;
  } else {
    recommendation = `Cognitive Rigor Warning: ${lotsPercentage}% of assessment marks test Lower-Order Thinking Skills (L1/L2: Remember/Understand). Increase L3+ Application, Analytical, and Design questions to meet NBA threshold (HOTS >= 60%).`;
  }

  return {
    totalMarks,
    totalQuestions: questions.length,
    auditedQuestions,
    marksDistribution,
    lotsMarks,
    hotsMarks,
    lotsPercentage,
    hotsPercentage,
    balanceScore,
    recommendation,
    alignmentMismatches,
  };
}

/**
 * Aggregates cognitive coverage across all Course Outcomes for a course
 */
async function auditCourseCognitiveProfile({ tenantId, courseId }) {
  if (!tenantId || !courseId) {
    throw new Error('tenantId and courseId are required.');
  }

  const cRes = await pool.academic.query(`
    SELECT id, code, title, semester, academic_year
    FROM courses
    WHERE id = $1 AND tenant_id = $2
  `, [courseId, tenantId]);

  if (cRes.rows.length === 0) {
    throw new Error('Course not found.');
  }
  const course = cRes.rows[0];

  const coRes = await pool.academic.query(`
    SELECT id, co_number, statement, bloom_level
    FROM course_outcomes
    WHERE course_id = $1 AND tenant_id = $2
    ORDER BY co_number ASC
  `, [courseId, tenantId]);

  const courseOutcomes = coRes.rows.map(co => ({
    id: co.id,
    coNumber: co.co_number,
    statement: co.statement,
    bloomLevel: co.bloom_level,
    levelNum: parseLevelNum(co.bloom_level),
  }));

  // Target Distribution of Course Outcomes
  const targetLevelCounts = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 };
  for (const co of courseOutcomes) {
    targetLevelCounts[co.levelNum] += 1;
  }

  const totalCOs = courseOutcomes.length;
  const targetHotsCount = targetLevelCounts[3] + targetLevelCounts[4] + targetLevelCounts[5] + targetLevelCounts[6];
  const targetHotsPercentage = totalCOs > 0 ? Math.round((targetHotsCount / totalCOs) * 1000) / 10 : 0;

  return {
    course,
    courseOutcomes,
    targetCognitiveProfile: {
      totalCOs,
      targetHotsPercentage,
      levelCounts: targetLevelCounts,
    },
  };
}

module.exports = {
  auditExamCognitiveCoverage,
  auditCourseCognitiveProfile,
  parseLevelNum,
};

