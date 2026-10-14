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

module.exports = router;
