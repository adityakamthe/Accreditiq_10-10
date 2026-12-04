/**
 * AccreditIQ — TDD Test Suite for Phase 3 Stakeholder Portals & Public Survey Tokens
 *
 * Verifies:
 * 1. Tokenized public survey URL creation, metadata lookup, and Likert submission
 * 2. Tampered / expired public tokens are rejected cleanly (401/410)
 * 3. Student, Alumni, and Employer lite portal token issuance & submissions
 * 4. Portal submissions queryable by institutional coordinators
 */

'use strict';

const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../../.env') });
const assert = require('assert');
const express = require('express');
const http = require('http');

const {
  issuePublicToken,
  verifyPublicToken,
} = require('../services/stakeholderPortalService');
const surveysRouter = require('../routes/surveys');

async function runTests() {
  console.log('\n🧪 ========================================================');
  console.log('🧪 RUNNING TDD TESTS: PHASE 3 PORTALS & PUBLIC TOKENS');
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
  app.use('/api/surveys', surveysRouter);

  const server = http.createServer(app);
  await new Promise((r) => server.listen(0, r));
  const port = server.address().port;

  function api(method, urlPath, body = null) {
    return new Promise((resolve, reject) => {
      const data = body ? JSON.stringify(body) : null;
      const headers = { 'Content-Type': 'application/json' };
      if (data) headers['Content-Length'] = Buffer.byteLength(data);

      const req = http.request(
        { hostname: '127.0.0.1', port, path: urlPath, method, headers },
        (res) => {
          let raw = '';
          res.on('data', (chunk) => (raw += chunk));
          res.on('end', () => {
            let parsed;
            try { parsed = JSON.parse(raw); } catch { parsed = raw; }
            resolve({ status: res.statusCode, data: parsed });
          });
        }
      );
      req.on('error', reject);
      if (data) req.write(data);
      req.end();
    });
  }

  try {
    // 1. Token crypto & expiry
    await testAsync('issuePublicToken & verifyPublicToken validate HMAC-signed tokens & reject tampering', async () => {
      const issued = issuePublicToken({
        kind: 'survey',
        targetId: '11111111-1111-1111-1111-111111111111',
        portalType: 'STUDENT',
        validHours: 24,
      });
      assert.ok(issued.token && issued.tokenHash);
      const decoded = verifyPublicToken(issued.token);
      assert.strictEqual(decoded.kind, 'survey');
      assert.strictEqual(decoded.targetId, '11111111-1111-1111-1111-111111111111');

      assert.throws(() => verifyPublicToken(issued.token + 'tamper'), /Invalid|tamper/i);

      const expired = issuePublicToken({ kind: 'portal', portalType: 'alumni', validHours: -1 });
      assert.throws(() => verifyPublicToken(expired.token), /expired/i);
    });

    // 2. End-to-end Public Survey Token API
    let surveyId = null;
    let surveyToken = null;
    await testAsync('POST /api/surveys/:id/public-token -> GET/POST /api/surveys/public/:token', async () => {
      const createRes = await api('POST', '/api/surveys', {
        surveyType: 'PROGRAM_EXIT',
        title: '2026 Graduating Batch Program Exit Survey',
        departmentCode: 'CE',
        academicYear: '2025-26',
      });
      assert.strictEqual(createRes.status, 200);
      surveyId = createRes.data.data.id;

      const tokRes = await api('POST', `/api/surveys/${surveyId}/public-token`, {
        targetRole: 'STUDENT',
        validHours: 48,
      });
      assert.strictEqual(tokRes.status, 201);
      assert.ok(tokRes.data.token);
      assert.ok(tokRes.data.publicUrl.includes('/survey/'));
      surveyToken = tokRes.data.token;

      const getRes = await api('GET', `/api/surveys/public/${surveyToken}`);
      assert.strictEqual(getRes.status, 200);
      assert.strictEqual(getRes.data.survey.id, surveyId);

      const subRes = await api('POST', `/api/surveys/public/${surveyToken}/submit`, {
        ratings: { Q1: 5, Q2: 4, Q3: 5, Q4: 4 },
        comments: 'Strong hands-on lab coursework.',
      });
      assert.strictEqual(subRes.status, 200);
      assert.strictEqual(subRes.data.success, true);
      assert.ok(subRes.data.indirectAttainmentPct >= 80);
    });

    // 3. Student / Alumni / Employer Portals
    await testAsync('POST /api/surveys/portal-token -> GET/POST /api/surveys/portal/:type/:token', async () => {
      for (const portalType of ['student', 'alumni', 'employer']) {
        const tokRes = await api('POST', '/api/surveys/portal-token', {
          portalType,
          departmentCode: 'CE',
          validHours: 72,
        });
        assert.strictEqual(tokRes.status, 201);
        assert.ok(tokRes.data.portalUrl.includes(`/portal/${portalType}/`));

        const getRes = await api('GET', `/api/surveys/portal/${portalType}/${tokRes.data.token}`);
        assert.strictEqual(getRes.status, 200);
        assert.strictEqual(getRes.data.portalType, portalType);

        const subRes = await api('POST', `/api/surveys/portal/${portalType}/${tokRes.data.token}/submit`, {
          submitterName: `Test ${portalType}`,
          submitterEmail: `${portalType}@example.org`,
          payload: { organization: 'TCS Research', status: 'Placed', ctcLpa: 7.5 },
          proofUrl: 'https://vault.accreditiq.local/proof.pdf',
        });
        assert.strictEqual(subRes.status, 201);
        assert.strictEqual(subRes.data.submission.portal_type, portalType);
      }

      const listRes = await api('GET', '/api/surveys/portals/submissions');
      assert.strictEqual(listRes.status, 200);
      assert.ok(listRes.data.data.length >= 3);
    });
  } finally {
    server.close();
  }

  console.log('\n========================================================');
  console.log(`TOTAL TESTS: ${passed + failed} | PASSED: ${passed} | FAILED: ${failed}`);
  console.log('========================================================\n');
  process.exit(failed > 0 ? 1 : 0);
}

runTests().catch((err) => {
  console.error('Fatal portal test error:', err);
  process.exit(1);
});
