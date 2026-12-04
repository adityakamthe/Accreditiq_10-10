/**
 * AccreditIQ — Universal Stakeholder Survey Engine (STK-01)
 * 
 * Supports:
 * - Course-Exit Surveys (C2/C3 Indirect Attainment)
 * - Program-Exit Surveys (C3 PO Attainment)
 * - Alumni Surveys (C1 PEO Attainment)
 * - Employer Feedback (C1/C4 Industry Alignment)
 * - Faculty Feedback (C5 Appraisal & Support)
 * 
 * Features:
 * - Deterministic Likert-scale scoring (1–5) translated to attainment percentage.
 * - Anonymous response submission with unique UUID.
 * - Aggregate telemetry feeding directly into Indirect CO/PO calculations.
 */

'use strict';

const express = require('express');
const router = express.Router();
const crypto = require('crypto');
const pool = require('../db/pool');
const {
  issuePublicToken,
  verifyPublicToken,
  getPortalContextSummary,
} = require('../services/stakeholderPortalService');

// Ensure survey tables exist
let tablesReady = false;
async function ensureSurveyTables() {
  if (tablesReady) return;
  try {
    await pool.academic.query(`
      CREATE TABLE IF NOT EXISTS stakeholder_surveys (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        survey_type VARCHAR(50) NOT NULL CHECK (survey_type IN ('COURSE_EXIT', 'PROGRAM_EXIT', 'ALUMNI', 'EMPLOYER', 'FACULTY')),
        title VARCHAR(255) NOT NULL,
        department_code VARCHAR(20) NOT NULL,
        academic_year VARCHAR(10) NOT NULL,
        course_id UUID,
        questions JSONB NOT NULL DEFAULT '[]',
        status VARCHAR(20) DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'CLOSED')),
        created_at TIMESTAMPTZ DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS survey_responses (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        survey_id UUID NOT NULL REFERENCES stakeholder_surveys(id) ON DELETE CASCADE,
        respondent_category VARCHAR(50) NOT NULL,
        ratings JSONB NOT NULL DEFAULT '{}',
        comments TEXT,
        submitted_at TIMESTAMPTZ DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS survey_public_tokens (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        tenant_id UUID,
        survey_id UUID NOT NULL REFERENCES stakeholder_surveys(id) ON DELETE CASCADE,
        token_hash VARCHAR(64) UNIQUE NOT NULL,
        target_role VARCHAR(40) NOT NULL DEFAULT 'STUDENT',
        max_uses INTEGER DEFAULT 500,
        use_count INTEGER DEFAULT 0,
        expires_at TIMESTAMPTZ NOT NULL,
        created_at TIMESTAMPTZ DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS stakeholder_portal_submissions (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        tenant_id UUID,
        portal_type VARCHAR(30) NOT NULL CHECK (portal_type IN ('student', 'alumni', 'employer')),
        token_hash VARCHAR(64) NOT NULL,
        submitter_name VARCHAR(200) NOT NULL,
        submitter_email VARCHAR(200),
        department_code VARCHAR(20) DEFAULT 'CE',
        payload JSONB NOT NULL DEFAULT '{}',
        proof_url TEXT,
        verified BOOLEAN DEFAULT false,
        submitted_at TIMESTAMPTZ DEFAULT NOW()
      );
    `);
    tablesReady = true;
  } catch (err) {
    console.warn('Could not initialize survey tables:', err.message);
  }
}

// ── GET /api/surveys ────────────────────────────────────────────────────────
router.get('/', async (req, res) => {
  await ensureSurveyTables();
  const { dept, type } = req.query;
  try {
    let q = `
      SELECT s.*,
        COUNT(r.id)::int as response_count,
        COALESCE(AVG((SELECT AVG(v::numeric) FROM jsonb_each_text(r.ratings) as t(k, v))), 0) as average_rating
      FROM stakeholder_surveys s
      LEFT JOIN survey_responses r ON r.survey_id = s.id
    `;
    const conditions = [];
    const params = [];

    if (dept) {
      params.push(dept);
      conditions.push(`s.department_code = $${params.length}`);
    }
    if (type) {
      params.push(type);
      conditions.push(`s.survey_type = $${params.length}`);
    }

    if (conditions.length > 0) {
      q += ' WHERE ' + conditions.join(' AND ');
    }
    q += ' GROUP BY s.id ORDER BY s.created_at DESC;';

    const { rows } = await pool.academic.query(q, params);
    res.json({ success: true, data: rows });
  } catch (err) {
    console.error('GET /api/surveys error:', err.message);
    res.status(500).json({ success: false, error: err.message });
  }
});

// ── POST /api/surveys ───────────────────────────────────────────────────────
router.post('/', async (req, res) => {
  await ensureSurveyTables();
  const { surveyType, title, departmentCode, academicYear, courseId, questions } = req.body;

  if (!surveyType || !title || !departmentCode) {
    return res.status(400).json({ success: false, error: 'surveyType, title, and departmentCode are required.' });
  }

  const defaultQuestions = questions || [
    { id: 'Q1', text: 'Course objectives and outcomes were clearly explained at the semester beginning.', scale: '1-5' },
    { id: 'Q2', text: 'Laboratory assignments and practical experiments effectively reinforced theoretical concepts.', scale: '1-5' },
    { id: 'Q3', text: 'Internal assessments, tutorials, and tests were well-aligned with Course Outcomes.', scale: '1-5' },
    { id: 'Q4', text: 'The course improved problem-solving skills and critical analytical thinking.', scale: '1-5' },
  ];

  try {
    const { rows } = await pool.academic.query(`
      INSERT INTO stakeholder_surveys (survey_type, title, department_code, academic_year, course_id, questions)
      VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING *;
    `, [surveyType, title, departmentCode, academicYear || '2024-25', courseId || null, JSON.stringify(defaultQuestions)]);

    res.json({ success: true, data: rows[0], message: 'Survey created successfully.' });
  } catch (err) {
    console.error('POST /api/surveys error:', err.message);
    res.status(500).json({ success: false, error: err.message });
  }
});

// ── POST /api/surveys/:id/response ──────────────────────────────────────────
router.post('/:id/response', async (req, res) => {
  await ensureSurveyTables();
  const { id } = req.params;
  const { ratings, respondentCategory, comments } = req.body;

  if (!ratings || typeof ratings !== 'object') {
    return res.status(400).json({ success: false, error: 'Ratings map is required.' });
  }

  try {
    const { rows } = await pool.academic.query(`
      INSERT INTO survey_responses (survey_id, respondent_category, ratings, comments)
      VALUES ($1, $2, $3, $4)
      RETURNING *;
    `, [id, respondentCategory || 'STUDENT', JSON.stringify(ratings), comments || '']);

    res.json({ success: true, data: rows[0], message: 'Survey response submitted successfully.' });
  } catch (err) {
    console.error('POST response error:', err.message);
    res.status(500).json({ success: false, error: err.message });
  }
});

// ── GET /api/surveys/:id/summary ────────────────────────────────────────────
router.get('/:id/summary', async (req, res) => {
  await ensureSurveyTables();
  const { id } = req.params;
  try {
    const surveyRes = await pool.academic.query('SELECT * FROM stakeholder_surveys WHERE id = $1', [id]);
    if (!surveyRes.rows.length) {
      return res.status(404).json({ success: false, error: 'Survey not found.' });
    }
    const survey = surveyRes.rows[0];

    const responsesRes = await pool.academic.query('SELECT * FROM survey_responses WHERE survey_id = $1', [id]);
    const responses = responsesRes.rows;

    let totalScore = 0;
    let totalItems = 0;
    const questionAverages = {};

    for (const r of responses) {
      const ratings = r.ratings || {};
      for (const [qid, val] of Object.entries(ratings)) {
        const num = parseFloat(val) || 0;
        if (!questionAverages[qid]) questionAverages[qid] = { sum: 0, count: 0 };
        questionAverages[qid].sum += num;
        questionAverages[qid].count += 1;
        totalScore += num;
        totalItems += 1;
      }
    }

    const overallAvg = totalItems > 0 ? parseFloat((totalScore / totalItems).toFixed(2)) : 0;
    // Map 1-5 Likert scale to percentage (1 -> 20%, 5 -> 100%)
    const attainmentPct = parseFloat((overallAvg * 20).toFixed(2));

    const itemBreakdown = {};
    for (const [qid, data] of Object.entries(questionAverages)) {
      itemBreakdown[qid] = data.count > 0 ? parseFloat((data.sum / data.count).toFixed(2)) : 0;
    }

    res.json({
      success: true,
      data: {
        survey,
        responseCount: responses.length,
        overallAverageLikert: overallAvg,
        indirectAttainmentPct: attainmentPct,
        questionBreakdown: itemBreakdown,
      },
    });
  } catch (err) {
    console.error('GET survey summary error:', err.message);
    res.status(500).json({ success: false, error: err.message });
  }
});

// ── POST /api/surveys/:id/public-token (STK-01 Public Survey Link) ──────────
router.post('/:id/public-token', async (req, res) => {
  await ensureSurveyTables();
  const { id } = req.params;
  const { targetRole = 'STUDENT', validHours = 72, maxUses = 500 } = req.body || {};

  try {
    const sRes = await pool.academic.query('SELECT * FROM stakeholder_surveys WHERE id = $1', [id]);
    if (!sRes.rows.length) {
      return res.status(404).json({ success: false, error: 'Survey not found.' });
    }

    const issued = issuePublicToken({
      kind: 'survey',
      targetId: id,
      targetRole,
      departmentCode: sRes.rows[0].department_code,
      tenantId: req.user?.tenant_id || null,
      validHours,
    });

    await pool.academic.query(
      `INSERT INTO survey_public_tokens (tenant_id, survey_id, token_hash, target_role, max_uses, expires_at)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [req.user?.tenant_id || null, id, issued.tokenHash, targetRole, maxUses, issued.expiresAt]
    );

    res.status(201).json({
      success: true,
      token: issued.token,
      publicUrl: `/survey/${issued.token}`,
      expiresAt: issued.expiresAt,
    });
  } catch (err) {
    console.error('POST public-token error:', err.message);
    res.status(500).json({ success: false, error: err.message });
  }
});

// ── GET /api/surveys/public/:token (Zero-Login Survey Fetch) ─────────────────
router.get('/public/:token', async (req, res) => {
  await ensureSurveyTables();
  try {
    const decoded = verifyPublicToken(req.params.token);
    if (decoded.kind !== 'survey' || !decoded.targetId) {
      return res.status(400).json({ success: false, error: 'Invalid survey token type.' });
    }

    const tokenHash = crypto.createHash('sha256').update(req.params.token).digest('hex');
    const tokRes = await pool.academic.query(
      'SELECT * FROM survey_public_tokens WHERE token_hash = $1',
      [tokenHash]
    );
    if (tokRes.rows.length && tokRes.rows[0].use_count >= tokRes.rows[0].max_uses) {
      return res.status(410).json({ success: false, error: 'Survey link usage limit reached.' });
    }

    const sRes = await pool.academic.query('SELECT * FROM stakeholder_surveys WHERE id = $1', [decoded.targetId]);
    if (!sRes.rows.length) {
      return res.status(404).json({ success: false, error: 'Survey no longer exists.' });
    }

    res.json({
      success: true,
      survey: sRes.rows[0],
      targetRole: decoded.targetRole,
      expiresAt: new Date(decoded.exp).toISOString(),
    });
  } catch (err) {
    const status = /expired/i.test(err.message) ? 410 : 401;
    res.status(status).json({ success: false, error: err.message });
  }
});

// ── POST /api/surveys/public/:token/submit (Zero-Login Response Submit) ──────
router.post('/public/:token/submit', async (req, res) => {
  await ensureSurveyTables();
  try {
    const decoded = verifyPublicToken(req.params.token);
    const { ratings, comments } = req.body || {};
    if (!ratings || typeof ratings !== 'object' || Object.keys(ratings).length === 0) {
      return res.status(400).json({ success: false, error: 'Ratings object is required.' });
    }

    const tokenHash = crypto.createHash('sha256').update(req.params.token).digest('hex');
    await pool.academic.query(
      'UPDATE survey_public_tokens SET use_count = use_count + 1 WHERE token_hash = $1',
      [tokenHash]
    ).catch(() => {});

    const ins = await pool.academic.query(
      `INSERT INTO survey_responses (survey_id, respondent_category, ratings, comments)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [decoded.targetId, decoded.targetRole || 'STUDENT', JSON.stringify(ratings), comments || '']
    );

    const allRes = await pool.academic.query(
      'SELECT ratings FROM survey_responses WHERE survey_id = $1',
      [decoded.targetId]
    );
    let total = 0;
    let count = 0;
    for (const r of allRes.rows) {
      for (const v of Object.values(r.ratings || {})) {
        total += parseFloat(v) || 0;
        count += 1;
      }
    }
    const overallAverageLikert = count > 0 ? parseFloat((total / count).toFixed(2)) : 0;
    const indirectAttainmentPct = parseFloat((overallAverageLikert * 20).toFixed(2));

    res.json({
      success: true,
      response: ins.rows[0],
      overallAverageLikert,
      indirectAttainmentPct,
    });
  } catch (err) {
    const status = /expired/i.test(err.message) ? 410 : 401;
    res.status(status).json({ success: false, error: err.message });
  }
});

// ── POST /api/surveys/portal-token (STK-02 / STK-03 / STK-04) ────────────────
router.post('/portal-token', async (req, res) => {
  await ensureSurveyTables();
  const { portalType = 'student', departmentCode = 'CE', validHours = 168 } = req.body || {};
  if (!['student', 'alumni', 'employer'].includes(portalType)) {
    return res.status(400).json({ success: false, error: 'portalType must be student, alumni, or employer.' });
  }

  const issued = issuePublicToken({
    kind: 'portal',
    portalType,
    departmentCode,
    tenantId: req.user?.tenant_id || null,
    validHours,
  });

  res.status(201).json({
    success: true,
    portalType,
    token: issued.token,
    portalUrl: `/portal/${portalType}/${issued.token}`,
    expiresAt: issued.expiresAt,
  });
});

// ── GET /api/surveys/portals/submissions (Coordinator Review Feed) ───────────
router.get('/portals/submissions', async (req, res) => {
  await ensureSurveyTables();
  try {
    const { portalType } = req.query;
    let q = 'SELECT * FROM stakeholder_portal_submissions';
    const params = [];
    if (portalType) {
      params.push(portalType);
      q += ' WHERE portal_type = $1';
    }
    q += ' ORDER BY submitted_at DESC LIMIT 100;';
    const { rows } = await pool.academic.query(q, params);
    res.json({ success: true, data: rows });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// ── GET /api/surveys/portal/:portalType/:token ───────────────────────────────
router.get('/portal/:portalType/:token', async (req, res) => {
  await ensureSurveyTables();
  try {
    const { portalType, token } = req.params;
    const decoded = verifyPublicToken(token);
    if (decoded.kind !== 'portal' || decoded.portalType !== portalType) {
      return res.status(403).json({ success: false, error: 'Token does not match requested portal type.' });
    }
    const ctx = await getPortalContextSummary(portalType, decoded);
    res.json({ success: true, ...ctx });
  } catch (err) {
    const status = /expired/i.test(err.message) ? 410 : 401;
    res.status(status).json({ success: false, error: err.message });
  }
});

// ── POST /api/surveys/portal/:portalType/:token/submit ───────────────────────
router.post('/portal/:portalType/:token/submit', async (req, res) => {
  await ensureSurveyTables();
  try {
    const { portalType, token } = req.params;
    const decoded = verifyPublicToken(token);
    if (decoded.kind !== 'portal' || decoded.portalType !== portalType) {
      return res.status(403).json({ success: false, error: 'Token does not match requested portal type.' });
    }

    const { submitterName, submitterEmail, payload = {}, proofUrl = null } = req.body || {};
    if (!submitterName || !String(submitterName).trim()) {
      return res.status(400).json({ success: false, error: 'submitterName is required.' });
    }

    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    const { rows } = await pool.academic.query(
      `INSERT INTO stakeholder_portal_submissions (tenant_id, portal_type, token_hash, submitter_name, submitter_email, department_code, payload, proof_url)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING *`,
      [
        decoded.tenantId || null,
        portalType,
        tokenHash,
        submitterName.trim(),
        submitterEmail || null,
        decoded.departmentCode || 'CE',
        JSON.stringify(payload),
        proofUrl,
      ]
    );

    res.status(201).json({
      success: true,
      submission: rows[0],
      message: `${portalType} portal update recorded successfully.`,
    });
  } catch (err) {
    const status = /expired/i.test(err.message) ? 410 : 401;
    res.status(status).json({ success: false, error: err.message });
  }
});

module.exports = router;
