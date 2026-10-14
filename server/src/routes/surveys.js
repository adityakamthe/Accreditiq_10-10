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
const pool = require('../db/pool');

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

module.exports = router;
