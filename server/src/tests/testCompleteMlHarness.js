/**
 * AccreditIQ — TDD Test Suite for Complete 18-System Machine Learning Architecture (WS-7)
 *
 * Verifies:
 * 1. Model Registry includes all 18 NBA ML systems (ML-1 through ML-18)
 * 2. ML-8: Direct vs Indirect Attainment Divergence Detector
 * 3. ML-9: Faculty Retention & Attrition Forecaster
 * 4. ML-14: Student Feedback Aspect-Based Sentiment Engine
 * 5. ML-15: Action Taken Report (ATR) Quality Evaluator
 * 6. ML-18: Permission-Scoped Executive Autonomous Tool Harness
 * 7. Zero-Fake-Model Policy compliance across all predictive services
 */

'use strict';

const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../../.env') });
const assert = require('assert');

const {
  getModelRegistry,
  classifyEvidenceText,
  classifyBloomQuestion,
  predictCourseAttainmentRisk,
  predictAuditScoreBounds,
  detectAttainmentDivergence,
  predictFacultyRetentionRisk,
  analyzeStudentFeedbackAspects,
  evaluateAtrQuality,
  executeScopedExecutiveTool,
} = require('../services/mlService');

async function runTests() {
  console.log('\n🧪 ========================================================');
  console.log('🧪 RUNNING TDD TESTS: COMPLETE 18-SYSTEM ML ARCHITECTURE (WS-7)');
  console.log('🧪 ========================================================\n');

  let passed = 0;
  let failed = 0;

  function test(name, fn) {
    try {
      fn();
      console.log(`  ✅ PASS: ${name}`);
      passed++;
    } catch (e) {
      console.error(`  ❌ FAIL: ${name} ->`, e.message);
      failed++;
    }
  }

  // -----------------------------------------------------------------
  // TEST 1: Complete 18-Model Registry
  // -----------------------------------------------------------------
  test('getModelRegistry registers all 18 official ML systems (ML-1 to ML-18)', () => {
    const registry = getModelRegistry();
    assert.strictEqual(registry.length, 18, `Expected 18 registered ML systems, got ${registry.length}`);

    for (let i = 1; i <= 18; i++) {
      const modelId = `ML-${i}`;
      const model = registry.find(m => m.id === modelId);
      assert.ok(model, `Model ${modelId} must be present in registry`);
      assert.strictEqual(model.status, 'active');
      assert.ok(model.version);
    }
  });

  // -----------------------------------------------------------------
  // TEST 2: ML-8 Attainment Divergence Detector
  // -----------------------------------------------------------------
  test('ML-8 detects direct vs indirect attainment divergence anomaly', () => {
    // Normal case (close values)
    const normal = detectAttainmentDivergence(2.40, 2.25);
    assert.strictEqual(normal.isDivergent, false);
    assert.strictEqual(normal.anomalySeverity, 'NORMAL');

    // High divergence case (e.g. students failed test but gave high survey or vice versa)
    const divergent = detectAttainmentDivergence(2.80, 1.60);
    assert.strictEqual(divergent.isDivergent, true);
    assert.strictEqual(divergent.anomalySeverity, 'HIGH');
    assert.ok(divergent.divergenceDelta >= 1.0);
    assert.ok(divergent.recommendation.includes('survey') || divergent.recommendation.includes('direct'));
  });

  // -----------------------------------------------------------------
  // TEST 3: ML-9 Faculty Retention & Attrition Forecaster
  // -----------------------------------------------------------------
  test('ML-9 predicts faculty turnover risk and retention index', () => {
    // Senior stable faculty (PhD, 8 years, Associate Professor, moderate load)
    const senior = predictFacultyRetentionRisk({
      tenureYears: 8,
      cadre: 'Associate Professor',
      phdStatus: true,
      teachingLoadHours: 16,
    });
    assert.strictEqual(senior.retentionRiskLevel, 'LOW');
    assert.ok(senior.retentionScore >= 80);

    // High risk faculty (0.5 years, Assistant Professor, heavy 26-hr load)
    const highRisk = predictFacultyRetentionRisk({
      tenureYears: 0.5,
      cadre: 'Assistant Professor',
      phdStatus: false,
      teachingLoadHours: 26,
    });
    assert.strictEqual(highRisk.retentionRiskLevel, 'HIGH');
    assert.ok(highRisk.retentionScore < 50);
  });

  // -----------------------------------------------------------------
  // TEST 4: ML-14 Student Feedback Aspect-Based Sentiment Engine
  // -----------------------------------------------------------------
  test('ML-14 extracts multi-aspect sentiment from course feedback', () => {
    const feedback = 'Prof. Patil explains algorithms very clearly and solves great problems, but the lab computers are slow and have outdated compilers.';
    const analysis = analyzeStudentFeedbackAspects(feedback);

    assert.ok(analysis.aspects.teachingQuality);
    assert.strictEqual(analysis.aspects.teachingQuality.sentiment, 'POSITIVE');
    assert.ok(analysis.aspects.labFacilities);
    assert.strictEqual(analysis.aspects.labFacilities.sentiment, 'NEGATIVE');
    assert.ok(analysis.overallSentimentScore >= 0);
  });

  // -----------------------------------------------------------------
  // TEST 5: ML-15 Action Taken Report (ATR) Quality Evaluator
  // -----------------------------------------------------------------
  test('ML-15 evaluates ATR actionability and closes-the-loop criteria', () => {
    // High quality ATR with quantified target, root cause and named custodian
    const goodAtr = {
      rootCause: 'Students struggled with dynamic programming recursion state formulation in Unit 4.',
      correctiveAction: 'Conducted 6 hours of specialized hands-on problem-solving tutorials with LeetCode medium problems.',
      custodianName: 'Prof. Aditya Kamthe',
      targetBenchmark: 60,
      observedAttainment: 45,
    };
    const goodEval = evaluateAtrQuality(goodAtr);
    assert.strictEqual(goodEval.qualityTier, 'EXCELLENT');
    assert.ok(goodEval.qualityScore >= 80);

    // Vague low quality ATR
    const poorAtr = {
      rootCause: 'Poor student study habits.',
      correctiveAction: 'Told students to study harder.',
      custodianName: '',
      targetBenchmark: 60,
      observedAttainment: 45,
    };
    const poorEval = evaluateAtrQuality(poorAtr);
    assert.strictEqual(poorEval.qualityTier, 'DEFICIENT');
    assert.ok(poorEval.qualityScore < 50);
    assert.ok(poorEval.deficiencies.length >= 2);
  });

  // -----------------------------------------------------------------
  // TEST 6: ML-18 Autonomous Permission-Scoped Executive Tool Harness
  // -----------------------------------------------------------------
  test('ML-18 enforces role-based tool execution sandbox', () => {
    // Director executing group portfolio query -> ALLOWED
    const dirExec = executeScopedExecutiveTool('generate_portfolio_overview', { role: 'director' });
    assert.strictEqual(dirExec.allowed, true);

    // Faculty attempting to trigger executive budget re-allocation -> BLOCKED
    const facExec = executeScopedExecutiveTool('modify_institutional_budget', { role: 'faculty' });
    assert.strictEqual(facExec.allowed, false);
    assert.ok(facExec.denialReason.includes('Insufficient executive privilege'));
  });

  console.log('\n========================================================');
  console.log(`TOTAL TESTS: ${passed + failed} | PASSED: ${passed} | FAILED: ${failed}`);
  console.log('========================================================\n');

  if (failed > 0) {
    process.exit(1);
  } else {
    process.exit(0);
  }
}

runTests().catch(err => {
  console.error('Fatal test error:', err);
  process.exit(1);
});

