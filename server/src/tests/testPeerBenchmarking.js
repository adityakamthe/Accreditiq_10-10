/**
 * AccreditIQ — TDD Test Suite: Phase 4 Differential Privacy Peer Benchmarking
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

function makeRequest(server, method, path, token = null) {
  return new Promise((resolve, reject) => {
    const addr = server.address();
    const headers = {};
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
    req.end();
  });
}

async function runTests() {
  console.log('\n🧪 ========================================================');
  console.log('🧪 RUNNING TDD TESTS: PHASE 4 DP PEER BENCHMARKING');
  console.log('🧪 ========================================================\n');

  const dpService = require('../services/peerBenchmarkingService');

  await test('computeCohortBenchmarks strictly refuses k < 3 without fabricating numbers', async () => {
    const res = dpService.computeCohortBenchmarks({
      records: [
        { cohortKey: 'inst-1', sarScore: 680, coPoAttainmentPct: 72, placementRatePct: 81, sfrRatio: 16.2 },
        { cohortKey: 'inst-2', sarScore: 710, coPoAttainmentPct: 76, placementRatePct: 85, sfrRatio: 14.8 },
      ],
      kMin: 3,
      epsilon: 1.0,
    });
    assert.strictEqual(res.available, false);
    assert.strictEqual(res.reason, 'INSUFFICIENT_COHORT_SIZE_FOR_PRIVACY');
    assert.strictEqual(res.cohortSize, 2);
    assert.strictEqual(res.metrics, undefined);
  });

  await test('computeCohortBenchmarks releases Laplace DP percentiles when k >= 3', async () => {
    const res = dpService.computeCohortBenchmarks({
      records: [
        { cohortKey: 'c1', sarScore: 620, coPoAttainmentPct: 68, placementRatePct: 70, sfrRatio: 18 },
        { cohortKey: 'c2', sarScore: 710, coPoAttainmentPct: 76, placementRatePct: 82, sfrRatio: 15 },
        { cohortKey: 'c3', sarScore: 790, coPoAttainmentPct: 84, placementRatePct: 91, sfrRatio: 13.5 },
        { cohortKey: 'c4', sarScore: 840, coPoAttainmentPct: 88, placementRatePct: 95, sfrRatio: 12 },
      ],
      kMin: 3,
      epsilon: 1.0,
      rng: () => 0.5, // zero noise draw for deterministic percentile bounds verification
    });
    assert.strictEqual(res.available, true);
    assert.strictEqual(res.cohortSize, 4);
    assert(res.metrics.sarScore.p25 <= res.metrics.sarScore.median);
    assert(res.metrics.sarScore.median <= res.metrics.sarScore.p75);
    assert(res.metrics.coPoAttainmentPct.dpMean > 0);
  });

  await test('GET /api/exec/peer-benchmarks returns valid DP response or fail-closed privacy refusal', async () => {
    const origCore = pool.core;
    pool.core = {
      query: async (sql) => {
        if (/FROM users/i.test(sql)) {
          return {
            rows: [
              {
                id: '00000000-0000-0000-0000-000000000001',
                tenant_id: '00000000-0000-0000-0000-000000000002',
                login_id: 'test-principal',
                name: 'Test Principal',
                email: 'principal@local',
                role: 'Principal',
                status: 'active',
                mfa_enabled: false,
                tenant_name: 'Test Institution',
                tenant_code: 'TST',
                principal_can_author: false,
              },
            ],
          };
        }
        return { rows: [] };
      },
    };

    const app = express();
    app.use(express.json());
    app.use('/api/exec', require('../routes/exec'));

    const token = signAccessJWT({
      userId: '00000000-0000-0000-0000-000000000001',
      role: 'Principal',
      tenant_id: '00000000-0000-0000-0000-000000000002',
    });

    const server = await new Promise((resolve) => {
      const s = app.listen(0, '127.0.0.1', () => resolve(s));
    });
    try {
      const res = await makeRequest(server, 'GET', '/api/exec/peer-benchmarks', token);
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.body.success, true);
      assert(typeof res.body.data.available === 'boolean');
      if (!res.body.data.available) {
        assert.strictEqual(res.body.data.reason, 'INSUFFICIENT_COHORT_SIZE_FOR_PRIVACY');
      } else {
        assert(res.body.data.cohortSize >= 3);
      }
    } finally {
      pool.core = origCore;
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
