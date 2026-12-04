'use strict';
const express = require('express');
const router = express.Router();
const pool = require('../db/pool');

// Ensure tables exist on boot
let initialized = false;
async function ensureTables() {
  if (initialized) return;
  try {
    await pool.evidence.query(`
      CREATE TABLE IF NOT EXISTS department_events (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        department_code VARCHAR(20) NOT NULL,
        title VARCHAR(255) NOT NULL,
        event_type VARCHAR(50) NOT NULL,
        start_date DATE NOT NULL,
        end_date DATE NOT NULL,
        venue VARCHAR(255),
        coordinator_name VARCHAR(100),
        status VARCHAR(30) DEFAULT 'SCHEDULED' CHECK (status IN ('SCHEDULED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED')),
        created_at TIMESTAMPTZ DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS event_proofs (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        event_id UUID NOT NULL REFERENCES department_events(id) ON DELETE CASCADE,
        proof_type VARCHAR(50) NOT NULL CHECK (proof_type IN ('ATTENDANCE', 'GEOTAG_PHOTO', 'REPORT', 'PERMISSION_LETTER', 'FEEDBACK_SUMMARY')),
        file_name VARCHAR(255) NOT NULL,
        storage_url TEXT NOT NULL,
        sha256_hash VARCHAR(64),
        verified BOOLEAN DEFAULT true,
        uploaded_at TIMESTAMPTZ DEFAULT NOW()
      );
    `);
    initialized = true;
  } catch (err) {
    console.warn('Could not initialize department_events schema:', err.message);
  }
}

// ── GET /api/events ─────────────────────────────────────────────────────────
router.get('/', async (req, res) => {
  await ensureTables();
  const { dept } = req.query;
  try {
    let q = `
      SELECT e.*,
        COALESCE(json_agg(
          json_build_object(
            'id', p.id,
            'proof_type', p.proof_type,
            'file_name', p.file_name,
            'storage_url', p.storage_url,
            'verified', p.verified,
            'uploaded_at', p.uploaded_at
          )
        ) FILTER (WHERE p.id IS NOT NULL), '[]') AS proofs
      FROM department_events e
      LEFT JOIN event_proofs p ON p.event_id = e.id
    `;
    const params = [];
    if (dept) {
      q += ' WHERE e.department_code = $1';
      params.push(dept);
    }
    q += ' GROUP BY e.id ORDER BY e.start_date DESC;';

    const { rows } = await pool.evidence.query(q, params);

    res.json({ success: true, data: rows });
  } catch (err) {
    console.error('GET /api/events error:', err.message);
    res.status(500).json({ success: false, error: err.message });
  }
});

// ── POST /api/events/:id/proof & /proofs ────────────────────────────────────
async function attachProofHandler(req, res) {
  await ensureTables();
  const { id } = req.params;
  const proofType = req.body.proofType || req.body.proof_type;
  const fileName = req.body.fileName || req.body.file_name;
  const storageUrl = req.body.storageUrl || req.body.storage_url;
  const sha256Hash = req.body.sha256Hash || req.body.sha256_hash;

  if (!proofType || !fileName || !storageUrl) {
    return res.status(400).json({ success: false, error: 'proofType, fileName, and storageUrl are required' });
  }

  try {
    const { rows } = await pool.evidence.query(`
      INSERT INTO event_proofs (event_id, proof_type, file_name, storage_url, sha256_hash, verified)
      VALUES ($1, $2, $3, $4, $5, true)
      RETURNING *;
    `, [id, proofType, fileName, storageUrl, sha256Hash || '']);

    res.json({ success: true, data: rows[0], message: 'Proof attached successfully' });
  } catch (err) {
    console.error('Attach proof error:', err.message);
    res.status(500).json({ success: false, error: err.message });
  }
}

router.post('/:id/proof', attachProofHandler);
router.post('/:id/proofs', attachProofHandler);

// ── POST & PATCH /api/events/:id/status (Event Evidence Gate EVD-07) ────────
async function updateEventStatusHandler(req, res) {
  await ensureTables();
  const { id } = req.params;
  const newStatus = req.body.newStatus || req.body.status;

  if (!['SCHEDULED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'].includes(newStatus)) {
    return res.status(400).json({ success: false, error: 'Invalid event status' });
  }

  try {
    if (newStatus === 'COMPLETED') {
      const { rows: proofs } = await pool.evidence.query(
        'SELECT proof_type FROM event_proofs WHERE event_id = $1;',
        [id]
      );

      const proofTypes = proofs.map((p) => p.proof_type);
      const missing = [];
      if (!proofTypes.includes('ATTENDANCE')) missing.push('Attendance Sheet (ATTENDANCE)');
      if (!proofTypes.includes('GEOTAG_PHOTO')) missing.push('Geotagged Photo (GEOTAG_PHOTO)');
      if (!proofTypes.includes('REPORT')) missing.push('Activity Report (REPORT)');

      if (missing.length > 0) {
        return res.status(422).json({
          success: false,
          gate: 'EVD-07',
          error: `Event Evidence Gate EVD-07 Violation: Cannot transition event to COMPLETED. Mandatory evidence attachments missing: ${missing.join(', ')}.`,
          missingProofs: missing,
        });
      }
    }

    const { rows } = await pool.evidence.query(
      'UPDATE department_events SET status = $1 WHERE id = $2 RETURNING *;',
      [newStatus, id]
    );

    res.json({
      success: true,
      data: rows[0],
      message: `Event transitioned to ${newStatus} with full Evidence Gate compliance.`,
    });
  } catch (err) {
    console.error('Update event status error:', err.message);
    res.status(500).json({ success: false, error: err.message });
  }
}

router.post('/:id/status', updateEventStatusHandler);
router.patch('/:id/status', updateEventStatusHandler);

// ── GET /api/events/calendar.ics (WRK-01) ──────────────────────
const { generateIcsCalendarFeed } = require('../services/calendarExportService');

router.get('/calendar.ics', async (req, res) => {
  await ensureTables();
  try {
    const { rows } = await pool.evidence.query('SELECT * FROM department_events ORDER BY start_date ASC LIMIT 100');
    const icsContent = generateIcsCalendarFeed(rows);

    res.setHeader('Content-Type', 'text/calendar; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="accreditation_calendar.ics"');
    res.send(icsContent);
  } catch (err) {
    console.error('calendar.ics error:', err);
    res.status(500).send('Error generating calendar feed');
  }
});

module.exports = router;
