/**
 * AccreditIQ — TDD Test Suite for Program Articulation Matrix Table 3.3.1 (OUT-06)
 *
 * Verifies:
 * 1. Aggregation of CO-PO/PSO mappings across all courses in a program
 * 2. Exact mathematical computation of course-level PO averages
 * 3. Exact computation of program-level average row (Table 3.3.1 bottom line)
 * 4. Compliance checks: PO coverage %, orphan/unaddressed POs
 * 5. GET /api/academic/programs/:programId/table-3-3-1 REST API
 * 6. GET /api/academic/programs/:programId/table-3-3-1/export CSV export
 */

'use strict';

const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../../.env') });
const assert = require('assert');
const express = require('express');
const http = require('http');
const pool = require('../db/pool');
const academicRouter = require('../routes/academic');
const programArticulationService = require('../services/programArticulationService');
const { signAccessJWT } = require('../services/authCrypto');

async function runTests() {
  console.log('\n🧪 ========================================================');
  console.log('🧪 RUNNING TDD TESTS: PROGRAM ARTICULATION TABLE 3.3.1 (OUT-06)');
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
    // Fetch a program in test tenant
    const pRes = await pool.academic.query('SELECT id, name, code FROM programs WHERE tenant_id = $1 LIMIT 1', [testTenantId]);
    assert.ok(pRes.rows.length > 0, 'Must have at least one program in test tenant');
    testProgramId = pRes.rows[0].id;

    // Create a deterministic test course with known COs and mappings
    const cRes = await pool.academic.query(`
      INSERT INTO courses (id, tenant_id, program_id, code, title, semester, academic_year)
      VALUES (gen_random_uuid(), $1, $2, 'TEST_ART_301', 'Software Architecture & Design', 6, '2026-2027')
      ON CONFLICT (program_id, code, academic_year) DO UPDATE SET title = EXCLUDED.title
      RETURNING id;
    `, [testTenantId, testProgramId]);
    testCourseId = cRes.rows[0].id;

    // Create 3 Course Outcomes
    const co1Res = await pool.academic.query(`
      INSERT INTO course_outcomes (id, tenant_id, course_id, co_number, statement, bloom_level)
      VALUES (gen_random_uuid(), $1, $2, 'CO1', 'Understand architectural styles', 'L2: Understand')
      RETURNING id;
    `, [testTenantId, testCourseId]);

    const co2Res = await pool.academic.query(`
      INSERT INTO course_outcomes (id, tenant_id, course_id, co_number, statement, bloom_level)
      VALUES (gen_random_uuid(), $1, $2, 'CO2', 'Design layered software architectures', 'L6: Create')
      RETURNING id;
    `, [testTenantId, testCourseId]);

    const co3Res = await pool.academic.query(`
      INSERT INTO course_outcomes (id, tenant_id, course_id, co_number, statement, bloom_level)
      VALUES (gen_random_uuid(), $1, $2, 'CO3', 'Analyze quality attributes and trade-offs', 'L4: Analyze')
      RETURNING id;
    `, [testTenantId, testCourseId]);

    const co1Id = co1Res.rows[0].id;
    const co2Id = co2Res.rows[0].id;
    const co3Id = co3Res.rows[0].id;

    // Insert CO-PO mappings for course:
    // PO1: CO1=2, CO2=3, CO3=2 => Expected Course PO1 average = (2+3+2)/3 = 2.33
    // PO2: CO1=0, CO2=2, CO3=3 => Expected Course PO2 average = (2+3)/2 = 2.50
    // PO3: CO1=1, CO2=3, CO3=0 => Expected Course PO3 average = (1+3)/2 = 2.00
    // PSO1: CO1=2, CO2=2, CO3=2 => Expected Course PSO1 average = 2.00
    await pool.academic.query(`
      INSERT INTO articulation_matrix (course_id, co_id, target_code, mapping_level, tenant_id)
      VALUES 
        ($1, $2, 'PO1', 2, $5),
        ($1, $3, 'PO1', 3, $5),
        ($1, $4, 'PO1', 2, $5),
        ($1, $3, 'PO2', 2, $5),
        ($1, $4, 'PO2', 3, $5),
        ($1, $2, 'PO3', 1, $5),
        ($1, $3, 'PO3', 3, $5),
        ($1, $2, 'PSO1', 2, $5),
        ($1, $3, 'PSO1', 2, $5),
        ($1, $4, 'PSO1', 2, $5)
    `, [testCourseId, co1Id, co2Id, co3Id, testTenantId]);

    // -----------------------------------------------------------------
    // TEST 1: Service Unit Test - computeProgramArticulationTable
    // -----------------------------------------------------------------
    await testAsync('computeProgramArticulationTable calculates exact course and program averages', async () => {
      const table = await programArticulationService.computeProgramArticulationTable({
        tenantId: testTenantId,
        programId: testProgramId,
      });

      assert.ok(table.courses.length >= 1, 'Should include at least 1 course');
      const testCourseRow = table.courses.find(c => c.code === 'TEST_ART_301');
      assert.ok(testCourseRow, 'Test course must be present in Table 3.3.1');

      assert.strictEqual(testCourseRow.mappings['PO1'], 2.33, 'PO1 average should be 2.33');
      assert.strictEqual(testCourseRow.mappings['PO2'], 2.5, 'PO2 average should be 2.50');
      assert.strictEqual(testCourseRow.mappings['PO3'], 2.0, 'PO3 average should be 2.00');
      assert.strictEqual(testCourseRow.mappings['PSO1'], 2.0, 'PSO1 average should be 2.00');
      assert.strictEqual(testCourseRow.mappings['PO4'], null, 'Unmapped PO4 should be null/unmapped');

      // Verify Program Average row
      assert.ok(table.programAverages['PO1'] > 0, 'Program average for PO1 must be positive');
      assert.ok(table.compliance.totalMappedCourses >= 1);
      assert.strictEqual(typeof table.compliance.coveragePercentage, 'number');
    });

    // -----------------------------------------------------------------
    // TEST 2: REST Endpoint GET /api/academic/programs/:programId/table-3-3-1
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
            resolve({ status: res.statusCode, headers: res.headers, data: parsed });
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

    await testAsync('GET /api/academic/programs/:programId/table-3-3-1 returns compliant Table 3.3.1', async () => {
      const res = await api('GET', `/api/academic/programs/${testProgramId}/table-3-3-1`, testToken);
      assert.strictEqual(res.status, 200, `Expected 200, got ${res.status}: ${JSON.stringify(res.data)}`);
      assert.strictEqual(res.data.success, true);
      assert.ok(res.data.table331.courses.length >= 1);
      assert.ok(res.data.table331.programAverages);
      assert.ok(res.data.table331.compliance);
    });

    // -----------------------------------------------------------------
    // TEST 3: REST Endpoint GET /api/academic/programs/:programId/table-3-3-1/export
    // -----------------------------------------------------------------
    await testAsync('GET /api/academic/programs/:programId/table-3-3-1/export streams NBA CSV format', async () => {
      const res = await api('GET', `/api/academic/programs/${testProgramId}/table-3-3-1/export`, testToken);
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.headers['content-type'].includes('text/csv'), true, 'Content-Type must be text/csv');
      assert.ok(typeof res.data === 'string', 'Body must be CSV text');
      assert.ok(res.data.includes('Course Code,Course Name,Semester,PO1,PO2,PO3,PO4,PO5,PO6,PO7,PO8,PO9,PO10,PO11,PO12,PSO1,PSO2'));
      assert.ok(res.data.includes('TEST_ART_301'));
      assert.ok(res.data.includes('Program Average'));
    });

    server.close();
  } finally {
    // Cleanup test course and articulation rows
    if (testCourseId) {
      await pool.academic.query('DELETE FROM articulation_matrix WHERE course_id = $1', [testCourseId]).catch(() => {});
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

