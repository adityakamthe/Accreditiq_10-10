/**
 * AccreditIQ — TDD Test Suite: Phase 4 Automated Policy Watcher
 */
const assert = require('assert');
const express = require('express');
const http = require('http');
const pool = require('../db/pool');
const { signAccessJWT } = require('../services/authCrypto');

let passed = 0;
let failed = 0;

function test(name, fn) {
  return Promise.resolve()
    .then(fn)
    .then(() => {
      console.log(`  ✅ PASS: ${name}`);
      passed++;
    })
    .catch((err) => {
      console.error(`  ❌ FAIL: ${name}`);
      console.error(`     ${err.message}`);
      failed++;
    });
}

function makeRequest(server, method, path, body = null, token = null) {
  return new Promise((resolve, reject) => {
    const addr = server.address();
    const payload = body ? JSON.stringify(body) : null;
    const headers = {};
    if (payload) {
      headers['Content-Type'] = 'application/json';
      headers['Content-Length'] = Buffer.byteLength(payload);
    }
    if (token) headers.Authorization = `Bearer ${token}`;
    const req = http.request({ hostname: '127.0.0.1', port: addr.port, path, method, headers }, (res) => {
      let data = '';
      res.on('data', (c) => (data += c));
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode, body: JSON.parse(data) });
        } catch {
          resolve({ status: res.statusCode, body: data });
        }
      });
    });
    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}

async function runTests() {
  console.log('\n🧪 ========================================================');
  console.log('🧪 RUNNING TDD TESTS: PHASE 4 AUTOMATED POLICY WATCHER');
  console.log('🧪 ========================================================\n');

  const watcher = require('../services/policyWatcherService');

  await test('extractCircularsFromHtml parses HTML & RSS circulars and skips unrelated links', async () => {
    const html = `
      <html><body>
        <a href="/notices/nba-gapc-2026.pdf">NBA Revised GAPC V4.1 Guidelines for CO-PO Attainment and Faculty Cadre</a>
        <a href="/about-us">About Us</a>
        <a href="/circulars/naac-iqac-ssr.pdf">NAAC SSR Metric 2.6 Update on Outcome Assessment</a>
      </body></html>
    `;
    const items = watcher.extractCircularsFromHtml(html, 'NBA Official', 'https://example.org/notices');
    assert.strictEqual(items.length, 2);
    assert(items[0].content_hash.length === 64);
    assert(items[0].affected_criteria.includes('C3'));
    assert(items[0].affected_criteria.includes('C5'));
  });

  await test('scanPolicyFeeds deduplicates circulars by SHA-256 content_hash using injected fetcher', async () => {
    const sampleHtml = `
      <ul>
        <li><a href="https://regulator.gov.in/cir-1.pdf">AICTE Faculty Ratio &amp; Laboratory Safety Mandate 2026</a></li>
        <li><a href="https://regulator.gov.in/cir-1.pdf">AICTE Faculty Ratio &amp; Laboratory Safety Mandate 2026</a></li>
      </ul>
    `;
    const result = await watcher.scanPolicyFeeds({
      feeds: [{ sourceName: 'AICTE Notices', url: 'https://regulator.gov.in/notices' }],
      fetcher: async () => sampleHtml,
      persist: false,
    });
    assert.strictEqual(result.discoveredCount, 1);
    assert(result.updates[0].affected_criteria.includes('C5'));
    assert(result.updates[0].affected_criteria.includes('C6'));
  });

  await test('analyzePolicyCircularText classifies criteria & synthesizes pack_diff advisories', async () => {
    const analysis = watcher.analyzePolicyCircularText({
      title: 'Updated CQI Action Taken Report and Placement Median Salary Reporting',
      summary: 'Mandatory 2-cycle attainment delta tracking for Criterion 7 and placement verification under C4.',
      sourceName: 'NBA Secretariat',
      sourceUrl: 'https://nbaind.org/advisory',
    });
    assert(analysis.affected_criteria.includes('C7'));
    assert(analysis.affected_criteria.includes('C4'));
    assert(Array.isArray(analysis.pack_diff.recommendedActions));
    assert(analysis.pack_diff.recommendedActions.length >= 2);
  });

  await test('POST /api/org/policy-updates/analyze & GET /api/org/policy-updates respond cleanly', async () => {
    const origCore = pool.core;
    const origOps = pool.ops;
    pool.core = {
      query: async (sql) => {
        if (/FROM users/i.test(sql)) {
          return {
            rows: [
              {
                id: '00000000-0000-0000-0000-000000000001',
                tenant_id: '00000000-0000-0000-0000-000000000002',
                login_id: 'test-admin',
                name: 'Test Admin',
                email: 'test@local',
                role: 'Admin',
                status: 'active',
                mfa_enabled: false,
                tenant_name: 'Test Institution',
                tenant_code: 'TST',
                principal_can_author: true,
              },
            ],
          };
        }
        return { rows: [] };
      },
    };
    pool.ops = { query: async () => ({ rows: [] }) };

    const app = express();
    app.use(express.json());
    app.use('/api/org', require('../routes/org'));

    const token = signAccessJWT({
      userId: '00000000-0000-0000-0000-000000000001',
      role: 'Admin',
      tenant_id: '00000000-0000-0000-0000-000000000002',
    });

    const server = await new Promise((resolve) => {
      const s = app.listen(0, '127.0.0.1', () => resolve(s));
    });
    try {
      const analyzeRes = await makeRequest(
        server,
        'POST',
        '/api/org/policy-updates/analyze',
        {
          title: 'Revision in Faculty Student Ratio (FSR) Calculation',
          summary: 'Regular faculty cadre norms updated for Criterion 5 compliance.',
          sourceName: 'NBA Advisory',
          persist: false,
        },
        token,
      );
      assert.strictEqual(analyzeRes.status, 200);
      assert.strictEqual(analyzeRes.body.success, true);
      assert(analyzeRes.body.data.affected_criteria.includes('C5'));

      const listRes = await makeRequest(server, 'GET', '/api/org/policy-updates', null, token);
      assert.strictEqual(listRes.status, 200);
      assert.strictEqual(listRes.body.success, true);
      assert(Array.isArray(listRes.body.data));
    } finally {
      pool.core = origCore;
      pool.ops = origOps;
      server.close();
    }
  });

  console.log(`\n========================================================`);
  console.log(`TOTAL TESTS: ${passed + failed} | PASSED: ${passed} | FAILED: ${failed}`);
  console.log(`========================================================\n`);
  if (failed > 0) process.exit(1);
}

runTests()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
