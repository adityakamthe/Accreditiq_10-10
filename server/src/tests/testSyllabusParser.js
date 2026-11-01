/**
 * AccreditIQ — TDD Test Suite for University Syllabus Book Parser (OUT-01)
 *
 * Verifies:
 * 1. Multi-course segmentation from university syllabus book text / PDF
 * 2. Extraction of Course Code, Title, Credits, and Exam Schemes
 * 3. Extraction of Course Outcomes (CO1-CO6) with Bloom's taxonomy mapping
 * 4. Extraction of Unit modules (Unit I to VI)
 * 5. POST /api/academic/syllabus/parse-book preview endpoint
 * 6. POST /api/academic/syllabus/commit atomic insertion into aiq_academic.courses & course_outcomes
 */

'use strict';

const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../../.env') });
const assert = require('assert');
const express = require('express');
const http = require('http');
const pool = require('../db/pool');
const academicRouter = require('../routes/academic');
const syllabusParser = require('../services/syllabusBookParser');
const { signAccessJWT } = require('../services/authCrypto');

// Sample multi-course syllabus book text modeling SPPU Pune University Curriculum
const SAMPLE_SYLLABUS_BOOK_TEXT = `
SAVITRIBAI PHULE PUNE UNIVERSITY
Faculty of Science and Technology
Third Year Computer Engineering (2019 Course)

================================================================================
Course Code: 310241
Course Name: Database Management Systems
Teaching Scheme: TH: 03 Hours/Week, PR: 02 Hours/Week, Credits: 04
Examination Scheme: In-Semester: 30 Marks, End-Semester: 70 Marks, PR: 25 Marks
Semester: 5

Prerequisite Courses: Data Structures and Algorithms, Discrete Mathematics

Course Objectives:
To understand the fundamental concepts of database management systems.
To design relational databases using conceptual models.

Course Outcomes:
On completion of the course, learner will be able to:
CO1: Understand and explain fundamental database concepts, architectures and data models. (L2: Understand)
CO2: Design conceptual database schemas using Entity-Relationship modeling and relational algebra. (L6: Create)
CO3: Apply Structured Query Language (SQL) to create, query, and manipulate relational databases. (L3: Apply)
CO4: Analyze and normalize relational schemas using functional dependencies to avoid anomalies. (L4: Analyze)
CO5: Evaluate transaction processing, concurrency control protocols and ACID properties. (L5: Evaluate)
CO6: Apply NoSQL database concepts and distributed architectures for unstructured big data. (L3: Apply)

Course Contents:
Unit I: Introduction to Database Concepts and Architecture (06 Hours)
Unit II: Relational Model and Relational Algebra (07 Hours)
Unit III: SQL and PL/SQL (08 Hours)
Unit IV: Relational Database Design and Normalization (07 Hours)
Unit V: Transaction Management and Concurrency Control (06 Hours)
Unit VI: NoSQL and Distributed Databases (06 Hours)

================================================================================
Course Code: 310242
Course Name: Theory of Computation
Teaching Scheme: TH: 03 Hours/Week, Credits: 03
Examination Scheme: In-Semester: 30 Marks, End-Semester: 70 Marks
Semester: 5

Course Outcomes:
CO1: Design deterministic and non-deterministic finite automata for regular languages. (L6: Create)
CO2: Analyze regular expressions and convert them to equivalent finite state machines. (L4: Analyze)
CO3: Construct context-free grammars and push-down automata for CFLs. (L3: Apply)
CO4: Design Turing machines for computational decision problems. (L6: Create)
CO5: Evaluate decidability and undecidability of formal computational languages. (L5: Evaluate)

Unit I: Finite Automata (06 Hours)
Unit II: Regular Expressions and Languages (06 Hours)
Unit III: Context Free Grammars (07 Hours)
Unit IV: Push Down Automata (06 Hours)
Unit V: Turing Machines (07 Hours)
Unit VI: Undecidability and Complexity Theory (06 Hours)
`;

async function runTests() {
  console.log('\n🧪 ========================================================');
  console.log('🧪 RUNNING TDD TESTS: UNIVERSITY SYLLABUS BOOK PARSER (OUT-01)');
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

  try {
    // -----------------------------------------------------------------
    // TEST 1: Service Unit Test - segmentSyllabusBook
    // -----------------------------------------------------------------
    await testAsync('segmentSyllabusBook identifies and extracts multiple courses with full metadata', async () => {
      const result = syllabusParser.segmentSyllabusBook(SAMPLE_SYLLABUS_BOOK_TEXT);
      assert.strictEqual(result.totalCoursesDetected, 2, 'Should detect exactly 2 courses');
      assert.strictEqual(result.courses.length, 2);

      const dbms = result.courses[0];
      assert.strictEqual(dbms.code, '310241');
      assert.strictEqual(dbms.title, 'Database Management Systems');
      assert.strictEqual(dbms.semester, 5);
      assert.strictEqual(dbms.teachingScheme.credits, 4);
      assert.strictEqual(dbms.teachingScheme.lectures, 3);
      assert.strictEqual(dbms.teachingScheme.practicals, 2);
      assert.strictEqual(dbms.examinationScheme.inSem, 30);
      assert.strictEqual(dbms.examinationScheme.endSem, 70);

      assert.strictEqual(dbms.courseOutcomes.length, 6, 'DBMS must have 6 COs');
      assert.strictEqual(dbms.courseOutcomes[0].coNumber, 'CO1');
      assert.ok(dbms.courseOutcomes[0].statement.includes('architectures'));
      assert.strictEqual(dbms.courseOutcomes[0].bloomLevel, 'L2: Understand');

      assert.strictEqual(dbms.courseOutcomes[1].coNumber, 'CO2');
      assert.strictEqual(dbms.courseOutcomes[1].bloomLevel, 'L6: Create');

      assert.strictEqual(dbms.units.length, 6, 'DBMS must have 6 units');
      assert.strictEqual(dbms.units[0].unitNumber, 1);
      assert.ok(dbms.units[0].title.includes('Introduction'));

      const toc = result.courses[1];
      assert.strictEqual(toc.code, '310242');
      assert.strictEqual(toc.title, 'Theory of Computation');
      assert.strictEqual(toc.courseOutcomes.length, 5);
      assert.strictEqual(toc.courseOutcomes[0].bloomLevel, 'L6: Create');
    });

    // -----------------------------------------------------------------
    // TEST 2: REST Endpoint POST /api/academic/syllabus/parse-book
    // -----------------------------------------------------------------
    const app = express();
    app.use(express.json({ limit: '50mb' }));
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

    // Fetch existing program for testing commit
    const progRes = await pool.academic.query('SELECT id FROM programs WHERE tenant_id = $1 LIMIT 1', [testTenantId]);
    assert.ok(progRes.rows.length > 0, 'Should have at least one program in test tenant');
    testProgramId = progRes.rows[0].id;

    await testAsync('POST /api/academic/syllabus/parse-book returns structured course preview', async () => {
      const res = await api('POST', '/api/academic/syllabus/parse-book', {
        syllabusText: SAMPLE_SYLLABUS_BOOK_TEXT,
      }, testToken);

      assert.strictEqual(res.status, 200, `Expected 200, got ${res.status}: ${JSON.stringify(res.data)}`);
      assert.strictEqual(res.data.success, true);
      assert.strictEqual(res.data.totalCoursesDetected, 2);
      assert.strictEqual(res.data.courses[0].code, '310241');
      assert.strictEqual(res.data.courses[1].code, '310242');
    });

    // -----------------------------------------------------------------
    // TEST 3: REST Endpoint POST /api/academic/syllabus/commit
    // -----------------------------------------------------------------
    await testAsync('POST /api/academic/syllabus/commit persists courses and outcomes atomically', async () => {
      const parsedData = syllabusParser.segmentSyllabusBook(SAMPLE_SYLLABUS_BOOK_TEXT);

      const commitRes = await api('POST', '/api/academic/syllabus/commit', {
        programId: testProgramId,
        academicYear: '2026-2027',
        courses: parsedData.courses,
      }, testToken);

      assert.strictEqual(commitRes.status, 201, `Expected 201 Created, got ${commitRes.status}: ${JSON.stringify(commitRes.data)}`);
      assert.strictEqual(commitRes.data.success, true);
      assert.strictEqual(commitRes.data.coursesCommitted, 2);
      assert.strictEqual(commitRes.data.outcomesCreated, 11); // 6 + 5 = 11 COs

      // Verify records in aiq_academic.courses
      const cRows = await pool.academic.query(`
        SELECT id, code, title, semester, tenant_id FROM courses
        WHERE tenant_id = $1 AND code IN ('310241', '310242')
        ORDER BY code ASC
      `, [testTenantId]);
      assert.strictEqual(cRows.rows.length, 2, 'Must have 2 inserted courses');
      assert.strictEqual(cRows.rows[0].code, '310241');
      assert.strictEqual(cRows.rows[0].title, 'Database Management Systems');
      assert.strictEqual(cRows.rows[0].semester, 5);

      // Verify records in aiq_academic.course_outcomes
      const coRows = await pool.academic.query(`
        SELECT co_number, bloom_level, statement FROM course_outcomes
        WHERE course_id = $1 ORDER BY co_number ASC
      `, [cRows.rows[0].id]);
      assert.strictEqual(coRows.rows.length, 6, 'Course 310241 must have 6 CO rows');
      assert.strictEqual(coRows.rows[0].co_number, 'CO1');
      assert.strictEqual(coRows.rows[0].bloom_level, 'L2: Understand');

      // Verify audit trail in aiq_ops.activity_log
      const logRows = await pool.ops.query(`
        SELECT action, entity, payload FROM activity_log
        WHERE tenant_id = $1 AND action = 'SYLLABUS_BOOK_COMMITTED'
        ORDER BY sequence_num DESC LIMIT 1
      `, [testTenantId]);
      assert.strictEqual(logRows.rows.length, 1, 'Audit log entry must exist for syllabus commit');
    });

    server.close();
  } finally {
    // Cleanup committed test courses and outcomes
    await pool.academic.query(`
      DELETE FROM course_outcomes WHERE course_id IN (
        SELECT id FROM courses WHERE code IN ('310241', '310242') AND tenant_id = $1
      )
    `, [testTenantId]).catch(() => {});
    await pool.academic.query(`
      DELETE FROM courses WHERE code IN ('310241', '310242') AND tenant_id = $1
    `, [testTenantId]).catch(() => {});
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

