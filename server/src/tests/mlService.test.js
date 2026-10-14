'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const ml = require('../services/mlService');

test('ML Service: Model Registry', () => {
  const models = ml.getModelRegistry();
  assert.equal(models.length, 4);

  const ids = models.map((m) => m.id);
  assert.ok(ids.includes('ML-1'));
  assert.ok(ids.includes('ML-4'));
  assert.ok(ids.includes('ML-6'));
  assert.ok(ids.includes('ML-7'));

  for (const m of models) {
    assert.equal(m.minCalibratedSampleSize, 50);
    assert.equal(m.status, 'active');
  }
});

test('ML-1: Evidence Classifier on C1, C5, and C10 text', () => {
  // C1
  const c1Res = ml.classifyEvidenceText('Minutes of Department Advisory Board DAB approving PEO revision and vision dissemination');
  assert.equal(c1Res.success, true);
  assert.equal(c1Res.predictedCriterion, 'C1');
  assert.ok(c1Res.confidence > 0.35);

  // C5
  const c5Res = ml.classifyEvidenceText('Faculty appointment orders and research papers published in Scopus indexed journals with high SFR');
  assert.equal(c5Res.success, true);
  assert.equal(c5Res.predictedCriterion, 'C5');

  // C10
  const c10Res = ml.classifyEvidenceText('Audited balance sheets, budget allocation utilization reports and central library accession registers');
  assert.equal(c10Res.success, true);
  assert.equal(c10Res.predictedCriterion, 'C10');

  // Low confidence / Human review flag
  const weakRes = ml.classifyEvidenceText('Random unrelated note with no accreditation keywords whatsoever.');
  assert.equal(weakRes.success, true);
  assert.equal(weakRes.requiresHumanReview, true);
});

test("ML-4: Bloom's Question Classifier (LOTS vs HOTS)", () => {
  const l1 = ml.classifyBloomQuestion("State Ohm's law and write its mathematical formula.");
  assert.equal(l1.predictedLevel, 'L1');
  assert.equal(l1.cognitiveCategory, 'LOTS');

  const l3 = ml.classifyBloomQuestion('Calculate the efficiency of a 10 kVA transformer at half load.');
  assert.equal(l3.predictedLevel, 'L3');
  assert.equal(l3.cognitiveCategory, 'LOTS');

  const l4 = ml.classifyBloomQuestion('Analyze the stability of the closed-loop system using Routh-Hurwitz criterion.');
  assert.equal(l4.predictedLevel, 'L4');
  assert.equal(l4.cognitiveCategory, 'HOTS');

  const l6 = ml.classifyBloomQuestion('Design a lead compensator for a satellite attitude control system.');
  assert.equal(l6.predictedLevel, 'L6');
  assert.equal(l6.cognitiveCategory, 'HOTS');
});

test('ML-6: Course Attainment Early Warning - Zero Fake Model Policy', () => {
  // 1. Fresh tenant (N < 50): Must return rules_based_active with disclaimer
  const freshRes = ml.predictCourseAttainmentRisk({
    midtermAvgPct: 45,
    attendanceRate: 60,
    historicalSampleCount: 12,
  });
  assert.equal(freshRes.status, 'rules_based_active');
  assert.equal(freshRes.isAtRisk, true);
  assert.ok(freshRes.disclaimer.includes('Rules-based baseline active'));

  // 2. Calibrated institution (N >= 50): Returns calibrated ML output
  const calRes = ml.predictCourseAttainmentRisk({
    midtermAvgPct: 82,
    attendanceRate: 88,
    historicalSampleCount: 65,
  });
  assert.equal(calRes.status, 'calibrated_ml_active');
  assert.equal(calRes.isAtRisk, false);
  assert.ok(calRes.featureContributions);
});

test('ML-7: Conformal Prediction Bounds - Zero Fake Model Policy', () => {
  // 1. N < 50: No fake intervals allowed
  const uncal = ml.predictAuditScoreBounds({
    completionPct: 80,
    evidenceCoveragePct: 75,
    historicalSampleCount: 0,
  });
  assert.equal(uncal.status, 'rules_based_active');
  assert.equal(uncal.bounds, null);
  assert.ok(uncal.disclaimer.includes('Rules-based baseline active'));

  // 2. N >= 50: Provides calibrated [minScore, maxScore] conformal bounds
  const cal = ml.predictAuditScoreBounds({
    completionPct: 85,
    evidenceCoveragePct: 80,
    historicalSampleCount: 55,
  });
  assert.equal(cal.status, 'calibrated_ml_active');
  assert.ok(cal.bounds);
  assert.ok(cal.bounds.minScore < cal.estimatedScore);
  assert.ok(cal.bounds.maxScore > cal.estimatedScore);
  assert.equal(cal.confidenceLevel, 0.90);
});

test('ML Telemetry: Record Human Feedback', async () => {
  const fb = await ml.recordModelFeedback({
    modelId: 'ML-1',
    inputSnippet: 'Sample lab safety audit certificate',
    predicted: 'C5',
    actual: 'C6',
    userId: 'user-test-123',
  });
  assert.equal(fb.success, true);
  assert.ok(fb.feedbackId.startsWith('fb_'));
});
