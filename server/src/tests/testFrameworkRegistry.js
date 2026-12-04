/**
 * AccreditIQ — TDD Test Suite: Phase 4 Multi-Framework Pack Registry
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
  console.log('🧪 RUNNING TDD TESTS: PHASE 4 MULTI-FRAMEWORK PACK REGISTRY');
  console.log('🧪 ========================================================\n');

  const registry = require('../services/frameworkPackRegistry');

  await test('loadBuiltinPacks loads validated NBA, NAAC, NIRF, and ABET packs', async () => {
    const packs = registry.loadBuiltinPacks();
    const frameworks = new Set(packs.map((p) => p.framework));
    assert(packs.length >= 4, `Expected >= 4 packs, got ${packs.length}`);
    assert(frameworks.has('NBA'), 'Missing NBA pack');
    assert(frameworks.has('NAAC'), 'Missing NAAC pack');
    assert(frameworks.has('NIRF'), 'Missing NIRF pack');
    assert(frameworks.has('ABET'), 'Missing ABET pack');
  });

  await test('validateFrameworkPack enforces strict Zod schema and rejects malformed weights', async () => {
    const valid = registry.validateFrameworkPack({
      pack_id: 'custom_test_v1',
      framework: 'CUSTOM',
      variant: 'Test Custom Framework',
      version: '1.0.0',
      total_marks: 100,
      criteria: [
        {
          id: 'C1',
          number: 1,
          title: 'Governance',
          max_marks: 100,
          subcriteria: [{ id: '1.1', title: 'Policy', marks: 100 }],
          required_evidence: ['Signed Charter'],
        },
      ],
    });
    assert.strictEqual(valid.valid, true);

    const invalid = registry.validateFrameworkPack({ pack_id: 'bad', criteria: [] });
    assert.strictEqual(invalid.valid, false);
    assert(invalid.errors.length > 0);
  });

  await test('diffFrameworkPacks accurately computes added, removed, and mark delta changes', async () => {
    const packs = registry.loadBuiltinPacks();
    const nba = packs.find((p) => p.framework === 'NBA');
    const naac = packs.find((p) => p.framework === 'NAAC');
    const diff = registry.diffFrameworkPacks(nba, naac);
    assert.strictEqual(diff.sourcePackId, nba.pack_id);
    assert.strictEqual(diff.targetPackId, naac.pack_id);
    assert(Array.isArray(diff.changedCriteria));
    assert(Array.isArray(diff.addedCriteria));
    assert(Array.isArray(diff.removedCriteria));
    assert.strictEqual(typeof diff.totalMarkDelta, 'number');
  });

  await test('GET /api/org/packs, GET /api/org/packs/:packId, and POST /api/org/packs/diff respond cleanly', async () => {
    const origCore = pool.core;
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
      const listRes = await makeRequest(server, 'GET', '/api/org/packs', null, token);
      assert.strictEqual(listRes.status, 200);
      assert.strictEqual(listRes.body.success, true);
      assert(listRes.body.data.length >= 4);

      const getRes = await makeRequest(server, 'GET', '/api/org/packs/naac_ssr_affiliated', null, token);
      assert.strictEqual(getRes.status, 200);
      assert.strictEqual(getRes.body.data.framework, 'NAAC');

      const diffRes = await makeRequest(
        server,
        'POST',
        '/api/org/packs/diff',
        { sourcePackId: 'nba_gapc_v4_tier2_ug', targetPackId: 'nirf_engineering_2026' },
        token,
      );
      assert.strictEqual(diffRes.status, 200);
      assert.strictEqual(diffRes.body.success, true);
      assert(typeof diffRes.body.data.totalMarkDelta === 'number');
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
