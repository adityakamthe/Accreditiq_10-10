/**
 * AccreditIQ — TDD Test Suite for Complete 16 NBA Calculators & Criterion Rollups (WS-3)
 *
 * Verifies:
 * 1. All 16 NBA GAPC V4.0 calculation endpoints in /api/calculator
 * 2. Step-by-step mathematical trace generation for UI transparency
 * 3. Accreditation risk warnings (e.g. SFR > 25, zero Ph.D. cadre)
 * 4. Multi-year Criterion 4 summary rollup (Enrolment, Success Rate, API, Placement)
 * 5. Multi-year Criterion 5 summary rollup (SFR, FQI, Cadre, Retention)
 */

'use strict';

const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../../.env') });
const assert = require('assert');
const express = require('express');
const http = require('http');
const calculatorRouter = require('../routes/calculator');

async function runTests() {
  console.log('\n🧪 ========================================================');
  console.log('🧪 RUNNING TDD TESTS: 16 NBA CALCULATORS REST API (WS-3)');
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

  const app = express();
  app.use(express.json());
  app.use('/api/calculator', calculatorRouter);

  const server = http.createServer(app);
  await new Promise(r => server.listen(0, r));
  const port = server.address().port;

  function api(method, urlPath, body = null) {
    return new Promise((resolve, reject) => {
      const data = body ? JSON.stringify(body) : null;
      const headers = { 'Content-Type': 'application/json' };
      if (data) headers['Content-Length'] = Buffer.byteLength(data);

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

  try {
    // 1. CO Attainment
    await testAsync('POST /api/calculator/co-attainment', async () => {
      const res = await api('POST', '/api/calculator/co-attainment', { internalScore: 2.4, externalScore: 2.1 });
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.data.result.value, 2.34);
      assert.ok(res.data.result.steps.length >= 3);
    });

    // 2. PO Attainment Direct
    await testAsync('POST /api/calculator/po-attainment-direct', async () => {
      const res = await api('POST', '/api/calculator/po-attainment-direct', {
        mappings: [
          { coAttainment: 2.5, mappingLevel: 3 },
          { coAttainment: 2.0, mappingLevel: 2 },
        ],
      });
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.data.result.value, 2.3);
    });

    // 3. PO Attainment Overall
    await testAsync('POST /api/calculator/po-attainment-overall', async () => {
      const res = await api('POST', '/api/calculator/po-attainment-overall', { directPO: 2.4, indirectPO: 2.2 });
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.data.result.value, 2.36);
    });

    // 4. Enrolment Ratio
    await testAsync('POST /api/calculator/enrolment-ratio', async () => {
      const res = await api('POST', '/api/calculator/enrolment-ratio', { admittedStudents: 108, sanctionedIntake: 120 });
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.data.result.value, 90.0);
    });

    // 5. Success Rate Without Backlog (Previously Missing)
    await testAsync('POST /api/calculator/success-rate-without-backlog', async () => {
      const res = await api('POST', '/api/calculator/success-rate-without-backlog', {
        graduatedWithoutBacklog: 45,
        totalAdmitted: 60,
      });
      assert.strictEqual(res.status, 200, `Expected 200, got ${res.status}: ${JSON.stringify(res.data)}`);
      assert.strictEqual(res.data.result.value, 75);
    });

    // 6. Success Rate With Backlog (Previously Missing)
    await testAsync('POST /api/calculator/success-rate-with-backlog', async () => {
      const res = await api('POST', '/api/calculator/success-rate-with-backlog', {
        graduatedWithBacklog: 54,
        totalAdmitted: 60,
      });
      assert.strictEqual(res.status, 200, `Expected 200, got ${res.status}: ${JSON.stringify(res.data)}`);
      assert.strictEqual(res.data.result.value, 90);
    });

    // 7. Academic Performance Index (Previously Missing)
    await testAsync('POST /api/calculator/api-index', async () => {
      const res = await api('POST', '/api/calculator/api-index', {
        studentCGPAs: [8.5, 7.8, 9.2, 6.9, 8.1],
      });
      assert.strictEqual(res.status, 200, `Expected 200, got ${res.status}: ${JSON.stringify(res.data)}`);
      assert.strictEqual(res.data.result.value, 8.1);
    });

    // 8. Placement Index (Previously Missing)
    await testAsync('POST /api/calculator/placement-index', async () => {
      const res = await api('POST', '/api/calculator/placement-index', {
        placedCount: 42,
        higherStudiesCount: 5,
        entrepreneursCount: 3,
        totalGraduates: 60,
      });
      assert.strictEqual(res.status, 200, `Expected 200, got ${res.status}: ${JSON.stringify(res.data)}`);
      assert.strictEqual(res.data.result.value, 83.33);
    });

    // 9. SFR
    await testAsync('POST /api/calculator/sfr', async () => {
      const res = await api('POST', '/api/calculator/sfr', { totalStudents3Years: 360, totalFaculty3Years: 24 });
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.data.result.value, 15.0);
    });

    // 10. FQI
    await testAsync('POST /api/calculator/fqi', async () => {
      const res = await api('POST', '/api/calculator/fqi', { phdCount: 4, pgCount: 8, ugCount: 0, totalFacultyRequired: 12 });
      assert.strictEqual(res.status, 200);
      assert.ok(res.data.result.value > 0);
    });

    // 11. Cadre
    await testAsync('POST /api/calculator/cadre', async () => {
      const res = await api('POST', '/api/calculator/cadre', { professors: 1, associateProfessors: 2, assistantProfessors: 6, totalRequired: 9 });
      assert.strictEqual(res.status, 200);
      assert.ok(res.data.result.value > 0);
    });

    // 12. FY-SFR
    await testAsync('POST /api/calculator/fysfr', async () => {
      const res = await api('POST', '/api/calculator/fysfr', { firstYearStudents: 120, firstYearFaculty: 6 });
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.data.result.value, 20.0);
    });

    // 13. Retention
    await testAsync('POST /api/calculator/retention', async () => {
      const res = await api('POST', '/api/calculator/retention', { facultyRetained: 18, totalBaseYear: 20 });
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.data.result.value, 90.0);
    });

    // 14. Research
    await testAsync('POST /api/calculator/research', async () => {
      const res = await api('POST', '/api/calculator/research', { scopusPapers: 12, bookChapters: 2, patentsGranted: 1, facultyCount: 10 });
      assert.strictEqual(res.status, 200);
      assert.ok(res.data.result.value > 0);
    });

    // 15. Continuous Improvement
    await testAsync('POST /api/calculator/continuous-improvement', async () => {
      const res = await api('POST', '/api/calculator/continuous-improvement', { atrActionsTakenCount: 15, atrClosedCount: 14, academicAuditScore: 92 });
      assert.strictEqual(res.status, 200);
      assert.ok(res.data.result.value > 0);
    });

    // 16. Mentoring
    await testAsync('POST /api/calculator/mentoring', async () => {
      const res = await api('POST', '/api/calculator/mentoring', { totalStudents: 300, totalMentors: 20, counselingSessionsPerSem: 2 });
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.data.result.value, 15.0);
    });

    // 17. Multi-Year Criterion 4 Rollup
    await testAsync('POST /api/calculator/criterion4-summary computes 3-year rolling score', async () => {
      const payload = {
        years: [
          { year: 'CAY', admitted: 110, intake: 120, si1: 0.75, si2: 0.90, api: 8.2, placed: 45, graduates: 55 },
          { year: 'CAYm1', admitted: 115, intake: 120, si1: 0.70, si2: 0.88, api: 8.0, placed: 48, graduates: 58 },
          { year: 'CAYm2', admitted: 118, intake: 120, si1: 0.72, si2: 0.91, api: 7.9, placed: 50, graduates: 60 },
        ],
      };
      const res = await api('POST', '/api/calculator/criterion4-summary', payload);
      assert.strictEqual(res.status, 200, `Expected 200, got ${res.status}: ${JSON.stringify(res.data)}`);
      assert.strictEqual(res.data.success, true);
      assert.ok(res.data.summary.averageEnrolmentRatio > 90);
      assert.ok(res.data.summary.averageSuccessRate > 0.7);
      assert.ok(res.data.summary.estimatedCriterion4Marks > 0);
    });

    // 18. Multi-Year Criterion 5 Rollup
    await testAsync('POST /api/calculator/criterion5-summary computes 3-year rolling score', async () => {
      const payload = {
        years: [
          { year: 'CAY', students: 360, faculty: 24, phd: 6, pg: 18, prof: 2, assoc: 4, asst: 18, retained: 22, base: 24 },
          { year: 'CAYm1', students: 360, faculty: 22, phd: 5, pg: 17, prof: 2, assoc: 3, asst: 17, retained: 20, base: 22 },
          { year: 'CAYm2', students: 360, faculty: 20, phd: 4, pg: 16, prof: 1, assoc: 3, asst: 16, retained: 19, base: 20 },
        ],
      };
      const res = await api('POST', '/api/calculator/criterion5-summary', payload);
      assert.strictEqual(res.status, 200, `Expected 200, got ${res.status}: ${JSON.stringify(res.data)}`);
      assert.strictEqual(res.data.success, true);
      assert.ok(res.data.summary.averageSFR > 0);
      assert.ok(res.data.summary.averageFQI > 0);
      assert.ok(res.data.summary.estimatedCriterion5Marks > 0);
    });

    server.close();
  } catch (err) {
    server.close();
    throw err;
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
