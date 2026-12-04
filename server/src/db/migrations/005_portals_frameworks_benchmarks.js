/**
 * AccreditIQ — Migration 005: Phase 3 & Phase 4 Schemas
 *
 * Adds:
 * - aiq_academic.survey_public_tokens
 * - aiq_academic.stakeholder_portal_submissions
 * - aiq_evidence.evidence_files.dhash & event_proofs.dhash
 * - aiq_core.framework_packs
 * - aiq_ops.policy_updates
 */

'use strict';

const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../../.env') });
const pool = require('../pool');

async function runMigration() {
  console.log('Running Migration 005: Phase 3 & 4 Schemas...');

  const academicPool = pool.academic || pool.core;
  const evidencePool = pool.evidence || pool.core;
  const corePool = pool.core;
  const opsPool = pool.ops || pool.core;

  if (academicPool) {
    await academicPool.query(`
      CREATE TABLE IF NOT EXISTS stakeholder_surveys (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        survey_type VARCHAR(50) NOT NULL CHECK (survey_type IN ('COURSE_EXIT', 'PROGRAM_EXIT', 'ALUMNI', 'EMPLOYER', 'FACULTY')),
        title VARCHAR(255) NOT NULL,
        department_code VARCHAR(20) NOT NULL,
        academic_year VARCHAR(10) NOT NULL,
        course_id UUID,
        questions JSONB NOT NULL DEFAULT '[]',
        status VARCHAR(20) DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'CLOSED')),
        tenant_id UUID,
        created_at TIMESTAMPTZ DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS survey_responses (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        survey_id UUID NOT NULL REFERENCES stakeholder_surveys(id) ON DELETE CASCADE,
        respondent_category VARCHAR(50) NOT NULL,
        ratings JSONB NOT NULL DEFAULT '{}',
        comments TEXT,
        tenant_id UUID,
        submitted_at TIMESTAMPTZ DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS survey_public_tokens (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        tenant_id UUID,
        survey_id UUID NOT NULL REFERENCES stakeholder_surveys(id) ON DELETE CASCADE,
        token_hash VARCHAR(64) UNIQUE NOT NULL,
        target_role VARCHAR(40) NOT NULL DEFAULT 'STUDENT',
        max_uses INTEGER DEFAULT 500,
        use_count INTEGER DEFAULT 0,
        expires_at TIMESTAMPTZ NOT NULL,
        created_at TIMESTAMPTZ DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS stakeholder_portal_submissions (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        tenant_id UUID,
        portal_type VARCHAR(30) NOT NULL CHECK (portal_type IN ('student', 'alumni', 'employer')),
        token_hash VARCHAR(64) NOT NULL,
        submitter_name VARCHAR(200) NOT NULL,
        submitter_email VARCHAR(200),
        department_code VARCHAR(20) DEFAULT 'CE',
        payload JSONB NOT NULL DEFAULT '{}',
        proof_url TEXT,
        verified BOOLEAN DEFAULT false,
        submitted_at TIMESTAMPTZ DEFAULT NOW()
      );
    `);

    for (const tbl of ['survey_public_tokens', 'stakeholder_portal_submissions']) {
      await academicPool.query(`
        ALTER TABLE IF EXISTS ${tbl} ENABLE ROW LEVEL SECURITY;
        ALTER TABLE IF EXISTS ${tbl} FORCE ROW LEVEL SECURITY;
        DROP POLICY IF EXISTS rls_tenant_${tbl} ON ${tbl};
        CREATE POLICY rls_tenant_${tbl} ON ${tbl}
          FOR ALL
          USING (
            current_setting('app.bypass_rls', true) = 'true'
            OR tenant_id IS NULL
            OR tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid
          );
      `).catch(() => {});
    }
  }

  if (evidencePool) {
    await evidencePool.query(`
      ALTER TABLE IF EXISTS evidence_files ADD COLUMN IF NOT EXISTS dhash VARCHAR(16);
      ALTER TABLE IF EXISTS event_proofs ADD COLUMN IF NOT EXISTS dhash VARCHAR(16);
      CREATE INDEX IF NOT EXISTS idx_evidence_files_dhash ON evidence_files(dhash);
      CREATE INDEX IF NOT EXISTS idx_event_proofs_dhash ON event_proofs(dhash);
    `);
  }

  if (corePool) {
    await corePool.query(`
      CREATE TABLE IF NOT EXISTS framework_packs (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        tenant_id UUID,
        pack_key VARCHAR(100) NOT NULL,
        version VARCHAR(30) NOT NULL,
        framework_type VARCHAR(30) NOT NULL CHECK (framework_type IN ('NBA_TIER2', 'NBA_TIER1', 'NAAC', 'NIRF', 'ABET')),
        title VARCHAR(255) NOT NULL,
        total_marks INTEGER NOT NULL DEFAULT 1000,
        schema_json JSONB NOT NULL,
        is_active BOOLEAN DEFAULT false,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        UNIQUE(pack_key, version)
      );
    `);
  }

  if (opsPool) {
    await opsPool.query(`
      CREATE TABLE IF NOT EXISTS policy_updates (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        tenant_id UUID,
        source_name VARCHAR(80) NOT NULL,
        source_url TEXT,
        title VARCHAR(500) NOT NULL,
        summary TEXT,
        affected_criteria JSONB NOT NULL DEFAULT '[]',
        content_hash VARCHAR(64) UNIQUE NOT NULL,
        pack_diff JSONB DEFAULT '{}',
        status VARCHAR(30) DEFAULT 'NEW' CHECK (status IN ('NEW', 'REVIEWED', 'APPLIED')),
        published_at TIMESTAMPTZ DEFAULT NOW(),
        detected_at TIMESTAMPTZ DEFAULT NOW()
      );
    `);
  }

  console.log('Migration 005 completed successfully!');
}

if (require.main === module) {
  runMigration()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('Migration 005 failed:', err);
      process.exit(1);
    });
}

module.exports = { runMigration };
