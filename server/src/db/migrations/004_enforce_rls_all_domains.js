'use strict';
const pool = require('../pool');

async function setupAppRole(domainPool, domainName) {
  if (!domainPool) return;
  console.log(`Setting up accreditiq_app non-owner role on domain: ${domainName}...`);
  await domainPool.query(`
    DO $$
    BEGIN
      IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'accreditiq_app') THEN
        CREATE ROLE accreditiq_app NOBYPASSRLS;
      ELSE
        ALTER ROLE accreditiq_app NOBYPASSRLS;
      END IF;
    END
    $$;
    GRANT accreditiq_app TO current_user;
    GRANT ALL ON ALL TABLES IN SCHEMA public TO accreditiq_app;
    GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO accreditiq_app;
    GRANT ALL ON SCHEMA public TO accreditiq_app;
  `);
}

async function runMigration() {
  console.log('Running Migration 004: Enforce Multi-Domain RLS & Role Isolation...');

  const domains = [
    { name: 'core', pool: pool.core },
    { name: 'evidence', pool: pool.evidence || pool.core },
    { name: 'academic', pool: pool.academic || pool.core },
    { name: 'ai', pool: pool.ai || pool.core },
    { name: 'ops', pool: pool.ops || pool.core },
  ];

  for (const d of domains) {
    if (d.pool) {
      await setupAppRole(d.pool, d.name);
    }
  }

  // ==========================================
  // 1. CORE DOMAIN
  // ==========================================
  if (pool.core) {
    console.log('Applying RLS and FORCE RLS on core domain...');
    const coreTables = [
      'users', 'tasks', 'criterion_responses', 'conversations', 
      'messages', 'sar_cycles', 'org_nodes', 'memberships', 
      'criterion_assignments', 'sar_approvals', 'saved_messages', 'request_cards'
    ];
    for (const tbl of coreTables) {
      await pool.core.query(`
        ALTER TABLE IF EXISTS ${tbl} ENABLE ROW LEVEL SECURITY;
        ALTER TABLE IF EXISTS ${tbl} FORCE ROW LEVEL SECURITY;
      `);
    }
  }

  // ==========================================
  // 2. EVIDENCE DOMAIN
  // ==========================================
  const evidencePool = pool.evidence || pool.core;
  if (evidencePool) {
    console.log('Applying Tenancy & RLS on evidence domain...');
    await evidencePool.query(`
      ALTER TABLE IF EXISTS evidence_files ADD COLUMN IF NOT EXISTS tenant_id uuid;
      ALTER TABLE IF EXISTS evidence_files ALTER COLUMN b2_file_id DROP NOT NULL;
      ALTER TABLE IF EXISTS evidence_links ADD COLUMN IF NOT EXISTS tenant_id uuid;
      ALTER TABLE IF EXISTS department_events ADD COLUMN IF NOT EXISTS tenant_id uuid;
      ALTER TABLE IF EXISTS event_proofs ADD COLUMN IF NOT EXISTS tenant_id uuid;
      ALTER TABLE IF EXISTS knowledge_chunks ADD COLUMN IF NOT EXISTS tenant_id uuid;
    `);

    const evidenceTables = ['evidence_files', 'evidence_links', 'department_events', 'event_proofs', 'knowledge_chunks'];
    for (const tbl of evidenceTables) {
      await evidencePool.query(`
        ALTER TABLE IF EXISTS ${tbl} ENABLE ROW LEVEL SECURITY;
        ALTER TABLE IF EXISTS ${tbl} FORCE ROW LEVEL SECURITY;
        DROP POLICY IF EXISTS rls_tenant_${tbl} ON ${tbl};
        CREATE POLICY rls_tenant_${tbl} ON ${tbl}
          FOR ALL
          USING (
            current_setting('app.bypass_rls', true) = 'true'
            OR (tenant_id IS NOT NULL AND tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
          );
      `);
    }
  }

  // ==========================================
  // 3. ACADEMIC DOMAIN
  // ==========================================
  const academicPool = pool.academic || pool.core;
  if (academicPool) {
    console.log('Applying Tenancy & RLS on academic domain...');
    await academicPool.query(`
      ALTER TABLE IF EXISTS courses ADD COLUMN IF NOT EXISTS tenant_id uuid;
      ALTER TABLE IF EXISTS course_outcomes ADD COLUMN IF NOT EXISTS tenant_id uuid;
      ALTER TABLE IF EXISTS student_assessments ADD COLUMN IF NOT EXISTS tenant_id uuid;
      ALTER TABLE IF EXISTS programs ADD COLUMN IF NOT EXISTS tenant_id uuid;
      ALTER TABLE IF EXISTS action_taken_reports ADD COLUMN IF NOT EXISTS tenant_id uuid;
      ALTER TABLE IF EXISTS articulation_matrix ADD COLUMN IF NOT EXISTS tenant_id uuid;
      ALTER TABLE IF EXISTS stakeholder_surveys ADD COLUMN IF NOT EXISTS tenant_id uuid;
      ALTER TABLE IF EXISTS survey_responses ADD COLUMN IF NOT EXISTS tenant_id uuid;
    `);

    const academicTables = [
      'courses', 'course_outcomes', 'student_assessments', 
      'programs', 'action_taken_reports', 'articulation_matrix', 
      'stakeholder_surveys', 'survey_responses'
    ];
    for (const tbl of academicTables) {
      await academicPool.query(`
        ALTER TABLE IF EXISTS ${tbl} ENABLE ROW LEVEL SECURITY;
        ALTER TABLE IF EXISTS ${tbl} FORCE ROW LEVEL SECURITY;
        DROP POLICY IF EXISTS rls_tenant_${tbl} ON ${tbl};
        CREATE POLICY rls_tenant_${tbl} ON ${tbl}
          FOR ALL
          USING (
            current_setting('app.bypass_rls', true) = 'true'
            OR (tenant_id IS NOT NULL AND tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
          );
      `);
    }
  }

  // ==========================================
  // 4. AI DOMAIN
  // ==========================================
  const aiPool = pool.ai || pool.core;
  if (aiPool) {
    console.log('Applying Tenancy & RLS on ai domain...');
    await aiPool.query(`
      ALTER TABLE IF EXISTS ai_runs ADD COLUMN IF NOT EXISTS tenant_id uuid;
      ALTER TABLE IF EXISTS claim_verifications ADD COLUMN IF NOT EXISTS tenant_id uuid;
      ALTER TABLE IF EXISTS prompt_versions ADD COLUMN IF NOT EXISTS tenant_id uuid;
    `);

    const aiTables = ['ai_runs', 'claim_verifications', 'prompt_versions'];
    for (const tbl of aiTables) {
      await aiPool.query(`
        ALTER TABLE IF EXISTS ${tbl} ENABLE ROW LEVEL SECURITY;
        ALTER TABLE IF EXISTS ${tbl} FORCE ROW LEVEL SECURITY;
        DROP POLICY IF EXISTS rls_tenant_${tbl} ON ${tbl};
        CREATE POLICY rls_tenant_${tbl} ON ${tbl}
          FOR ALL
          USING (
            current_setting('app.bypass_rls', true) = 'true'
            OR (tenant_id IS NOT NULL AND tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
          );
      `);
    }
  }

  // ==========================================
  // 5. OPS DOMAIN
  // ==========================================
  const opsPool = pool.ops || pool.core;
  if (opsPool) {
    console.log('Applying Tenancy & RLS on ops domain...');
    await opsPool.query(`
      ALTER TABLE IF EXISTS activity_log ADD COLUMN IF NOT EXISTS tenant_id uuid;
      ALTER TABLE IF EXISTS login_events ADD COLUMN IF NOT EXISTS tenant_id uuid;
    `);

    const opsTables = ['activity_log', 'login_events'];
    for (const tbl of opsTables) {
      await opsPool.query(`
        ALTER TABLE IF EXISTS ${tbl} ENABLE ROW LEVEL SECURITY;
        ALTER TABLE IF EXISTS ${tbl} FORCE ROW LEVEL SECURITY;
        DROP POLICY IF EXISTS rls_tenant_${tbl} ON ${tbl};
        CREATE POLICY rls_tenant_${tbl} ON ${tbl}
          FOR ALL
          USING (
            current_setting('app.bypass_rls', true) = 'true'
            OR (tenant_id IS NOT NULL AND tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
          );
      `);
    }
  }

  console.log('Migration 004 completed successfully!');
  process.exit(0);
}

runMigration().catch(err => {
  console.error('Migration failed:', err);
  process.exit(1);
});
