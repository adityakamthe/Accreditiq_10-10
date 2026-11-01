/**
 * AccreditIQ — TDD Test Suite for Simulation, Audit War Room & Governance (WS-6, WS-8)
 *
 * Verifies:
 * 1. Mock Oral Defense Session & Adaptive Weak-Spot Drilling (AUD-02, AUD-03, ML-11)
 * 2. 1-Click Sudden Audit Emergency Pack (AUD-04)
 * 3. External Evaluator Guest Portal & Confidential Grading (AUD-06)
 * 4. Post-Audit Deficiency Parser into CQI ATRs (AUD-07)
 * 5. Accreditation Calendar RFC 5545 .ics Feed (WRK-01)
 * 6. Principal Sign-Off & Cycle Lockdown (GOV-04)
 * 7. Faculty Approval Delegation Engine (WRK-07)
 */

'use strict';

const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../../.env') });
const assert = require('assert');
const express = require('express');
const http = require('http');
const pool = require('../db/pool');
const { signAccessJWT } = require('../services/authCrypto');

// Services to test
const {
  evaluateOralResponse,
  generateEmergencyPreparationPack,
  generateEvaluatorGuestToken,
} = require('../services/adaptiveAuditService');

const {
  parseAuditDeficiencies,
} = require('../services/deficiencyParser');

const {
  generateIcsCalendarFeed,
} = require('../services/calendarExportService');

const simulationRouter = require('../routes/simulation');
const approvalsRouter = require('../routes/approvals');
const eventsRouter = require('../routes/events');
const cqiRouter = require('../routes/cqi');

async function runTests() {
  console.log('\n🧪 ========================================================');
  console.log('🧪 RUNNING TDD TESTS: SIMULATION, AUDIT WAR ROOM & GOVERNANCE');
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
  app.use('/api/simulation', simulationRouter);
  app.use('/api/approvals', approvalsRouter);
  app.use('/api/events', eventsRouter);
  app.use('/api/cqi', cqiRouter);

  const server = http.createServer(app);
  await new Promise(r => server.listen(0, r));
  const port = server.address().port;

  function api(method, urlPath, body = null, token = null, responseType = 'json') {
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
        const chunks = [];
        res.on('data', chunk => chunks.push(chunk));
        res.on('end', () => {
          const buffer = Buffer.concat(chunks);
          if (responseType === 'text') {
            resolve({ status: res.statusCode, headers: res.headers, text: buffer.toString('utf8') });
          } else {
            let parsed;
            try { parsed = JSON.parse(buffer.toString('utf8')); } catch { parsed = buffer.toString('utf8'); }
            resolve({ status: res.statusCode, headers: res.headers, data: parsed });
          }
        });
      });
      req.on('error', reject);
      if (data) req.write(data);
      req.end();
    });
  }

  const testTenantId = 'c888e8b4-4dc6-431e-9238-8344b2d26d50';
  const principalUserId = '87e39947-cf8f-447c-96d0-838d6f1c9647';
  const principalToken = signAccessJWT({ userId: principalUserId, tenantId: testTenantId, role: 'principal' }, 600);
  const facultyToken = signAccessJWT({ userId: principalUserId, tenantId: testTenantId, role: 'faculty' }, 600);

  try {
    // -----------------------------------------------------------------
    // TEST 1: Mock Oral Defense Scoring & Weak-Spot Drilling (AUD-02, AUD-03)
    // -----------------------------------------------------------------
    await testAsync('evaluateOralResponse scores faculty response and generates targeted follow-up', async () => {
      const facultyAnswer = 'Our Student-Faculty Ratio is 15.0 across all three assessment years, supported by 24 full-time faculty including 3 Professors and 6 Associate Professors as per Table 5.1.';
      const evaluation = evaluateOralResponse('C5', facultyAnswer, { expectedCadreRatio: '1:2:6' });

      assert.ok(evaluation.scoreCard);
      assert.ok(evaluation.scoreCard.overallScore >= 75);
      assert.ok(evaluation.scoreCard.evidenceGrounding >= 80, 'Should score high for citing Table 5.1');
      assert.strictEqual(evaluation.isBargeIn, false);
      assert.ok(evaluation.nextDrillQuestion.length > 20);

      // Test rambling / ungrounded response (triggers barge-in warning)
      const ramblingAnswer = 'Well, we always try to do our best and faculty members are very nice and cooperative.';
      const ramblingEval = evaluateOralResponse('C5', ramblingAnswer);
      assert.ok(ramblingEval.scoreCard.evidenceGrounding <= 30);
      assert.strictEqual(ramblingEval.isBargeIn, true);
      assert.ok(ramblingEval.auditorReaction.includes('specific documentation') || ramblingEval.auditorReaction.includes('evidence'));
    });

    // -----------------------------------------------------------------
    // TEST 2: POST /api/simulation/oral-session Endpoint
    // -----------------------------------------------------------------
    await testAsync('POST /api/simulation/oral-session returns live scorecard and next question', async () => {
      const res = await api('POST', '/api/simulation/oral-session', {
        criterionId: 'C3',
        facultyAnswer: 'All course outcomes are mapped to POs and PSOs in Table 3.3.1. Direct assessment carries 80% weight and indirect survey carries 20% weight.',
      }, facultyToken);

      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.data.success, true);
      assert.strictEqual(res.data.criterionId, 'C3');
      assert.ok(res.data.scoreCard.overallScore > 0);
      assert.ok(res.data.nextDrillQuestion);
    });

    // -----------------------------------------------------------------
    // TEST 3: 1-Click Sudden Audit Emergency Pack (AUD-04)
    // -----------------------------------------------------------------
    await testAsync('GET /api/simulation/emergency-pack compiles immediate 24-hour audit checklist', async () => {
      const res = await api('GET', '/api/simulation/emergency-pack?programCode=CE', null, principalToken);
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.data.success, true);
      assert.ok(res.data.emergencyPack);
      assert.ok(res.data.emergencyPack.criticalPhysicalFiles.length >= 8);
      assert.ok(res.data.emergencyPack.labReadinessChecklist.length >= 4);
      assert.ok(res.data.emergencyPack.facultyOnePager);
      assert.ok(res.data.emergencyPack.escortRoster.length >= 3);
    });

    // -----------------------------------------------------------------
    // TEST 4: External Evaluator Guest Portal & Token (AUD-06)
    // -----------------------------------------------------------------
    await testAsync('External evaluator guest token issuance & confidential scorecard', async () => {
      // 1. Issue guest token
      const tokenRes = await api('POST', '/api/simulation/guest-token', {
        evaluatorName: 'Dr. R. K. Agrawal',
        organization: 'IIT Bombay / NBA Peer Panel',
        validHours: 72,
      }, principalToken);

      assert.strictEqual(tokenRes.status, 201);
      assert.strictEqual(tokenRes.data.success, true);
      assert.ok(tokenRes.data.guestToken);
      assert.ok(tokenRes.data.watermarkString.includes('Dr. R. K. Agrawal'));

      const guestToken = tokenRes.data.guestToken;

      // 2. Submit confidential peer grading
      const gradeRes = await api('POST', '/api/simulation/evaluator-scorecard', {
        ratings: [
          { criterionId: 'C1', grade: 'Y', marks: 54, remarks: 'Clear alignment with SPPU guidelines.' },
          { criterionId: 'C5', grade: 'C', marks: 162, remarks: 'Professor cadre ratio marginally below AICTE 1:2:6 norm.' },
        ],
      }, guestToken);

      assert.strictEqual(gradeRes.status, 200);
      assert.strictEqual(gradeRes.data.success, true);
      assert.strictEqual(gradeRes.data.evaluatedCriteriaCount, 2);
    });

    // -----------------------------------------------------------------
    // TEST 5: Post-Audit Deficiency Parser into CQI ATRs (AUD-07)
    // -----------------------------------------------------------------
    await testAsync('parseAuditDeficiencies parses reviewer exit statement into actionable ATRs', async () => {
      const reviewerExitStatement = `
        VISITING TEAM EXIT REPORT — TSSM's BSCOER Narhe
        Deficiency 1: Faculty cadre ratio in Associate Professor band is deficient by 2 posts against sanctioned strength.
        Weakness 1: Laboratory 4 (Advanced IoT Lab) lacks equipment calibration logs and Divyangjan accessible pathways.
        Deficiency 2: Placement index in Core Electrical Engineering is below 60% desirable threshold.
        Concern 1: Stakeholder participation in Department Advisory Board review should be formally documented with signing sheets.
      `;

      const parsed = parseAuditDeficiencies(reviewerExitStatement);
      assert.ok(parsed.deficiencies.length >= 2, 'Must detect at least 2 Deficiencies');
      assert.ok(parsed.weaknesses.length >= 1, 'Must detect Weakness');
      assert.ok(parsed.concerns.length >= 1, 'Must detect Concern');
      assert.strictEqual(parsed.totalActionItems, parsed.deficiencies.length + parsed.weaknesses.length + parsed.concerns.length);

      // Test API endpoint
      const apiRes = await api('POST', '/api/cqi/parse-audit-report', {
        reportText: reviewerExitStatement,
        programCode: 'CE',
      }, principalToken);

      assert.strictEqual(apiRes.status, 200);
      assert.strictEqual(apiRes.data.success, true);
      assert.ok(apiRes.data.atrsCreated >= 3);
    });

    // -----------------------------------------------------------------
    // TEST 6: Accreditation Calendar RFC 5545 .ics Feed (WRK-01)
    // -----------------------------------------------------------------
    await testAsync('GET /api/events/calendar.ics streams valid RFC 5545 calendar', async () => {
      const res = await api('GET', '/api/events/calendar.ics', null, null, 'text');
      assert.strictEqual(res.status, 200);
      assert.ok(res.headers['content-type'].includes('text/calendar'));
      assert.ok(res.text.includes('BEGIN:VCALENDAR'));
      assert.ok(res.text.includes('PRODID:-//AccreditIQ//NBA Calendar//EN'));
      assert.ok(res.text.includes('END:VCALENDAR'));
    });

    // -----------------------------------------------------------------
    // TEST 7: Principal Sign-Off & Cycle Lockdown (GOV-04)
    // -----------------------------------------------------------------
    await testAsync('POST /api/approvals/principal-signoff locks SAR cycle with cryptographic seal', async () => {
      // Find active cycle
      const cycleRes = await pool.core.query('SELECT id, status FROM sar_cycles WHERE tenant_id = $1 LIMIT 1', [testTenantId]);
      assert.ok(cycleRes.rows.length > 0);
      const cycleId = cycleRes.rows[0].id;

      const signoffRes = await api('POST', '/api/approvals/principal-signoff', {
        sarCycleId: cycleId,
        comments: 'Final institutional approval granted for NBA Tier-II SAR Submission. All criteria verified.',
      }, principalToken);

      assert.strictEqual(signoffRes.status, 200);
      assert.strictEqual(signoffRes.data.success, true);
      assert.ok(signoffRes.data.digitalSeal.sha256);
      assert.strictEqual(signoffRes.data.cycleStatus, 'submitted');

      // Revert cycle status back to draft for ongoing dev environment stability
      await pool.core.query("UPDATE sar_cycles SET status = 'draft' WHERE id = $1", [cycleId]);
    });

    // -----------------------------------------------------------------
    // TEST 8: Faculty Approval Delegation Engine (WRK-07)
    // -----------------------------------------------------------------
    await testAsync('POST /api/approvals/delegate creates time-boxed temporary power of attorney', async () => {
      const delegateRes = await api('POST', '/api/approvals/delegate', {
        delegatedToUserId: principalUserId,
        role: 'hod',
        reason: 'Attending International Conference on Outcome Based Education',
        startDate: '2026-11-05',
        endDate: '2026-11-12',
      }, facultyToken);

      assert.strictEqual(delegateRes.status, 201);
      assert.strictEqual(delegateRes.data.success, true);
      assert.ok(delegateRes.data.delegationId);
      assert.strictEqual(delegateRes.data.status, 'ACTIVE');

      // Fetch delegations list
      const listRes = await api('GET', '/api/approvals/delegations', null, facultyToken);
      assert.strictEqual(listRes.status, 200);
      assert.strictEqual(listRes.data.success, true);
      assert.ok(listRes.data.delegations.length >= 1);
    });

  } finally {
    server.close();
  }

  console.log('\n========================================================');
  console.log(`TOTAL TESTS: ${passed + failed} | PASSED: ${passed} | FAILED: ${failed}`);
  console.log('========================================================\n');

  if (failed > 0) {
    process.exit(1);
  } else {
    process.exit(0);
  }
}

runTests().catch(err => {
  console.error('Fatal test error:', err);
  process.exit(1);
});

