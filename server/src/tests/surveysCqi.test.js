'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const pool = require('../db/pool');

test('Survey Engine & CQI Database Operations', async (t) => {
  // Ensure tables exist before test
  await pool.academic.query(`
    CREATE TABLE IF NOT EXISTS stakeholder_surveys (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      survey_type VARCHAR(50) NOT NULL,
      title VARCHAR(255) NOT NULL,
      department_code VARCHAR(20) NOT NULL,
      academic_year VARCHAR(10) NOT NULL,
      course_id UUID,
      questions JSONB NOT NULL DEFAULT '[]',
      status VARCHAR(20) DEFAULT 'ACTIVE',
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
      status VARCHAR(30) DEFAULT 'OPEN',
      measured_next_cycle_attainment NUMERIC(5,2),
      delta_improvement NUMERIC(5,2),
      proof_document_id UUID,
      created_at TIMESTAMPTZ DEFAULT NOW(),
      resolved_at TIMESTAMPTZ
    );
  `);

  // 1. Create a Course-Exit Survey
  const surveyRes = await pool.academic.query(`
    INSERT INTO stakeholder_surveys (survey_type, title, department_code, academic_year, questions)
    VALUES ('COURSE_EXIT', 'EE301 Power Systems I - Course Exit Survey', 'EE', '2024-25', $1)
    RETURNING *;
  `, [JSON.stringify([
    { id: 'Q1', text: 'Course objectives were clearly stated.', scale: '1-5' },
    { id: 'Q2', text: 'Laboratory assignments reinforced learning.', scale: '1-5' },
  ])]);

  assert.equal(surveyRes.rows.length, 1);
  const survey = surveyRes.rows[0];
  assert.equal(survey.survey_type, 'COURSE_EXIT');

  // 2. Submit 2 student responses with Likert scores
  await pool.academic.query(`
    INSERT INTO survey_responses (survey_id, respondent_category, ratings, comments)
    VALUES
      ($1, 'STUDENT', '{"Q1": 5, "Q2": 4}', 'Great practical experience'),
      ($1, 'STUDENT', '{"Q1": 4, "Q2": 4}', 'Well structured tests');
  `, [survey.id]);

  // 3. Compute aggregate indirect attainment
  const respRes = await pool.academic.query('SELECT ratings FROM survey_responses WHERE survey_id = $1', [survey.id]);
  assert.equal(respRes.rows.length, 2);

  let totalScore = 0;
  let totalCount = 0;
  for (const r of respRes.rows) {
    for (const v of Object.values(r.ratings)) {
      totalScore += v;
      totalCount += 1;
    }
  }
  const avgLikert = totalScore / totalCount; // (5 + 4 + 4 + 4) / 4 = 17 / 4 = 4.25
  assert.equal(avgLikert, 4.25);
  const indirectAttainmentPct = avgLikert * 20; // 85%
  assert.equal(indirectAttainmentPct, 85);

  // 4. CQI: Raise an Action Taken Report (ATR)
  const atrRes = await pool.academic.query(`
    INSERT INTO action_taken_reports (
      department_code, academic_year, target_code, observed_attainment,
      target_benchmark, gap_percentage, root_cause, corrective_action, custodian_name
    )
    VALUES ('EE', '2024-25', 'CO3.2', 51.5, 60.0, 8.5, 'Students struggled with boundary condition modeling in numerical problems', 'Conducted 6 remedial tutorial sessions and revised lab simulation sheets', 'Dr. S. K. Sharma')
    RETURNING *;
  `);

  assert.equal(atrRes.rows.length, 1);
  const atr = atrRes.rows[0];
  assert.equal(atr.status, 'OPEN');
  assert.equal(parseFloat(atr.gap_percentage), 8.5);

  // 5. CQI: Close ATR in subsequent cycle with measured delta
  const nextCycleAttainment = 64.2;
  const delta = parseFloat((nextCycleAttainment - parseFloat(atr.observed_attainment)).toFixed(2));
  assert.equal(delta, 12.7);

  const closeRes = await pool.academic.query(`
    UPDATE action_taken_reports
    SET
      measured_next_cycle_attainment = $1,
      delta_improvement = $2,
      status = 'CLOSED',
      resolved_at = NOW()
    WHERE id = $3
    RETURNING *;
  `, [nextCycleAttainment, delta, atr.id]);

  assert.equal(closeRes.rows[0].status, 'CLOSED');
  assert.equal(parseFloat(closeRes.rows[0].delta_improvement), 12.7);
});

test.after(async () => {
  await pool.academic.end();
});
