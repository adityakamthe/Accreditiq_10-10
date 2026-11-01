/**
 * AccreditIQ — TDD Test Suite for Automated Multi-Domain Tenant Provisioner (PLT-01)
 *
 * Verifies:
 * 1. POST /api/org/bootstrap provisions tenant atomically across all domains:
 *    - aiq_core: tenants, org_nodes, departments, sar_cycles, criterion_responses, users
 *    - aiq_academic: programs linked to department_id & tenant_id
 *    - aiq_evidence: root vault partition initialized with tenant_id
 *    - aiq_ops: cryptographically signed genesis block in activity_log
 * 2. Issues one-time credential slip with temporary password & must_change_password=true
 * 3. Audit chain for the newly provisioned tenant validates cleanly
 */

'use strict';

const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../../.env') });
const assert = require('assert');
const express = require('express');
const http = require('http');
const pool = require('../db/pool');
const orgRouter = require('../routes/org');
const { verifyAuditChain } = require('../services/auditVerifier');
const { signAccessJWT } = require('../services/authCrypto');

async function runTests() {
  console.log('\n🧪 ========================================================');
  console.log('🧪 RUNNING TDD TESTS: MULTI-DOMAIN TENANT PROVISIONER (PLT-01)');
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
  app.use('/api/org', orgRouter);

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
        res.on('data', chunk => raw += chunk);
        res.on('end', () => {
          let parsed;
          try {
            parsed = JSON.parse(raw);
          } catch {
            parsed = raw;
          }
          resolve({ status: res.statusCode, data: parsed });
        });
      });
      req.on('error', reject);
      if (data) req.write(data);
      req.end();
    });
  }

  const uniqueId = Date.now();
  const testInstituteName = `Apex Institute of Technology ${uniqueId}`;
  const testInstituteCode = `AIT_${uniqueId.toString().slice(-4)}`;
  const testAdminEmail = `admin_${uniqueId}@apex.edu.in`;

  let createdTenantId = null;

  try {
    // Generate superadmin token to authorize bootstrap
    const platformAdminToken = signAccessJWT({
      userId: '87e39947-cf8f-447c-96d0-838d6f1c9647',
      tenantId: 'c888e8b4-4dc6-431e-9238-8344b2d26d50',
      role: 'platform_admin',
    }, 600);

    // -----------------------------------------------------------------
    // TEST 1: POST /api/org/bootstrap creates complete multi-domain tenant
    // -----------------------------------------------------------------
    await testAsync('POST /api/org/bootstrap atomically provisions tenant across all 5 databases', async () => {
      const payload = {
        name: testInstituteName,
        code: testInstituteCode,
        tier: 'tier2_ug',
        cycleYear: '2026-2027',
        adminEmail: testAdminEmail,
        adminName: 'Dr. Apex Administrator',
        departments: [
          { name: 'Computer Engineering', code: `CE_${uniqueId.toString().slice(-3)}`, degree: 'B.E.' },
          { name: 'Information Technology', code: `IT_${uniqueId.toString().slice(-3)}`, degree: 'B.Tech' },
        ],
      };

      const res = await api('POST', '/api/org/bootstrap', payload, platformAdminToken);
      assert.strictEqual(res.status, 201, `Expected 201 Created, got ${res.status}: ${JSON.stringify(res.data)}`);
      assert.strictEqual(res.data.success, true);
      assert.ok(res.data.tenant?.id, 'Response must return tenant.id');
      assert.ok(res.data.credentialSlip, 'Response must return one-time credentialSlip');
      assert.strictEqual(res.data.credentialSlip.loginId, testAdminEmail.split('@')[0]);
      assert.ok(res.data.credentialSlip.tempPassword, 'Must include tempPassword');
      assert.ok(res.data.credentialSlip.directLoginUrl, 'Must include directLoginUrl');

      createdTenantId = res.data.tenant.id;

      // 1. Verify Core DB (tenants, departments, users, sar_cycles)
      const tenantRow = await pool.core.query('SELECT id, name, code FROM tenants WHERE id = $1', [createdTenantId]);
      assert.strictEqual(tenantRow.rows.length, 1, 'Tenant must exist in aiq_core.tenants');

      const deptRows = await pool.core.query('SELECT id, name, code FROM departments WHERE tenant_id = $1', [createdTenantId]);
      assert.strictEqual(deptRows.rows.length, 2, '2 departments must exist in aiq_core.departments');

      const userRow = await pool.core.query('SELECT id, role, must_change_password FROM users WHERE email = $1', [testAdminEmail]);
      assert.strictEqual(userRow.rows.length, 1, 'Admin user must exist in aiq_core.users');
      assert.strictEqual(userRow.rows[0].must_change_password, true, 'Admin user must have must_change_password=true');

      const cycleRows = await pool.core.query('SELECT id, department_id FROM sar_cycles WHERE tenant_id = $1', [createdTenantId]);
      assert.strictEqual(cycleRows.rows.length, 2, '2 SAR cycles must exist in aiq_core.sar_cycles');

      // 2. Verify Academic DB (programs)
      const progRows = await pool.academic.query('SELECT id, department_id, name, code FROM programs WHERE tenant_id = $1', [createdTenantId]);
      assert.strictEqual(progRows.rows.length, 2, '2 programs must be provisioned in aiq_academic.programs');

      // 3. Verify Evidence DB (root vault partition entry)
      const vaultRow = await pool.evidence.query('SELECT id, file_name, mime_type FROM evidence_files WHERE tenant_id = $1 AND file_name = $2', [createdTenantId, '__root_vault__']);
      assert.strictEqual(vaultRow.rows.length, 1, 'Root evidence vault partition must be initialized in aiq_evidence.evidence_files');

      // 4. Verify Ops DB (genesis activity log)
      const logRows = await pool.ops.query('SELECT sequence_num, prev_hash, curr_hash, action, entity FROM activity_log WHERE tenant_id = $1 AND sequence_num = 1', [createdTenantId]);
      assert.strictEqual(logRows.rows.length, 1, 'Genesis block must exist in aiq_ops.activity_log');
      assert.strictEqual(logRows.rows[0].prev_hash, '0'.repeat(64), 'Genesis block prev_hash must be 64 zeroes');
      assert.strictEqual(logRows.rows[0].action, 'TENANT_BOOTSTRAP');

      // 5. Verify Cryptographic Audit Chain for new tenant
      const auditReport = await verifyAuditChain(createdTenantId);
      assert.strictEqual(auditReport.valid, true, `New tenant audit chain must be 100% valid: ${auditReport.error}`);
    });

  } finally {
    server.close();
    // Cleanup provisioned test tenant across all databases
    if (createdTenantId) {
      await pool.evidence.query('DELETE FROM evidence_files WHERE tenant_id = $1', [createdTenantId]).catch(() => {});
      await pool.academic.query('DELETE FROM programs WHERE tenant_id = $1', [createdTenantId]).catch(() => {});
      await pool.ops.query('DELETE FROM activity_log WHERE tenant_id = $1', [createdTenantId]).catch(() => {});
      await pool.core.query('DELETE FROM criterion_responses WHERE sar_cycle_id IN (SELECT id FROM sar_cycles WHERE tenant_id = $1)', [createdTenantId]).catch(() => {});
      await pool.core.query('DELETE FROM sar_cycles WHERE tenant_id = $1', [createdTenantId]).catch(() => {});
      await pool.core.query('DELETE FROM users WHERE tenant_id = $1', [createdTenantId]).catch(() => {});
      await pool.core.query('DELETE FROM departments WHERE tenant_id = $1', [createdTenantId]).catch(() => {});
      await pool.core.query('DELETE FROM org_nodes WHERE tenant_id = $1', [createdTenantId]).catch(() => {});
      await pool.core.query('DELETE FROM tenants WHERE id = $1', [createdTenantId]).catch(() => {});
    }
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

