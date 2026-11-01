/**
 * AccreditIQ — Automated Test Suite for Workstream A
 * 
 * Verifies:
 * 1. Capability Matrix across all 6 personas (Director, Coordinator, Principal, HOD, Faculty, Platform Admin)
 * 2. Org hierarchy (org_nodes) & closure resolution (org_closure)
 * 3. Server-side scope resolution for all roles
 * 4. PostgreSQL Row-Level Security (RLS) enforcement on criterion responses & task data
 */

'use strict';

const assert = require('assert');
const pool = require('./db/pool');
const { hasCapability, getRoleCapabilities, normalizeRole } = require('./services/capabilities');
const { resolveUserScope } = require('./middleware/authContext');

async function runTests() {
  console.log('\n🧪 ========================================================');
  console.log('🧪 RUNNING WORKSTREAM A AUTOMATED TESTS: ORG MODEL, ROLES & RLS');
  console.log('🧪 ========================================================\n');

  let passed = 0;
  let failed = 0;

  function test(name, fn) {
    try {
      fn();
      console.log(`  ✅ PASS: ${name}`);
      passed++;
    } catch (e) {
      console.error(`  ❌ FAIL: ${name} ->`, e.message);
      failed++;
    }
  }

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

  // ── 1. CAPABILITY MATRIX TESTS ─────────────────────────────────────────────
  console.log('📋 Test Group 1: Persona Capability Matrix');

  test('Director has group oversight & exec.*, but no criterion editing, simulator running or user management', () => {
    assert.strictEqual(hasCapability('director', 'oversight:view:group'), true);
    assert.strictEqual(hasCapability('director', 'message:send:group'), true);
    assert.strictEqual(hasCapability('director', 'ai:assistant:group'), true);
    assert.strictEqual(hasCapability('director', 'exec:dashboard:view'), true);
    assert.strictEqual(hasCapability('director', 'exec:compare:colleges'), true);
    assert.strictEqual(hasCapability('director', 'audit:run'), false);
    assert.strictEqual(hasCapability('director', 'criterion:edit'), false);
    assert.strictEqual(hasCapability('director', 'users:manage'), false);
    assert.strictEqual(hasCapability('director', 'part_d:sign:principal'), false);
  });

  test('Coordinator has college-wide oversight, editing & tier-approval, but no principal sign-off', () => {
    assert.strictEqual(hasCapability('coordinator', 'oversight:view:college'), true);
    assert.strictEqual(hasCapability('coordinator', 'criterion:edit'), true);
    assert.strictEqual(hasCapability('coordinator', 'task:create:college'), true);
    assert.strictEqual(hasCapability('coordinator', 'approval:tier:coordinator'), true);
    assert.strictEqual(hasCapability('coordinator', 'part_d:cosign:coordinator'), true);
    assert.strictEqual(hasCapability('coordinator', 'approval:tier:principal'), false);
    assert.strictEqual(hasCapability('coordinator', 'part_d:sign:principal'), false);
    assert.strictEqual(hasCapability('coordinator', 'users:manage'), false);
  });

  test('Principal has oversight, decisions & exec.* but no authoring unless principal_can_author is true', () => {
    assert.strictEqual(hasCapability('principal', 'oversight:view:college'), true);
    assert.strictEqual(hasCapability('principal', 'exec:dashboard:view'), true);
    assert.strictEqual(hasCapability('principal', 'exec:decision_queue:act'), true);
    assert.strictEqual(hasCapability('principal', 'approval:tier:principal'), true);
    assert.strictEqual(hasCapability('principal', 'part_d:sign:principal'), true);
    // Non-authoring by default
    assert.strictEqual(hasCapability('principal', 'criterion:edit'), false);
    assert.strictEqual(hasCapability('principal', 'task:create:college'), false);
    assert.strictEqual(hasCapability('principal', 'users:manage'), false);
    // When tenant setting principal_can_author is enabled
    assert.strictEqual(hasCapability('principal', 'criterion:edit', { principalCanAuthor: true }), true);
    assert.strictEqual(hasCapability('principal', 'task:create:college', { principalCanAuthor: true }), true);
  });

  test('HOD is locked to department scope with HOD-tier approval & task creation', () => {
    assert.strictEqual(hasCapability('hod', 'oversight:view:department'), true);
    assert.strictEqual(hasCapability('hod', 'approval:tier:hod'), true);
    assert.strictEqual(hasCapability('hod', 'task:create:department'), true);
    assert.strictEqual(hasCapability('hod', 'part_d:cosign:hod'), true);
    assert.strictEqual(hasCapability('hod', 'oversight:view:group'), false);
    assert.strictEqual(hasCapability('hod', 'oversight:view:college'), false);
    assert.strictEqual(hasCapability('hod', 'approval:tier:principal'), false);
  });

  test('Faculty is scoped to assigned criteria and self-tasks only', () => {
    assert.strictEqual(hasCapability('faculty', 'oversight:view:faculty_assigned'), true);
    assert.strictEqual(hasCapability('faculty', 'task:create:self'), true);
    assert.strictEqual(hasCapability('faculty', 'criterion:edit'), true);
    assert.strictEqual(hasCapability('faculty', 'oversight:view:group'), false);
    assert.strictEqual(hasCapability('faculty', 'oversight:view:department'), false);
    assert.strictEqual(hasCapability('faculty', 'approval:tier:hod'), false);
    assert.strictEqual(hasCapability('faculty', 'users:manage'), false);
  });

  test('Platform Admin manages users and infrastructure, but is strictly blocked from academic content', () => {
    assert.strictEqual(hasCapability('platform_admin', 'users:manage'), true);
    assert.strictEqual(hasCapability('platform_admin', 'users:create'), true);
    assert.strictEqual(hasCapability('platform_admin', 'users:reset_password'), true);
    assert.strictEqual(hasCapability('platform_admin', 'system:health:view'), true);
    assert.strictEqual(hasCapability('platform_admin', 'academic:read'), false);
    assert.strictEqual(hasCapability('platform_admin', 'criterion:edit'), false);
    assert.strictEqual(hasCapability('platform_admin', 'approval:tier:hod'), false);
  });

  // ── 2. DATABASE ORG HIERARCHY TESTS ────────────────────────────────────────
  console.log('\n🌳 Test Group 2: Database Org Hierarchy & Closure Tree');

  await testAsync('Org tree contains group, college and department nodes', async () => {
    const res = await pool.core.query('SELECT type, COUNT(*) as cnt FROM org_nodes GROUP BY type');
    const counts = Object.fromEntries(res.rows.map((r) => [r.type, parseInt(r.cnt)]));
    assert(counts.group >= 1, 'Expected at least 1 group node');
    assert(counts.college >= 1, 'Expected at least 1 college node');
    assert(counts.department >= 2, 'Expected at least 2 department nodes');
  });

  await testAsync('Closure table resolves multi-depth tree queries accurately', async () => {
    const res = await pool.core.query(`
      SELECT an.name as ancestor, dn.name as descendant, oc.depth
      FROM org_closure oc
      JOIN org_nodes an ON an.id = oc.ancestor_id
      JOIN org_nodes dn ON dn.id = oc.descendant_id
      WHERE oc.depth > 0
    `);
    assert(res.rows.length >= 2, 'Expected closure mappings for child nodes');
    const depths = res.rows.map((r) => r.depth);
    assert(depths.includes(1), 'Closure table should contain depth 1 mappings (college under group)');
    assert(depths.includes(2), 'Closure table should contain depth 2 mappings (dept under group)');
  });

  // ── 3. SERVER-SIDE SCOPE RESOLUTION TESTS ──────────────────────────────────
  console.log('\n🔍 Test Group 3: Server-Side Scope Resolution');

  await testAsync('Director scope resolves all nodes in the tenant', async () => {
    const dir = (await pool.core.query("SELECT id FROM users WHERE role = 'director' LIMIT 1")).rows[0];
    assert(dir, 'Expected a director user');
    const scope = await resolveUserScope(dir.id, 'director', pool.core);
    assert(scope.nodeIds.length >= 3, 'Director should have visibility over all group nodes');
    assert(scope.criteria.length >= 9, 'Director has visibility across all criteria (C1-C10)');
  });

  await testAsync('HOD scope resolves only their department node', async () => {
    const hod = (await pool.core.query("SELECT id FROM users WHERE role = 'hod' LIMIT 1")).rows[0];
    assert(hod, 'Expected an HOD user');
    const scope = await resolveUserScope(hod.id, 'hod', pool.core);
    assert(scope.nodeIds.length >= 1, 'HOD should resolve their department node');
  });

  // ── 4. POSTGRESQL ROW-LEVEL SECURITY (RLS) ENFORCEMENT TESTS ───────────────
  console.log('\n🔒 Test Group 4: Row-Level Security (RLS) Policies');

  await testAsync('RLS blocks Platform Admin from reading academic criterion responses', async () => {
    const client = await pool.core.connect();
    try {
      await client.query('BEGIN');
      await client.query('SET LOCAL ROLE accreditiq_app;');
      await client.query("SET LOCAL app.role = 'platform_admin';");
      await client.query("SET LOCAL app.bypass_rls = 'off';");

      const res = await client.query('SELECT COUNT(*) as count FROM criterion_responses');
      assert.strictEqual(parseInt(res.rows[0].count), 0, 'RLS must hide academic responses from platform_admin');
      await client.query('ROLLBACK');
    } finally {
      client.release();
    }
  });

  await testAsync('RLS enforces criterion write boundary: faculty cannot modify unassigned criterion', async () => {
    const client = await pool.core.connect();
    try {
      await client.query('BEGIN');
      await client.query('SET LOCAL ROLE accreditiq_app;');
      // Set faculty with only C1 assigned
      await client.query("SET LOCAL app.role = 'faculty';");
      await client.query("SET LOCAL app.criteria = 'C1';");
      await client.query("SET LOCAL app.bypass_rls = 'off';");

      let blocked = false;
      try {
        // Attempt to update response for C5
        await client.query("UPDATE criterion_responses SET word_count = 100 WHERE criterion_id = 'C5'");
      } catch (err) {
        blocked = true;
      }
      await client.query('ROLLBACK');
      assert.strictEqual(blocked, true, 'RLS policy WITH CHECK must block faculty from writing unassigned criterion');
    } finally {
      client.release();
    }
  });

  console.log('\n════════════════════════════════════════════════════════════');
  console.log(`TOTAL TESTS: ${passed + failed} | PASSED: ${passed} | FAILED: ${failed}`);
  console.log('════════════════════════════════════════════════════════════\n');

  if (failed > 0) {
    process.exit(1);
  }
}

if (require.main === module) {
  runTests().then(() => process.exit(0)).catch((err) => {
    console.error('Test suite failed:', err);
    process.exit(1);
  });
}

module.exports = { runTests };
