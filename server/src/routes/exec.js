/**
 * AccreditIQ — Executive Dashboard Express Router
 * 
 * Mount path: /api/exec
 * 
 * Enforces:
 * - authenticateJWT
 * - authorize('exec:dashboard:view')
 * - Server-enforced node scoping: Director sees whole group; Principal sees own college & departments
 * - In-memory response caching (30s)
 */

'use strict';

const express = require('express');
const router = express.Router();
const pool = require('../db/pool');
const { authenticateJWT, authorize, resolveUserScope } = require('../middleware/authContext');
const execService = require('../services/execService');
const { getChangesFeed, getChangesSummary } = require('../services/changeEventService');
const peerBenchmarkingService = require('../services/peerBenchmarkingService');

// ── In-Memory 30-Second Cache ──────────────────────────────────
const cache = new Map();
const CACHE_TTL_MS = 30 * 1000;

function getCached(key) {
  const item = cache.get(key);
  if (!item) return null;
  if (Date.now() > item.expiresAt) {
    cache.delete(key);
    return null;
  }
  return item.data;
}

function setCache(key, data) {
  cache.set(key, {
    data,
    expiresAt: Date.now() + CACHE_TTL_MS,
  });
}

// ── Scope Verification Middleware ──────────────────────────────
async function enforceNodeScope(req, res, next) {
  try {
    const scope = await resolveUserScope(req.user.id, req.user.role, pool.core);
    req.userScope = scope;

    let targetNodeId = req.query.nodeId || req.body.nodeId || req.params.nodeId;

    if (!targetNodeId) {
      // Pick default node based on role
      if (req.user.role === 'director' || req.user.role === 'platform_admin') {
        const gn = await pool.core.query("SELECT id FROM org_nodes WHERE type = 'group' LIMIT 1");
        targetNodeId = gn.rows[0]?.id || scope.nodeIds[0];
      } else {
        targetNodeId = scope.nodeIds[0];
      }
    } else {
      // Validate that targetNodeId is within scope.nodeIds
      if (!scope.nodeIds.includes(targetNodeId)) {
        return res.status(403).json({
          success: false,
          error: `Permission denied. Node ${targetNodeId} is outside your authorized organizational scope.`,
        });
      }
    }

    req.targetNodeId = targetNodeId;
    next();
  } catch (err) {
    console.error('Error enforcing node scope:', err);
    res.status(500).json({ success: false, error: 'Scope resolution failed' });
  }
}

// All /api/exec routes require JWT & exec:dashboard:view
router.use(authenticateJWT);
router.use(authorize('exec:dashboard:view'));

// ── 1. GET /overview ──────────────────────────────────────────
router.get('/overview', enforceNodeScope, async (req, res) => {
  try {
    const cacheKey = `overview:${req.targetNodeId}:${req.query.cycleId || 'default'}`;
    const cached = getCached(cacheKey);
    if (cached) return res.json({ success: true, cached: true, ...cached });

    const data = await execService.getNodeOverview(req.targetNodeId, req.query.cycleId, req.user.id);
    if (!data) return res.status(404).json({ success: false, error: 'Node not found' });

    setCache(cacheKey, data);
    res.json({ success: true, ...data });
  } catch (err) {
    console.error('Overview error:', err);
    res.status(500).json({ success: false, error: err.message });
  }
});

// ── 2. GET /progress-vs-plan ──────────────────────────────────
router.get('/progress-vs-plan', enforceNodeScope, async (req, res) => {
  try {
    const cacheKey = `progress:${req.targetNodeId}`;
    const cached = getCached(cacheKey);
    if (cached) return res.json({ success: true, cached: true, ...cached });

    const data = await execService.getProgressVsPlan(req.targetNodeId, req.query.cycleId);
    setCache(cacheKey, data);
    res.json({ success: true, ...data });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// ── 3. GET /changes & GET /changes/summary ────────────────────
router.get('/changes', enforceNodeScope, async (req, res) => {
  try {
    const items = await getChangesFeed({
      nodeId: req.targetNodeId,
      since: req.query.since,
      type: req.query.type,
      personId: req.query.personId,
      criterionId: req.query.criterionId,
      limit: parseInt(req.query.limit) || 50,
      cursor: req.query.cursor,
    });
    res.json({ success: true, count: items.length, items });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/changes/summary', enforceNodeScope, async (req, res) => {
  try {
    const days = parseInt(req.query.days) || 30;
    const summary = await getChangesSummary({ nodeId: req.targetNodeId, days });
    res.json({ success: true, days, summary });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// ── 4. GET /marks (Bullet) & GET /marks-at-risk (Waterfall) ───
router.get('/marks', enforceNodeScope, async (req, res) => {
  try {
    const data = await execService.getMarksBullet(req.targetNodeId, req.query.cycleId);
    res.json({ success: true, ...data });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/marks-at-risk', enforceNodeScope, async (req, res) => {
  try {
    const data = await execService.getMarksAtRiskWaterfall(req.targetNodeId, req.query.cycleId);
    res.json({ success: true, ...data });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// ── 5. GET /risk-matrix ───────────────────────────────────────
router.get('/risk-matrix', enforceNodeScope, async (req, res) => {
  try {
    const data = await execService.getRiskMatrix(req.targetNodeId);
    res.json({ success: true, ...data });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// ── 6. People & Work (GET /people, /activity-heatmap, /workload)
router.get('/people', enforceNodeScope, async (req, res) => {
  try {
    const data = await execService.getFacultyWork(req.targetNodeId);
    res.json({ success: true, ...data });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/activity-heatmap', enforceNodeScope, async (req, res) => {
  try {
    const weeks = parseInt(req.query.weeks) || 12;
    const data = await execService.getActivityHeatmap(req.targetNodeId, weeks);
    res.json({ success: true, ...data });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/workload', enforceNodeScope, async (req, res) => {
  try {
    const data = await execService.getWorkloadBalance(req.targetNodeId);
    res.json({ success: true, ...data });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// ── 7. Evidence & Approvals ───────────────────────────────────
router.get('/evidence-health', enforceNodeScope, async (req, res) => {
  try {
    const data = await execService.getEvidenceHealth(req.targetNodeId);
    res.json({ success: true, ...data });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/approvals/pipeline', enforceNodeScope, async (req, res) => {
  try {
    const data = await execService.getApprovalPipeline(req.targetNodeId);
    res.json({ success: true, ...data });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/approvals/queue', enforceNodeScope, async (req, res) => {
  try {
    const data = await execService.getPrincipalDecisionQueue(req.targetNodeId);
    res.json({ success: true, ...data });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post('/approvals/:id/decision', authorize('exec:decision_queue:act'), async (req, res) => {
  try {
    const { action, comments } = req.body;
    if (!action || !['APPROVED', 'RETURNED'].includes(action)) {
      return res.status(400).json({ success: false, error: "Action must be 'APPROVED' or 'RETURNED'" });
    }
    const result = await execService.processPrincipalDecision({
      responseId: req.params.id,
      userId: req.user.id,
      action,
      comments: comments || '',
    });
    res.json({ success: true, ...result });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// ── 8. Calendar, Outcomes & Fact Sheet ────────────────────────
router.get('/calendar', enforceNodeScope, async (req, res) => {
  try {
    const data = await execService.getNext30Days(req.targetNodeId);
    res.json({ success: true, ...data });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/outcomes', enforceNodeScope, async (req, res) => {
  try {
    const data = await execService.getOutcomesSnapshot(req.targetNodeId);
    res.json({ success: true, ...data });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/audit-readiness', enforceNodeScope, async (req, res) => {
  try {
    const data = await execService.getAuditReadiness(req.targetNodeId);
    res.json({ success: true, ...data });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/department-profile', enforceNodeScope, async (req, res) => {
  try {
    const data = await execService.getDepartmentProfile(req.targetNodeId);
    res.json({ success: true, ...data });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/insights', enforceNodeScope, async (req, res) => {
  try {
    const data = await execService.getSmartInsights(req.targetNodeId);
    res.json({ success: true, ...data });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// ── 9. Director Portfolio Heatmap ─────────────────────────────
router.get('/portfolio', authorize('exec:compare:colleges'), async (req, res) => {
  try {
    const gn = await pool.core.query("SELECT id FROM org_nodes WHERE type = 'group' LIMIT 1");
    const groupId = gn.rows[0]?.id;
    if (!groupId) return res.status(404).json({ success: false, error: 'Group node not found' });

    const data = await execService.getPortfolioHeatmap(groupId);
    res.json({ success: true, ...data });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// ── 10. User View State (Mark Seen) ───────────────────────────
router.post('/view-state/seen', async (req, res) => {
  try {
    const scope = req.body.scope || {};
    await pool.core.query(`
      INSERT INTO user_view_state (user_id, last_seen_at, last_scope, updated_at)
      VALUES ($1, NOW(), $2, NOW())
      ON CONFLICT (user_id) DO UPDATE SET
        last_seen_at = NOW(),
        last_scope = EXCLUDED.last_scope,
        updated_at = NOW()
    `, [req.user.id, JSON.stringify(scope)]);

    res.json({ success: true, last_seen_at: new Date().toISOString() });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// ── 11. Differential Privacy Peer Benchmarking (Phase 4) ──────────────────────
router.get('/peer-benchmarks', async (req, res) => {
  try {
    const epsilon = parseFloat(req.query.epsilon) || 1.0;
    const data = await peerBenchmarkingService.getPeerBenchmarks({ epsilon });
    res.json({ success: true, data });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;
