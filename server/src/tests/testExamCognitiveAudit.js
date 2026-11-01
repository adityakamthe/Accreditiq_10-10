/**
 * AccreditIQ — TDD Test Suite for Exam Cognitive Coverage & Question-to-CO Audit (OUT-08, ML-5)
 *
 * Verifies:
 * 1. Bloom's Taxonomy Level classification for exam questions
 * 2. Question-to-CO cognitive alignment & under-challenging gap detection
 * 3. LOTS (L1+L2) vs HOTS (L3-L6) distribution curve computation
 * 4. Accreditation balance scoring against AICTE/NBA Tier-II benchmark
 * 5. POST /api/academic/exam/cognitive-audit REST endpoint
 * 6. GET /api/academic/courses/:courseId/cognitive-coverage REST endpoint
 */

'use strict';

const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../../.env') });
const assert = require('assert');
const express = require('express');
const http = require('http');
const pool = require('../db/pool');
const academicRouter = require('../routes/academic');
const examCognitiveAudit = require('../services/examCognitiveAudit');
const { signAccessJWT } = require('../services/authCrypto');

const SAMPLE_EXAM_QUESTIONS = [
  {
    qNum: 'Q1a',
    text: 'Define primary key and foreign key with a real-world example.',
    marks: 5,
    targetCO: 'CO1',
    targetBloom: 'L2: Understand',
  },
  {
    qNum: 'Q1b',
    text: 'Explain the ACID properties of database transactions.',
    marks: 5,
    targetCO: 'CO1',
    targetBloom: 'L2: Understand',
  },
  {
    qNum: 'Q2a',
    text: 'Apply SQL queries to perform inner join, outer join, and aggregate functions on tables.',
    marks: 10,
    targetCO: 'CO2',
    targetBloom: 'L3: Apply',
  },
  {
    qNum: 'Q2b',
    text: 'Analyze the given relation and determine all candidate keys using functional dependencies.',
    marks: 10,
    targetCO: 'CO3',
    targetBloom: 'L4: Analyze',
  },
  {
    qNum: 'Q3a',
    text: 'Design an Entity-Relationship (ER) diagram for an online hospital management system.',
    marks: 10,
    targetCO: 'CO4',
    targetBloom: 'L6: Create',
  },
  {
    qNum: 'Q3b',
    text: 'List five NoSQL databases.', // Under-challenging item testing L1 instead of required L4
    marks: 5,
    targetCO: 'CO4',
    targetBloom: 'L4: Analyze',
  },
  {
    qNum: 'Q4',
    text: 'Evaluate two-phase locking (2PL) protocol against timestamp ordering for deadlock prevention.',
    marks: 15,
    targetCO: 'CO5',
    targetBloom: 'L5: Evaluate',
  },
];

async function runTests() {
  console.log('\n🧪 ========================================================');
  console.log('🧪 RUNNING TDD TESTS: EXAM COGNITIVE COVERAGE AUDIT (OUT-08)');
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
    // TEST 1: Service Unit Test - auditExamCognitiveCoverage
    // -----------------------------------------------------------------
    await testAsync('auditExamCognitiveCoverage accurately classifies Bloom levels and computes LOTS/HOTS', async () => {
      const audit = examCognitiveAudit.auditExamCognitiveCoverage(SAMPLE_EXAM_QUESTIONS);

      assert.strictEqual(audit.totalMarks, 60, 'Total exam marks must be 60');
      assert.strictEqual(audit.totalQuestions, 7);

      // Verify question classifications
      assert.strictEqual(audit.auditedQuestions[0].bloomLevel, 'L1: Remember'); // "Define"
      assert.strictEqual(audit.auditedQuestions[1].bloomLevel, 'L2: Understand'); // "Explain"
      assert.strictEqual(audit.auditedQuestions[2].bloomLevel, 'L3: Apply'); // "Apply"
      assert.strictEqual(audit.auditedQuestions[3].bloomLevel, 'L4: Analyze'); // "Analyze"
      assert.strictEqual(audit.auditedQuestions[4].bloomLevel, 'L6: Create'); // "Design"
      assert.strictEqual(audit.auditedQuestions[5].bloomLevel, 'L1: Remember'); // "List"
      assert.strictEqual(audit.auditedQuestions[6].bloomLevel, 'L5: Evaluate'); // "Evaluate"

      // Verify LOTS / HOTS Breakdown
      // LOTS: Q1a (5) + Q1b (5) + Q3b (5) = 15 marks
      // HOTS: Q2a (10) + Q2b (10) + Q3a (10) + Q4 (15) = 45 marks
      // Total = 60 marks
      // LOTS % = 15 / 60 = 25%
      // HOTS % = 45 / 60 = 75%
      assert.strictEqual(audit.lotsMarks, 15);
      assert.strictEqual(audit.hotsMarks, 45);
      assert.strictEqual(audit.lotsPercentage, 25.0);
      assert.strictEqual(audit.hotsPercentage, 75.0);
      assert.ok(audit.balanceScore >= 80, 'Score should be high for 75% HOTS');

      // Verify Cognitive Gap Detection
      assert.ok(audit.alignmentMismatches.length >= 1, 'Must detect at least 1 cognitive mismatch');
      const q3bGap = audit.alignmentMismatches.find(m => m.qNum === 'Q3b');
      assert.ok(q3bGap, 'Q3b must be flagged as under-challenging');
      assert.strictEqual(q3bGap.questionBloom, 'L1: Remember');
      assert.strictEqual(q3bGap.targetBloom, 'L4: Analyze');
    });

    // -----------------------------------------------------------------
    // TEST 2: REST Endpoint POST /api/academic/exam/cognitive-audit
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

    const cRes = await pool.academic.query('SELECT id FROM courses WHERE tenant_id = $1 LIMIT 1', [testTenantId]);
    testCourseId = cRes.rows[0].id;

    await testAsync('POST /api/academic/exam/cognitive-audit returns comprehensive rigor analysis', async () => {
      const res = await api('POST', '/api/academic/exam/cognitive-audit', {
        courseId: testCourseId,
        examTitle: 'In-Semester Examination 1',
        questions: SAMPLE_EXAM_QUESTIONS,
      }, testToken);

      assert.strictEqual(res.status, 200, `Expected 200, got ${res.status}: ${JSON.stringify(res.data)}`);
      assert.strictEqual(res.data.success, true);
      assert.strictEqual(res.data.audit.totalMarks, 60);
      assert.strictEqual(res.data.audit.hotsPercentage, 75);
      assert.ok(res.data.audit.recommendation);
      assert.ok(Array.isArray(res.data.audit.alignmentMismatches));
    });

    // -----------------------------------------------------------------
    // TEST 3: REST Endpoint GET /api/academic/courses/:courseId/cognitive-coverage
    // -----------------------------------------------------------------
    await testAsync('GET /api/academic/courses/:courseId/cognitive-coverage returns course cognitive profile', async () => {
      const res = await api('GET', `/api/academic/courses/${testCourseId}/cognitive-coverage`, null, testToken);
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.data.success, true);
      assert.ok(res.data.courseProfile);
      assert.ok(Array.isArray(res.data.courseProfile.courseOutcomes));
    });

    server.close();
  } finally {
    // No DB cleanup needed for pure audit query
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

