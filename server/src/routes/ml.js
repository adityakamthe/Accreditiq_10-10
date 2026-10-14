/**
 * AccreditIQ — Machine Learning API Routes
 * 
 * Routes:
 * - GET  /api/ml/models            -> Model registry and telemetry status
 * - POST /api/ml/classify-evidence -> Classify evidence document text (ML-1)
 * - POST /api/ml/classify-question -> Classify exam question cognitive level (ML-4)
 * - POST /api/ml/predict-attainment-> Course attainment early warning (ML-6)
 * - POST /api/ml/audit-bounds      -> Calibrated conformal audit prediction bounds (ML-7)
 * - POST /api/ml/feedback          -> Telemetry feedback capture for retraining
 */

'use strict';

const express = require('express');
const router = express.Router();
const mlService = require('../services/mlService');

// ── GET /api/ml/models ───────────────────────────────────────────────────────
router.get('/models', (req, res) => {
  const models = mlService.getModelRegistry();
  res.json({
    success: true,
    data: models,
  });
});

// ── POST /api/ml/classify-evidence ──────────────────────────────────────────
router.post('/classify-evidence', (req, res) => {
  const { text, options } = req.body;
  const result = mlService.classifyEvidenceText(text, options);
  if (!result.success) {
    return res.status(400).json(result);
  }
  res.json(result);
});

// ── POST /api/ml/classify-question ──────────────────────────────────────────
router.post('/classify-question', (req, res) => {
  const { questionText } = req.body;
  const result = mlService.classifyBloomQuestion(questionText);
  if (!result.success) {
    return res.status(400).json(result);
  }
  res.json(result);
});

// ── POST /api/ml/predict-attainment ─────────────────────────────────────────
router.post('/predict-attainment', (req, res) => {
  const result = mlService.predictCourseAttainmentRisk(req.body || {});
  res.json({
    success: true,
    data: result,
  });
});

// ── POST /api/ml/audit-bounds ───────────────────────────────────────────────
router.post('/audit-bounds', (req, res) => {
  const result = mlService.predictAuditScoreBounds(req.body || {});
  res.json({
    success: true,
    data: result,
  });
});

// ── POST /api/ml/feedback ───────────────────────────────────────────────────
router.post('/feedback', async (req, res) => {
  try {
    const feedback = req.body || {};
    const result = await mlService.recordModelFeedback(feedback);
    res.json(result);
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;
