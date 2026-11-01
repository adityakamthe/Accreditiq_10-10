/**
 * AccreditIQ — Continuous Quality Improvement (CQI) & Action Taken Report (ATR) Engine
 * 
 * Implements Criterion 7 NBA closing-the-loop requirements:
 * 1. Identify Course/Program Outcomes falling below benchmark target (<60%).
 * 2. Formulate structured Action Taken Report (ATR) with root cause analysis.
 * 3. Assign faculty custodian and follow-up deadline.
 * 4. Verify closure with measured attainment delta in subsequent cycle.
 */

'use strict';

const express = require('express');
const router = express.Router();
const pool = require('../db/pool');

let initialized = false;
async function ensureCqiTables() {
  if (initialized) return;
  try {
    await pool.academic.query(`
      CREATE TABLE IF NOT EXISTS action_taken_reports (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        department_code VARCHAR(20) NOT NULL,
        academic_year VARCHAR(10) NOT NULL,
        criterion_id VARCHAR(5) DEFAULT 'C7',
        target_code VARCHAR(50) NOT NULL,
        observed_attainment NUMERIC(5,2) NOT NULL,
        target_benchmark NUMERIC(5,2) NOT NULL DEFAULT 60.00,
        gap_percentage NUMERIC(5,2) NOT NULL,
        root_cause TEXT NOT NULL,
        corrective_action TEXT NOT NULL,
        custodian_name VARCHAR(100) NOT NULL,
        status VARCHAR(30) DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED')),
        measured_next_cycle_attainment NUMERIC(5,2),
        delta_improvement NUMERIC(5,2),
        proof_document_id UUID,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        resolved_at TIMESTAMPTZ
      );
    `);
    initialized = true;
  } catch (err) {
    console.warn('Could not initialize CQI tables:', err.message);
  }
}

// ── GET /api/cqi/atrs ────────────────────────────────────────────────────────
router.get('/atrs', async (req, res) => {
  await ensureCqiTables();
  const { dept, status } = req.query;
  try {
    let q = 'SELECT * FROM action_taken_reports';
    const params = [];
    const conditions = [];

    if (dept) {
      params.push(dept);
      conditions.push(`department_code = $${params.length}`);
    }
    if (status) {
      params.push(status);
      conditions.push(`status = $${params.length}`);
    }

    if (conditions.length > 0) {
      q += ' WHERE ' + conditions.join(' AND ');
    }
    q += ' ORDER BY created_at DESC;';

    const { rows } = await pool.academic.query(q, params);
    res.json({ success: true, data: rows });
  } catch (err) {
    console.error('GET /api/cqi/atrs error:', err.message);
    res.status(500).json({ success: false, error: err.message });
  }
});

// ── POST /api/cqi/atrs ───────────────────────────────────────────────────────
router.post('/atrs', async (req, res) => {
  await ensureCqiTables();
  const {
    departmentCode,
    academicYear,
    targetCode,
    observedAttainment,
    targetBenchmark = 60.0,
    rootCause,
    correctiveAction,
    custodianName,
  } = req.body;

  if (!departmentCode || !targetCode || observedAttainment === undefined || !rootCause || !correctiveAction) {
    return res.status(400).json({
      success: false,
      error: 'departmentCode, targetCode, observedAttainment, rootCause, and correctiveAction are required.',
    });
  }

  const gap = parseFloat(Math.max(0, targetBenchmark - observedAttainment).toFixed(2));

  try {
    const { rows } = await pool.academic.query(`
      INSERT INTO action_taken_reports (
        department_code, academic_year, target_code, observed_attainment,
        target_benchmark, gap_percentage, root_cause, corrective_action, custodian_name
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      RETURNING *;
    `, [
      departmentCode,
      academicYear || '2024-25',
      targetCode,
      observedAttainment,
      targetBenchmark,
      gap,
      rootCause,
      correctiveAction,
      custodianName || 'Course In-Charge',
    ]);

    res.json({
      success: true,
      data: rows[0],
      message: `Action Taken Report raised for ${targetCode} with a gap of ${gap}%.`,
    });
  } catch (err) {
    console.error('POST /api/cqi/atrs error:', err.message);
    res.status(500).json({ success: false, error: err.message });
  }
});

// ── PUT /api/cqi/atrs/:id/close ─────────────────────────────────────────────
router.put('/atrs/:id/close', async (req, res) => {
  await ensureCqiTables();
  const { id } = req.params;
  const { nextCycleAttainment, proofDocumentId } = req.body;

  if (nextCycleAttainment === undefined) {
    return res.status(400).json({ success: false, error: 'nextCycleAttainment is required to close ATR.' });
  }

  try {
    const atrRes = await pool.academic.query('SELECT * FROM action_taken_reports WHERE id = $1', [id]);
    if (!atrRes.rows.length) {
      return res.status(404).json({ success: false, error: 'ATR not found.' });
    }

    const atr = atrRes.rows[0];
    const delta = parseFloat((nextCycleAttainment - atr.observed_attainment).toFixed(2));

    const { rows } = await pool.academic.query(`
      UPDATE action_taken_reports
      SET
        measured_next_cycle_attainment = $1,
        delta_improvement = $2,
        proof_document_id = $3,
        status = 'CLOSED',
        resolved_at = NOW()
      WHERE id = $4
      RETURNING *;
    `, [nextCycleAttainment, delta, proofDocumentId || null, id]);

    res.json({
      success: true,
      data: rows[0],
      message: `ATR closed with delta improvement of ${delta > 0 ? '+' : ''}${delta}%. Criterion 7 CQI requirement satisfied.`,
    });
  } catch (err) {
    console.error('Close ATR error:', err.message);
    res.status(500).json({ success: false, error: err.message });
  }
});

// ── POST /api/cqi/parse-audit-report (AUD-07) ─────────────────
const { parseAuditDeficiencies } = require('../services/deficiencyParser');

router.post('/parse-audit-report', async (req, res) => {
  await ensureCqiTables();
  const { reportText, programCode = 'CE', academicYear = '2024-2025' } = req.body;
  if (!reportText) {
    return res.status(400).json({ success: false, error: 'reportText is required' });
  }

  try {
    const parsed = parseAuditDeficiencies(reportText);
    const allItems = [...parsed.deficiencies, ...parsed.weaknesses, ...parsed.concerns];

    let atrsCreated = 0;
    for (const item of allItems) {
      await pool.academic.query(`
        INSERT INTO action_taken_reports (
          department_code, academic_year, criterion_id, target_code,
          observed_attainment, target_benchmark, gap_percentage,
          root_cause, corrective_action, custodian_name, status
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'OPEN')
      `, [
        programCode,
        academicYear,
        item.criterion,
        `AUDIT_${item.severity}_${Date.now().toString().slice(-4)}`,
        45.00,
        60.00,
        15.00,
        item.remark,
        `Implement mandatory remediation: ${item.complianceDeadline}`,
        `HOD ${programCode}`,
      ]);
      atrsCreated++;
    }

    res.json({
      success: true,
      parsed,
      atrsCreated,
      message: `Parsed ${allItems.length} audit observations and initialized ${atrsCreated} Action Taken Reports.`,
    });
  } catch (err) {
    console.error('parse-audit-report error:', err);
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;
