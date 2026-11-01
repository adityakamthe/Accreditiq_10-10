'use strict';
const express = require('express');
const router = express.Router();
const pool = require('../db/pool');

const TIERS = ['Faculty', 'ModuleCoordinator', 'HOD', 'Coordinator', 'Principal'];

// ── GET /api/approvals/status/:criterionId ──────────────────────────────────
router.get('/status/:criterionId', async (req, res) => {
  const { criterionId } = req.params;
  const cycleId = req.query.cycleId;

  try {
    // 1. Find criterion response
    let q = `
      SELECT cr.*, c.title as criterion_title, c.max_marks
      FROM criterion_responses cr
      JOIN criteria c ON c.id = cr.criterion_id
      WHERE cr.criterion_id = $1
    `;
    const params = [criterionId];
    if (cycleId && cycleId !== 'mock') {
      q += ' AND cr.sar_cycle_id = $2';
      params.push(cycleId);
    }
    q += ' LIMIT 1;';

    const respRes = await pool.core.query(q, params);
    if (!respRes.rows.length) {
      return res.status(404).json({ success: false, error: 'Criterion response not found' });
    }
    const response = respRes.rows[0];

    // 2. Fetch all approval actions
    const appRes = await pool.core.query(`
      SELECT sa.*, u.name as approver_name, u.role as approver_role
      FROM sar_approvals sa
      JOIN users u ON u.id = sa.approver_user_id
      WHERE sa.criterion_response_id = $1
      ORDER BY sa.created_at ASC;
    `, [response.id]);

    // 3. Determine current tier
    const approvedTiers = appRes.rows
      .filter(a => a.action === 'APPROVED')
      .map(a => a.tier);

    let currentTier = 'Faculty';
    for (const tier of TIERS) {
      if (!approvedTiers.includes(tier)) {
        currentTier = tier;
        break;
      }
    }

    res.json({
      success: true,
      data: {
        criterionResponse: response,
        approvals: appRes.rows,
        approvedTiers,
        currentPendingTier: response.status === 'approved' ? null : currentTier,
        status: response.status,
      }
    });
  } catch (err) {
    console.error('Approval status error:', err.message);
    res.status(500).json({ success: false, error: err.message });
  }
});

// ── POST /api/approvals/action ──────────────────────────────────────────────
router.post('/action', async (req, res) => {
  const { criterionResponseId, tier, approverUserId, action, comments } = req.body;

  if (!criterionResponseId || !tier || !approverUserId || !action) {
    return res.status(400).json({ success: false, error: 'Missing required approval fields' });
  }

  if (!['APPROVED', 'RETURNED'].includes(action)) {
    return res.status(400).json({ success: false, error: 'Action must be APPROVED or RETURNED' });
  }

  try {
    const client = await pool.core.connect();
    try {
      await client.query('BEGIN');

      // 1. Insert approval record
      const insRes = await client.query(`
        INSERT INTO sar_approvals (criterion_response_id, tier, approver_user_id, action, comments)
        VALUES ($1, $2, $3, $4, $5)
        RETURNING *;
      `, [criterionResponseId, tier, approverUserId, action, comments || '']);

      // 2. Update criterion_response status
      if (action === 'RETURNED') {
        await client.query(`
          UPDATE criterion_responses
          SET status = 'returned', updated_at = NOW()
          WHERE id = $1;
        `, [criterionResponseId]);
      } else if (action === 'APPROVED') {
        const nextStatus = tier === 'Principal' ? 'approved' : 'in_review';
        await client.query(`
          UPDATE criterion_responses
          SET status = $2, updated_at = NOW()
          WHERE id = $1;
        `, [criterionResponseId, nextStatus]);
      }

      await client.query('COMMIT');
      res.json({
        success: true,
        data: insRes.rows[0],
        message: `Successfully recorded ${action} at tier ${tier}`,
      });
    } catch (e) {
      await client.query('ROLLBACK');
      throw e;
    } finally {
      client.release();
    }
  } catch (err) {
    console.error('Approval action error:', err.message);
    res.status(500).json({ success: false, error: err.message });
  }
});

let configuredChain = ['Faculty', 'ModuleCoordinator', 'HOD', 'Coordinator', 'Principal'];

// ── GET /api/approvals/chain ────────────────────────────────────────────────
router.get('/chain', (req, res) => {
  res.json({
    success: true,
    data: {
      chain: configuredChain,
      availableRoles: ['Faculty', 'ModuleCoordinator', 'HOD', 'Coordinator', 'Principal', 'Director'],
    },
  });
});

// ── PUT /api/approvals/chain ────────────────────────────────────────────────
router.put('/chain', (req, res) => {
  const { chain } = req.body;
  if (!Array.isArray(chain) || chain.length === 0) {
    return res.status(400).json({ success: false, error: 'Chain must be a non-empty array of tier roles.' });
  }
  configuredChain = chain;
  res.json({
    success: true,
    message: 'Approval workflow chain updated successfully.',
    data: { chain: configuredChain },
  });
});

const crypto = require('crypto');
let activeDelegations = [];

// ── POST /api/approvals/principal-signoff (GOV-04) ─────────────
router.post('/principal-signoff', async (req, res) => {
  const { sarCycleId, comments } = req.body;
  if (!sarCycleId) {
    return res.status(400).json({ success: false, error: 'sarCycleId is required' });
  }

  try {
    const cycleRes = await pool.core.query('SELECT * FROM sar_cycles WHERE id = $1', [sarCycleId]);
    if (!cycleRes.rows.length) {
      return res.status(404).json({ success: false, error: 'SAR cycle not found' });
    }

    const sealPayload = `${sarCycleId}:${cycleRes.rows[0].academic_year}:${new Date().toISOString()}:${comments || ''}`;
    const sha256 = crypto.createHash('sha256').update(sealPayload).digest('hex');

    // Update cycle status to submitted
    await pool.core.query("UPDATE sar_cycles SET status = 'submitted' WHERE id = $1", [sarCycleId]);

    // Record immutable audit event
    await pool.ops.query(`
      INSERT INTO activity_log (tenant_id, action, entity_type, details)
      VALUES ($1, $2, $3, $4)
    `, [
      cycleRes.rows[0].tenant_id,
      'PRINCIPAL_SAR_SIGNOFF_LOCK',
      'SAR_CYCLE',
      JSON.stringify({
        sarCycleId,
        sha256,
        comments,
        status: 'submitted',
        signedAt: new Date().toISOString(),
      }),
    ]).catch(() => {});

    res.json({
      success: true,
      sarCycleId,
      cycleStatus: 'submitted',
      digitalSeal: {
        sha256,
        algorithm: 'SHA-256',
        authority: 'Principal Institutional Sign-Off',
        timestamp: new Date().toISOString(),
      },
      message: 'SAR Cycle successfully signed, sealed and locked for NBA submission.',
    });
  } catch (err) {
    console.error('principal-signoff error:', err);
    res.status(500).json({ success: false, error: err.message });
  }
});

// ── POST /api/approvals/delegate (WRK-07) ──────────────────────
router.post('/delegate', (req, res) => {
  const { delegatedToUserId, role = 'hod', reason, startDate, endDate } = req.body;
  if (!delegatedToUserId || !startDate || !endDate) {
    return res.status(400).json({ success: false, error: 'delegatedToUserId, startDate, and endDate are required' });
  }

  const delegation = {
    delegationId: `del_${Date.now()}`,
    delegatedToUserId,
    role,
    reason: reason || 'Academic Leave',
    startDate,
    endDate,
    status: 'ACTIVE',
    createdAt: new Date().toISOString(),
  };

  activeDelegations.push(delegation);

  res.status(201).json({
    success: true,
    ...delegation,
  });
});

// ── GET /api/approvals/delegations (WRK-07) ────────────────────
router.get('/delegations', (req, res) => {
  res.json({
    success: true,
    delegations: activeDelegations,
  });
});

module.exports = router;
