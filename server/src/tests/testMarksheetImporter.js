/**
 * AccreditIQ — TDD Test Suite for Bulk Excel Marksheet Importer & Attainment Engine (OUT-03)
 *
 * Verifies:
 * 1. Multi-format marksheet parsing (CO-wise, Question-wise, Component-wise)
 * 2. Data validation: roll numbers, score bounds, out-of-range error detection
 * 3. Individual student and cohort-level CO attainment calculation (Level 0-3)
 * 4. DPDP Act compliant AES-256-GCM envelope encryption of student PII
 * 5. REST endpoints:
 *    - POST /api/academic/marksheet/parse
 *    - POST /api/academic/marksheet/commit
 *    - GET  /api/academic/courses/:courseId/assessments
 */

'use strict';

const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../../.env') });
const assert = require('assert');
const express = require('express');
const http = require('http');
const pool = require('../db/pool');
const academicRouter = require('../routes/academic');
const marksheetImporter = require('../services/marksheetImporter');
const { signAccessJWT, decryptPII } = require('../services/authCrypto');

// Sample Marksheet 1: CO-wise direct breakdown
const SAMPLE_CO_MARKSHEET_CSV = `
Roll No,Student Name,CO1 [Max: 20],CO2 [Max: 20],CO3 [Max: 20],CO4 [Max: 20]
101,Aarav Sharma,18,17,16,19
102,Diya Patel,15,14,16,15
103,Rohan Kulkarni,12,11,10,13
104,Ananya Deshmukh,19,18,20,17
105,Vihaan Joshi,8,9,7,10
`;

// Sample Marksheet 2: Question-to-CO mapped rubric
const SAMPLE_QUESTION_MARKSHEET_CSV = `
Roll No,Student Name,Q1a_CO1 [Max: 5],Q1b_CO2 [Max: 5],Q2a_CO3 [Max: 10],Q2b_CO4 [Max: 10]
201,Aditya Kamthe,5,4,9,8
202,Priya Nair,4,5,8,9
203,Siddharth Patil,2,1,4,3
`;

async function runTests() {
  console.log('\n🧪 ========================================================');
  console.log('🧪 RUNNING TDD TESTS: BULK MARKSHEET IMPORTER (OUT-03)');
  console.log('🧪 ========================================================\n');

  let passed = 0;
  let failed = 0;

  async function testAsync(name, fn) {
    try {
      await fn();
      console.log(`  ✅ PASS: ${name}`);
      passed++;
    } catch (e) {
      console.error(`  ❌ FAIL: ${name} ->`, e.message);
      failed++;
    }
  }

  const testTenantId = 'c888e8b4-4dc6-431e-9238-8344b2d26d50';
  let testCourseId = null;

  try {
    // -----------------------------------------------------------------
    // TEST 1: Service Unit Test - parseMarksheetCsvOrText (CO-wise)
    // -----------------------------------------------------------------
    await testAsync('parseMarksheetCsvOrText parses CO-wise marksheet and calculates cohort attainment', async () => {
      const parsed = marksheetImporter.parseMarksheetCsvOrText(SAMPLE_CO_MARKSHEET_CSV, { targetThreshold: 60 });
      assert.strictEqual(parsed.totalStudents, 5, 'Should parse 5 students');
      assert.strictEqual(parsed.students.length, 5);

      const first = parsed.students[0];
      assert.strictEqual(first.rollNo, '101');
      assert.strictEqual(first.name, 'Aarav Sharma');
      assert.strictEqual(first.totalScore, 70); // 18 + 17 + 16 + 19
      assert.strictEqual(first.maxScore, 80);
      assert.strictEqual(first.percentage, 87.5);
      assert.strictEqual(first.coAttainments['CO1'].score, 18);
      assert.strictEqual(first.coAttainments['CO1'].attained, true);

      // Verify Cohort Summary
      assert.ok(parsed.cohortSummary.coAttainment['CO1'], 'Should have CO1 cohort attainment');
      // Threshold is 60% of 20 = 12 marks.
      // 101: 18 (>=12: yes)
      // 102: 15 (>=12: yes)
      // 103: 12 (>=12: yes)
      // 104: 19 (>=12: yes)
      // 105: 8  (>=12: no)
      // 4 out of 5 students = 80% attained -> NBA Attainment Level 3
      const co1Summary = parsed.cohortSummary.coAttainment['CO1'];
      assert.strictEqual(co1Summary.attainedCount, 4);
      assert.strictEqual(co1Summary.attainedPercentage, 80);
      assert.strictEqual(co1Summary.nbaLevel, 3, 'Expected Level 3 (>=70%)');
    });

    // -----------------------------------------------------------------
    // TEST 2: Question-wise rubric parsing & out-of-range detection
    // -----------------------------------------------------------------
    await testAsync('parseMarksheetCsvOrText aggregates question-wise scores to COs and catches invalid marks', async () => {
      const parsed = marksheetImporter.parseMarksheetCsvOrText(SAMPLE_QUESTION_MARKSHEET_CSV, { targetThreshold: 60 });
      assert.strictEqual(parsed.totalStudents, 3);
      assert.strictEqual(parsed.students[0].coAttainments['CO1'].score, 5);
      assert.strictEqual(parsed.students[0].coAttainments['CO2'].score, 4);
      assert.strictEqual(parsed.students[0].coAttainments['CO3'].score, 9);
      assert.strictEqual(parsed.students[0].coAttainments['CO4'].score, 8);

      // Test out-of-range score
      const badCsv = `
Roll No,Student Name,CO1 [Max: 20]
301,Invalid Mark,25
302,Negative Mark,-5
      `;
      const badParsed = marksheetImporter.parseMarksheetCsvOrText(badCsv);
      assert.ok(badParsed.warnings.length >= 2, 'Should detect 2 out-of-range mark warnings');
    });

    // -----------------------------------------------------------------
    // TEST 3: REST Endpoint POST /api/academic/marksheet/parse
    // -----------------------------------------------------------------
    const app = express();
    app.use(express.json());
    app.use('/api/academic', academicRouter);

    const server = http.createServer(app);
    await new Promise(r => server.listen(0, r));
    const port = server.address().port;

    function api(method, urlPath, body = null, token = null) {
      return new Promise((resolve, reject) => {
        const data = body ? JSON.stringify(body) : null;
        const headers = { 'Content-Type': 'application/json' };
        if (data) headers['Content-Length'] = Buffer.byteLength(data);
        if (token) headers['Authorization'] = `Bearer ${token}`;

        const req = http.request({
          hostname: '127.0.0.1',
          port,
          path: urlPath,
          method,
          headers,
        }, (res) => {
          let raw = '';
          res.on('data', c => raw += c);
          res.on('end', () => {
            let parsed;
            try { parsed = JSON.parse(raw); } catch { parsed = raw; }
            resolve({ status: res.statusCode, data: parsed });
          });
        });
        req.on('error', reject);
        if (data) req.write(data);
        req.end();
      });
    }

    const testToken = signAccessJWT({
      userId: '87e39947-cf8f-447c-96d0-838d6f1c9647',
      tenantId: testTenantId,
      role: 'director',
    }, 600);

    // Fetch or create a course for testing commit
    const cRes = await pool.academic.query('SELECT id FROM courses WHERE tenant_id = $1 LIMIT 1', [testTenantId]);
    assert.ok(cRes.rows.length > 0, 'Must have at least one course in test tenant');
    testCourseId = cRes.rows[0].id;

    await testAsync('POST /api/academic/marksheet/parse returns structured preview and attainment', async () => {
      const res = await api('POST', '/api/academic/marksheet/parse', {
        csvText: SAMPLE_CO_MARKSHEET_CSV,
        targetThreshold: 60,
      }, testToken);

      assert.strictEqual(res.status, 200, `Expected 200, got ${res.status}: ${JSON.stringify(res.data)}`);
      assert.strictEqual(res.data.success, true);
      assert.strictEqual(res.data.totalStudents, 5);
      assert.ok(res.data.cohortSummary);
      assert.ok(res.data.cohortSummary.coAttainment['CO1']);
    });

    // -----------------------------------------------------------------
    // TEST 4: POST /api/academic/marksheet/commit & AES-256 PII Encryption
    // -----------------------------------------------------------------
    await testAsync('POST /api/academic/marksheet/commit persists assessments with AES-256 encrypted PII', async () => {
      const parsed = marksheetImporter.parseMarksheetCsvOrText(SAMPLE_CO_MARKSHEET_CSV, { targetThreshold: 60 });

      const commitRes = await api('POST', '/api/academic/marksheet/commit', {
        courseId: testCourseId,
        examType: 'in_sem_1',
        students: parsed.students,
        cohortSummary: parsed.cohortSummary,
      }, testToken);

      assert.strictEqual(commitRes.status, 201, `Expected 201 Created, got ${commitRes.status}: ${JSON.stringify(commitRes.data)}`);
      assert.strictEqual(commitRes.data.success, true);
      assert.strictEqual(commitRes.data.count, 5);

      // Verify records in database
      const rows = await pool.academic.query(`
        SELECT id, score, max_score, attainment_percentage, encrypted_student_pii
        FROM student_assessments
        WHERE course_id = $1 AND exam_type = 'in_sem_1'
        ORDER BY score DESC
      `, [testCourseId]);

      assert.strictEqual(rows.rows.length, 5, 'Must have 5 inserted assessment records');
      assert.ok(rows.rows[0].encrypted_student_pii, 'PII must be stored in encrypted format');
      assert.ok(rows.rows[0].encrypted_student_pii.includes(':'), 'AES-256-GCM format must contain IV:Tag:Cipher');

      // Decrypt and verify PII
      const decrypted = JSON.parse(decryptPII(rows.rows[0].encrypted_student_pii));
      assert.ok(decrypted.rollNo, 'Decrypted payload must contain rollNo');
      assert.ok(decrypted.name, 'Decrypted payload must contain student name');

      // Verify audit log entry in aiq_ops.activity_log
      const opsLog = await pool.ops.query(`
        SELECT action, entity, payload FROM activity_log
        WHERE tenant_id = $1 AND action = 'MARKSHEET_COMMITTED'
        ORDER BY sequence_num DESC LIMIT 1
      `, [testTenantId]);
      assert.strictEqual(opsLog.rows.length, 1, 'Audit log must record marksheet commit');
    });

    // -----------------------------------------------------------------
    // TEST 5: GET /api/academic/courses/:courseId/assessments
    // -----------------------------------------------------------------
    await testAsync('GET /api/academic/courses/:courseId/assessments returns decrypted cohort report', async () => {
      const res = await api('GET', `/api/academic/courses/${testCourseId}/assessments?examType=in_sem_1`, null, testToken);
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.data.success, true);
      assert.strictEqual(res.data.assessments.length, 5);
      assert.ok(res.data.assessments[0].student.rollNo, 'Response must expose decrypted rollNo to authorized caller');
      assert.ok(res.data.assessments[0].student.name, 'Response must expose decrypted name to authorized caller');
    });

    server.close();
  } finally {
    // Cleanup committed test assessments
    if (testCourseId) {
      await pool.academic.query('DELETE FROM student_assessments WHERE course_id = $1 AND exam_type = $2', [testCourseId, 'in_sem_1']).catch(() => {});
    }
  }

  console.log('\n========================================================');
  console.log(`TOTAL TESTS: ${passed + failed} | PASSED: ${passed} | FAILED: ${failed}`);
  console.log('========================================================\n');

  if (failed > 0) process.exit(1);
  process.exit(0);
}

runTests().catch(err => {
  console.error('Fatal test error:', err);
  process.exit(1);
});

