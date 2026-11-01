'use strict';
const pool = require('../db/pool');
const { randomUUID } = require('crypto');

async function runRlsTestSuite() {
  console.log('========================================================================');
  console.log('ACCREDITIQ TDD SUITE: MULTI-DOMAIN ROW-LEVEL SECURITY & TENANT ISOLATION');
  console.log('========================================================================\n');

  let passed = 0;
  let failed = 0;

  function assert(condition, testName, details = '') {
    if (condition) {
      console.log(`[PASS] ${testName}`);
      passed++;
    } else {
      console.error(`[FAIL] ${testName} - ${details}`);
      failed++;
    }
  }

  // Domain Tables to check for RLS and FORCE RLS
  const expectedDomainTables = {
    core: ['users', 'tasks', 'criterion_responses', 'conversations', 'messages', 'sar_cycles'],
    evidence: ['evidence_files', 'evidence_links', 'department_events', 'event_proofs'],
    academic: ['courses', 'course_outcomes', 'student_assessments', 'programs', 'action_taken_reports'],
    ai: ['ai_runs', 'claim_verifications'],
    ops: ['activity_log', 'login_events']
  };

  // Test 1: Check that RLS is enabled and FORCE RLS is active on all domain tables
  console.log('--- TEST GROUP 1: RLS Table Status Across All 5 Domains ---');
  for (const [domainName, tables] of Object.entries(expectedDomainTables)) {
    const domainPool = pool[domainName] || pool.pools[domainName];
    if (!domainPool) {
      assert(false, `Pool for domain '${domainName}' exists`, 'Pool is null or undefined');
      continue;
    }

    try {
      const res = await domainPool.query(`
        SELECT relname, relrowsecurity, relforcerowsecurity
        FROM pg_class
        WHERE relnamespace = 'public'::regnamespace AND relname = ANY($1::text[]);
      `, [tables]);

      const foundMap = {};
      res.rows.forEach(r => {
        foundMap[r.relname] = { rls: r.relrowsecurity, force: r.relforcerowsecurity };
      });

      for (const table of tables) {
        const status = foundMap[table];
        assert(
          status && status.rls === true,
          `Domain '${domainName}' -> Table '${table}' has RLS enabled`,
          status ? `rls=${status.rls}, force=${status.force}` : 'Table not found'
        );
        assert(
          status && status.force === true,
          `Domain '${domainName}' -> Table '${table}' has FORCE ROW LEVEL SECURITY enabled`,
          status ? `force=${status.force}` : 'Table not found'
        );
      }
    } catch (err) {
      assert(false, `Query RLS status on domain '${domainName}'`, err.message);
    }
  }

  // Test 2: Multi-Tenant Data Isolation Test on Academic Domain (Courses)
  console.log('\n--- TEST GROUP 2: Tenant Isolation on Academic Domain (Courses) ---');
  const tenantA = randomUUID();
  const tenantB = randomUUID();
  const programIdA = randomUUID();
  const deptIdA = randomUUID();
  const clientAcademic = await (pool.academic || pool.core).connect();

  try {
    const courseCodeA = `TST_${Date.now().toString().slice(-6)}`;
    await clientAcademic.query('BEGIN');
    await clientAcademic.query("SELECT set_config('app.bypass_rls', 'true', true)");
    // Insert supporting program record
    await clientAcademic.query(`
      INSERT INTO programs (id, tenant_id, department_id, name, code)
      VALUES ($1, $2, $3, 'Electrical Engg', 'EE');
    `, [programIdA, tenantA, deptIdA]);

    await clientAcademic.query(`
      INSERT INTO courses (id, tenant_id, program_id, code, title, semester, academic_year)
      VALUES ($1, $2, $3, $4, 'Tenant A Course', 1, '2025-2026');
    `, [randomUUID(), tenantA, programIdA, courseCodeA]);
    await clientAcademic.query('COMMIT');

    // Query as Tenant A under non-owner accreditiq_app role
    await clientAcademic.query('BEGIN');
    await clientAcademic.query('SET LOCAL ROLE accreditiq_app');
    await clientAcademic.query("SELECT set_config('app.bypass_rls', 'false', true)");
    await clientAcademic.query("SELECT set_config('app.tenant_id', $1, true)", [tenantA]);
    const resTenantA = await clientAcademic.query("SELECT * FROM courses WHERE code = $1", [courseCodeA]);
    assert(resTenantA.rows.length === 1, 'Tenant A can see their own course record', `Found ${resTenantA.rows.length} rows`);
    await clientAcademic.query('COMMIT');

    // Query as Tenant B under non-owner accreditiq_app role (Should see 0 rows due to RLS)
    await clientAcademic.query('BEGIN');
    await clientAcademic.query('SET LOCAL ROLE accreditiq_app');
    await clientAcademic.query("SELECT set_config('app.bypass_rls', 'false', true)");
    await clientAcademic.query("SELECT set_config('app.tenant_id', $1, true)", [tenantB]);
    const resTenantB = await clientAcademic.query("SELECT * FROM courses WHERE code = $1", [courseCodeA]);
    assert(resTenantB.rows.length === 0, 'Tenant B CANNOT see Tenant A course record (Isolated)', `Expected 0, got ${resTenantB.rows.length}`);
    await clientAcademic.query('COMMIT');

    // Cleanup
    await clientAcademic.query('BEGIN');
    await clientAcademic.query("SELECT set_config('app.bypass_rls', 'true', true)");
    await clientAcademic.query("DELETE FROM courses WHERE code = $1", [courseCodeA]);
    await clientAcademic.query("DELETE FROM programs WHERE id = $1", [programIdA]);
    await clientAcademic.query('COMMIT');
  } catch (err) {
    assert(false, 'Academic domain tenant isolation test execution', err.message);
  } finally {
    clientAcademic.release();
  }

  // Test 3: Multi-Tenant Data Isolation Test on Evidence Domain (Evidence Files)
  console.log('\n--- TEST GROUP 3: Tenant Isolation on Evidence Domain (Evidence Files) ---');
  const clientEvidence = await (pool.evidence || pool.core).connect();
  try {
    const fileHashA = `hash_${Date.now().toString().slice(-8)}`;
    const uploaderId = randomUUID();
    await clientEvidence.query('BEGIN');
    await clientEvidence.query("SELECT set_config('app.bypass_rls', 'true', true)");
    await clientEvidence.query(`
      INSERT INTO evidence_files (id, tenant_id, file_name, mime_type, size_bytes, sha256_hash, storage_url, uploaded_by)
      VALUES ($1, $2, 'tenant_a_doc.pdf', 'application/pdf', 1024, $3, 'https://storage.accreditiq.internal/doc.pdf', $4);
    `, [randomUUID(), tenantA, fileHashA, uploaderId]);
    await clientEvidence.query('COMMIT');

    // Query as Tenant A under non-owner accreditiq_app role
    await clientEvidence.query('BEGIN');
    await clientEvidence.query('SET LOCAL ROLE accreditiq_app');
    await clientEvidence.query("SELECT set_config('app.bypass_rls', 'false', true)");
    await clientEvidence.query("SELECT set_config('app.tenant_id', $1, true)", [tenantA]);
    const resEvA = await clientEvidence.query("SELECT * FROM evidence_files WHERE sha256_hash = $1", [fileHashA]);
    assert(resEvA.rows.length === 1, 'Tenant A can see their own evidence file', `Found ${resEvA.rows.length} rows`);
    await clientEvidence.query('COMMIT');

    // Query as Tenant B under non-owner accreditiq_app role (Should see 0 rows due to RLS)
    await clientEvidence.query('BEGIN');
    await clientEvidence.query('SET LOCAL ROLE accreditiq_app');
    await clientEvidence.query("SELECT set_config('app.bypass_rls', 'false', true)");
    await clientEvidence.query("SELECT set_config('app.tenant_id', $1, true)", [tenantB]);
    const resEvB = await clientEvidence.query("SELECT * FROM evidence_files WHERE sha256_hash = $1", [fileHashA]);
    assert(resEvB.rows.length === 0, 'Tenant B CANNOT see Tenant A evidence file (Isolated)', `Expected 0, got ${resEvB.rows.length}`);
    await clientEvidence.query('COMMIT');

    // Cleanup
    await clientEvidence.query('BEGIN');
    await clientEvidence.query("SELECT set_config('app.bypass_rls', 'true', true)");
    await clientEvidence.query("DELETE FROM evidence_files WHERE sha256_hash = $1", [fileHashA]);
    await clientEvidence.query('COMMIT');
  } catch (err) {
    assert(false, 'Evidence domain tenant isolation test execution', err.message);
  } finally {
    clientEvidence.release();
  }

  console.log('\n========================================================================');
  console.log(`TOTAL TESTS: ${passed + failed} | PASSED: ${passed} | FAILED: ${failed}`);
  console.log('========================================================================');

  process.exit(failed > 0 ? 1 : 0);
}

runRlsTestSuite().catch(err => {
  console.error('Fatal test error:', err);
  process.exit(1);
});
