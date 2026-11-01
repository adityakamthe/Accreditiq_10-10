/**
 * AccreditIQ — TDD Test Suite for Early-Warning Attainment Risk Engine (OUT-09, ML-6)
 *
 * Verifies:
 * 1. Student-level risk stratification (High Risk, Moderate Risk, On Track)
 * 2. Vulnerable Course Outcome (CO) detection (< 60% cohort threshold)
 * 3. Pedagogical remediation recommendations generation
 * 4. GET /api/academic/courses/:courseId/attainment-risk REST endpoint
 * 5. GET /api/academic/programs/:programId/early-warning-summary REST endpoint
 */

'use strict';

const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../../.env') });
const assert = require('assert');
const express = require('express');
const http = require('http');
const pool = require('../db/pool');
const academicRouter = require('../routes/academic');
const attainmentRiskService = require('../services/attainmentRiskService');
const { encryptPII, signAccessJWT } = require('../services/authCrypto');

async function runTests() {
  console.log('\n🧪 ========================================================');
  console.log('🧪 RUNNING TDD TESTS: ATTAINMENT RISK EARLY-WARNING (OUT-09)');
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
  let testProgramId = null;
  let testCourseId = null;

  try {
    // 1. Fetch Program in test tenant
    const pRes = await pool.academic.query('SELECT id FROM programs WHERE tenant_id = $1 LIMIT 1', [testTenantId]);
    assert.ok(pRes.rows.length > 0, 'Must have at least one program in test tenant');
    testProgramId = pRes.rows[0].id;

    // 2. Create test course with known outcomes and student assessments
    const cRes = await pool.academic.query(`
      INSERT INTO courses (id, tenant_id, program_id, code, title, semester, academic_year)
      VALUES (gen_random_uuid(), $1, $2, 'TEST_RISK_401', 'Distributed Cloud Systems', 7, '2026-2027')
      ON CONFLICT (program_id, code, academic_year) DO UPDATE SET title = EXCLUDED.title
      RETURNING id;
    `, [testTenantId, testProgramId]);
    testCourseId = cRes.rows[0].id;

    // Create 3 Course Outcomes
    await pool.academic.query(`
      INSERT INTO course_outcomes (id, tenant_id, course_id, co_number, statement, bloom_level)
      VALUES 
        (gen_random_uuid(), $1, $2, 'CO1', 'Understand cloud computing models', 'L2: Understand'),
        (gen_random_uuid(), $1, $2, 'CO2', 'Deploy microservices on Kubernetes', 'L3: Apply'),
        (gen_random_uuid(), $1, $2, 'CO3', 'Design distributed consensus algorithms', 'L6: Create')
    `, [testTenantId, testCourseId]);

    // Insert 4 Students into student_assessments:
    // Student 1 (On Track): 90% score, passes all COs
    // Student 2 (Moderate Risk): 52% score, fails CO3
    // Student 3 (High Risk): 35% score, fails CO1, CO2, CO3
    // Student 4 (High Risk): 40% score, fails CO2, CO3
    const studentsData = [
      {
        rollNo: 'R101',
        name: 'Top Student',
        score: 90,
        maxScore: 100,
        pct: 90,
        pii: {
          rollNo: 'R101',
          name: 'Top Student',
          coScores: {
            CO1: { score: 30, maxScore: 30 },
            CO2: { score: 35, maxScore: 35 },
            CO3: { score: 25, maxScore: 35 },
          },
        },
      },
      {
        rollNo: 'R102',
        name: 'Borderline Student',
        score: 52,
        maxScore: 100,
        pct: 52,
        pii: {
          rollNo: 'R102',
          name: 'Borderline Student',
          coScores: {
            CO1: { score: 22, maxScore: 30 }, // 73% (Pass)
            CO2: { score: 20, maxScore: 35 }, // 57% (Fail)
            CO3: { score: 10, maxScore: 35 }, // 28% (Fail)
          },
        },
      },
      {
        rollNo: 'R103',
        name: 'Failing Student A',
        score: 35,
        maxScore: 100,
        pct: 35,
        pii: {
          rollNo: 'R103',
          name: 'Failing Student A',
          coScores: {
            CO1: { score: 10, maxScore: 30 }, // Fail
            CO2: { score: 15, maxScore: 35 }, // Fail
            CO3: { score: 10, maxScore: 35 }, // Fail
          },
        },
      },
      {
        rollNo: 'R104',
        name: 'Failing Student B',
        score: 40,
        maxScore: 100,
        pct: 40,
        pii: {
          rollNo: 'R104',
          name: 'Failing Student B',
          coScores: {
            CO1: { score: 20, maxScore: 30 }, // Pass
            CO2: { score: 10, maxScore: 35 }, // Fail
            CO3: { score: 10, maxScore: 35 }, // Fail
          },
        },
      },
    ];

    for (const s of studentsData) {
      const encrypted = encryptPII(JSON.stringify(s.pii));
      await pool.academic.query(`
        INSERT INTO student_assessments (id, tenant_id, course_id, exam_type, score, max_score, attainment_percentage, encrypted_student_pii)
        VALUES (gen_random_uuid(), $1, $2, 'formative_test_1', $3, $4, $5, $6)
      `, [testTenantId, testCourseId, s.score, s.maxScore, s.pct, encrypted]);
    }

    // -----------------------------------------------------------------
    // TEST 1: Service Unit Test - computeCourseAttainmentRisk
    // -----------------------------------------------------------------
    await testAsync('computeCourseAttainmentRisk accurately stratifies risk and flags vulnerable COs', async () => {
      const report = await attainmentRiskService.computeCourseAttainmentRisk({
        tenantId: testTenantId,
        courseId: testCourseId,
        targetThreshold: 60,
      });

      assert.strictEqual(report.totalStudents, 4);
      assert.strictEqual(report.riskBreakdown.onTrackCount, 1, 'Expected 1 On Track student');
      assert.strictEqual(report.riskBreakdown.moderateRiskCount, 1, 'Expected 1 Moderate Risk student');
      assert.strictEqual(report.riskBreakdown.highRiskCount, 2, 'Expected 2 High Risk students');

      // Check Vulnerable COs
      // CO3: Only R101 passed (25/35 = 71%). R102, R103, R104 failed (<60%). Cohort pass = 1/4 = 25%.
      // Thus CO3 must be identified as a vulnerable CO!
      assert.ok(report.vulnerableCOs.length >= 1, 'Must detect at least 1 vulnerable CO');
      const co3Vulnerable = report.vulnerableCOs.find(v => v.coNumber === 'CO3');
      assert.ok(co3Vulnerable, 'CO3 must be in vulnerable CO list');
      assert.ok(co3Vulnerable.attainmentPercentage < 60);
      assert.ok(report.remediationPlan.length >= 1, 'Remediation plan must be generated');
    });

    // -----------------------------------------------------------------
    // TEST 2: REST Endpoint GET /api/academic/courses/:courseId/attainment-risk
    // -----------------------------------------------------------------
    const app = express();
    app.use(express.json());
    app.use('/api/academic', academicRouter);

    const server = http.createServer(app);
    await new Promise(r => server.listen(0, r));
    const port = server.address().port;

    function api(method, urlPath, token) {
      return new Promise((resolve, reject) => {
        const req = http.request({
          hostname: '127.0.0.1',
          port,
          path: urlPath,
          method,
          headers: {
            'Authorization': `Bearer ${token}`,
          },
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
        req.end();
      });
    }

    const testToken = signAccessJWT({
      userId: '87e39947-cf8f-447c-96d0-838d6f1c9647',
      tenantId: testTenantId,
      role: 'director',
    }, 600);

    await testAsync('GET /api/academic/courses/:courseId/attainment-risk returns risk report', async () => {
      const res = await api('GET', `/api/academic/courses/${testCourseId}/attainment-risk`, testToken);
      assert.strictEqual(res.status, 200, `Expected 200, got ${res.status}: ${JSON.stringify(res.data)}`);
      assert.strictEqual(res.data.success, true);
      assert.strictEqual(res.data.report.totalStudents, 4);
      assert.strictEqual(res.data.report.riskBreakdown.highRiskCount, 2);
    });

    // -----------------------------------------------------------------
    // TEST 3: REST Endpoint GET /api/academic/programs/:programId/early-warning-summary
    // -----------------------------------------------------------------
    await testAsync('GET /api/academic/programs/:programId/early-warning-summary returns program overview', async () => {
      const res = await api('GET', `/api/academic/programs/${testProgramId}/early-warning-summary`, testToken);
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.data.success, true);
      assert.ok(Array.isArray(res.data.courseRisks));
      assert.ok(res.data.summary);
    });

    server.close();
  } finally {
    // Cleanup test data
    if (testCourseId) {
      await pool.academic.query('DELETE FROM student_assessments WHERE course_id = $1', [testCourseId]).catch(() => {});
      await pool.academic.query('DELETE FROM course_outcomes WHERE course_id = $1', [testCourseId]).catch(() => {});
      await pool.academic.query('DELETE FROM courses WHERE id = $1', [testCourseId]).catch(() => {});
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

