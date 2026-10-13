/**
 * AccreditIQ — 5-Domain Database Schema Migration Runner
 * 
 * Provisions domain-specific schemas across the 5 Neon PostgreSQL databases:
 * 1. aiq_core     (Tenancy, Users, Roles, Cycles, Criteria, Approvals, Tasks)
 * 2. aiq_evidence (Evidence Vault metadata, SHA-256, Graph links, pgvector, tsvector)
 * 3. aiq_academic (Programs, Courses, COs, POs, Articulation Matrix, Encrypted Assessments)
 * 4. aiq_ai       (AIRuns Trust Records, Claim Verifications, Prompt Registry)
 * 5. aiq_ops      (Outbox Relay Queue, Hash-Chained Activity Log, Rate Limits)
 */

const { Client } = require('pg');
require('dotenv').config();

const SCHEMAS = {
  // ── Database 1: aiq_core ──────────────────────────────────────────────────
  core: {
    url: process.env.DATABASE_URL_CORE_DIRECT || process.env.DATABASE_URL_CORE,
    sql: `
      CREATE TABLE IF NOT EXISTS tenants (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        name VARCHAR(255) NOT NULL,
        code VARCHAR(50) UNIQUE NOT NULL,
        established_year INTEGER,
        created_at TIMESTAMPTZ DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS departments (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        tenant_id UUID REFERENCES tenants(id),
        name VARCHAR(255) NOT NULL,
        code VARCHAR(50) NOT NULL,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        UNIQUE(tenant_id, code)
      );

      CREATE TABLE IF NOT EXISTS users (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        tenant_id UUID REFERENCES tenants(id),
        department_id UUID REFERENCES departments(id),
        name VARCHAR(255) NOT NULL,
        email VARCHAR(255) UNIQUE NOT NULL,
        password_hash VARCHAR(255),
        role VARCHAR(50) NOT NULL CHECK (role IN ('Director', 'Principal', 'Coordinator', 'HOD', 'Faculty', 'Reviewer', 'Admin')),
        is_active BOOLEAN DEFAULT true,
        created_at TIMESTAMPTZ DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS criteria (
        id VARCHAR(5) PRIMARY KEY,
        number INTEGER NOT NULL,
        title VARCHAR(255) NOT NULL,
        max_marks INTEGER NOT NULL,
        cluster VARCHAR(100),
        created_at TIMESTAMPTZ DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS sar_cycles (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        tenant_id UUID REFERENCES tenants(id),
        department_id UUID REFERENCES departments(id),
        academic_year VARCHAR(20) NOT NULL,
        status VARCHAR(50) DEFAULT 'draft' CHECK (status IN ('draft', 'in_review', 'submitted', 'approved')),
        submission_deadline TIMESTAMPTZ,
        created_at TIMESTAMPTZ DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS criterion_responses (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        sar_cycle_id UUID NOT NULL REFERENCES sar_cycles(id),
        criterion_id VARCHAR(5) NOT NULL REFERENCES criteria(id),
        owner_user_id UUID REFERENCES users(id),
        response_text TEXT,
        word_count INTEGER DEFAULT 0,
        scored_marks NUMERIC(6,2) DEFAULT 0,
        completion_pct NUMERIC(5,2) DEFAULT 0,
        status VARCHAR(50) DEFAULT 'not_started' CHECK (status IN ('not_started', 'in_progress', 'ready_for_review', 'approved', 'returned')),
        updated_at TIMESTAMPTZ DEFAULT NOW(),
        UNIQUE(sar_cycle_id, criterion_id)
      );

      CREATE TABLE IF NOT EXISTS sar_approvals (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        criterion_response_id UUID NOT NULL REFERENCES criterion_responses(id),
        tier VARCHAR(30) NOT NULL CHECK (tier IN ('Faculty', 'ModuleCoordinator', 'HOD', 'Coordinator', 'Principal')),
        approver_user_id UUID NOT NULL REFERENCES users(id),
        action VARCHAR(20) NOT NULL CHECK (action IN ('APPROVED', 'RETURNED')),
        comments TEXT,
        created_at TIMESTAMPTZ DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS tasks (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        sar_cycle_id UUID NOT NULL REFERENCES sar_cycles(id),
        criterion_id VARCHAR(5) REFERENCES criteria(id),
        title VARCHAR(500) NOT NULL,
        assigned_to UUID REFERENCES users(id),
        due_date DATE,
        priority VARCHAR(20) DEFAULT 'Medium' CHECK (priority IN ('High', 'Medium', 'Low')),
        status VARCHAR(50) DEFAULT 'Pending' CHECK (status IN ('Pending', 'In Progress', 'Complete', 'Overdue')),
        created_at TIMESTAMPTZ DEFAULT NOW()
      );
    `,
  },

  // ── Database 2: aiq_evidence ──────────────────────────────────────────────
  evidence: {
    url: process.env.DATABASE_URL_EVIDENCE_DIRECT || process.env.DATABASE_URL_EVIDENCE,
    sql: `
      CREATE EXTENSION IF NOT EXISTS vector;

      CREATE TABLE IF NOT EXISTS evidence_files (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        tenant_id UUID NOT NULL,
        b2_file_id VARCHAR(255) NOT NULL,
        file_name VARCHAR(500) NOT NULL,
        mime_type VARCHAR(100),
        size_bytes BIGINT,
        sha256_hash VARCHAR(64) NOT NULL,
        storage_url TEXT NOT NULL,
        uploaded_by UUID NOT NULL,
        created_at TIMESTAMPTZ DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS evidence_links (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        evidence_file_id UUID NOT NULL REFERENCES evidence_files(id) ON DELETE CASCADE,
        criterion_id VARCHAR(5) NOT NULL,
        subcriterion_code VARCHAR(50),
        page_number INTEGER,
        region_anchor JSONB,
        verification_status VARCHAR(50) DEFAULT 'VERIFIED' CHECK (verification_status IN ('PENDING', 'VERIFIED', 'FLAGGED')),
        created_at TIMESTAMPTZ DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS knowledge_chunks (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        evidence_file_id UUID NOT NULL REFERENCES evidence_files(id) ON DELETE CASCADE,
        chunk_index INTEGER NOT NULL,
        content TEXT NOT NULL,
        embedding vector(1024),
        tsv_content tsvector GENERATED ALWAYS AS (to_tsvector('english', content)) STORED,
        created_at TIMESTAMPTZ DEFAULT NOW()
      );

      CREATE INDEX IF NOT EXISTS idx_chunks_tsv ON knowledge_chunks USING GIN(tsv_content);
    `,
  },

  // ── Database 3: aiq_academic ──────────────────────────────────────────────
  academic: {
    url: process.env.DATABASE_URL_ACADEMIC_DIRECT || process.env.DATABASE_URL_ACADEMIC,
    sql: `
      CREATE TABLE IF NOT EXISTS programs (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        tenant_id UUID NOT NULL,
        department_id UUID NOT NULL,
        name VARCHAR(255) NOT NULL,
        code VARCHAR(50) NOT NULL,
        created_at TIMESTAMPTZ DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS courses (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        program_id UUID NOT NULL REFERENCES programs(id),
        code VARCHAR(50) NOT NULL,
        title VARCHAR(255) NOT NULL,
        semester INTEGER NOT NULL,
        academic_year VARCHAR(20) NOT NULL,
        syllabus_pdf_url TEXT,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        UNIQUE(program_id, code, academic_year)
      );

      CREATE TABLE IF NOT EXISTS course_outcomes (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        course_id UUID NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
        co_number VARCHAR(10) NOT NULL,
        statement TEXT NOT NULL,
        bloom_level VARCHAR(20),
        created_at TIMESTAMPTZ DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS articulation_matrix (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        course_id UUID NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
        co_id UUID NOT NULL REFERENCES course_outcomes(id) ON DELETE CASCADE,
        target_code VARCHAR(10) NOT NULL,
        mapping_level INTEGER NOT NULL CHECK (mapping_level BETWEEN 0 AND 3),
        justification TEXT,
        is_locked BOOLEAN DEFAULT false,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        UNIQUE(co_id, target_code)
      );

      CREATE TABLE IF NOT EXISTS student_assessments (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        course_id UUID NOT NULL REFERENCES courses(id),
        encrypted_student_pii TEXT NOT NULL,
        exam_type VARCHAR(50) NOT NULL,
        score NUMERIC(6,2) NOT NULL,
        max_score NUMERIC(6,2) NOT NULL,
        attainment_percentage NUMERIC(5,2),
        created_at TIMESTAMPTZ DEFAULT NOW()
      );
    `,
  },

  // ── Database 4: aiq_ai ────────────────────────────────────────────────────
  ai: {
    url: process.env.DATABASE_URL_AI_DIRECT || process.env.DATABASE_URL_AI,
    sql: `
      CREATE TABLE IF NOT EXISTS ai_runs (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        ai_run_id VARCHAR(100) UNIQUE NOT NULL,
        task VARCHAR(100) NOT NULL,
        provider VARCHAR(50) NOT NULL,
        pool VARCHAR(10) NOT NULL,
        model VARCHAR(100) NOT NULL,
        prompt_hash VARCHAR(64),
        latency_ms INTEGER NOT NULL,
        prompt_tokens INTEGER DEFAULT 0,
        completion_tokens INTEGER DEFAULT 0,
        total_tokens INTEGER DEFAULT 0,
        created_at TIMESTAMPTZ DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS claim_verifications (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        ai_run_id VARCHAR(100) REFERENCES ai_runs(ai_run_id),
        claim_text TEXT NOT NULL,
        evidence_file_id UUID,
        verdict VARCHAR(30) NOT NULL CHECK (verdict IN ('ENTAILMENT', 'CONTRADICTION', 'NEUTRAL')),
        confidence NUMERIC(4,3),
        created_at TIMESTAMPTZ DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS prompt_versions (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        task VARCHAR(100) NOT NULL,
        version INTEGER NOT NULL,
        system_prompt TEXT NOT NULL,
        is_active BOOLEAN DEFAULT true,
        created_at TIMESTAMPTZ DEFAULT NOW()
      );
    `,
  },

  // ── Database 5: aiq_ops ───────────────────────────────────────────────────
  ops: {
    url: process.env.DATABASE_URL_OPS_DIRECT || process.env.DATABASE_URL_OPS,
    sql: `
      CREATE TABLE IF NOT EXISTS outbox (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        aggregate_type VARCHAR(100) NOT NULL,
        aggregate_id VARCHAR(255) NOT NULL,
        event_type VARCHAR(100) NOT NULL,
        payload JSONB NOT NULL,
        status VARCHAR(30) DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'PROCESSING', 'COMPLETED', 'FAILED')),
        retry_count INTEGER DEFAULT 0,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        processed_at TIMESTAMPTZ
      );

      CREATE TABLE IF NOT EXISTS activity_log (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        sequence_num BIGSERIAL,
        prev_hash VARCHAR(64) NOT NULL,
        curr_hash VARCHAR(64) NOT NULL,
        actor_id UUID,
        action VARCHAR(100) NOT NULL,
        entity VARCHAR(100),
        payload JSONB,
        created_at TIMESTAMPTZ DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS rate_limits (
        id VARCHAR(100) PRIMARY KEY,
        tokens_remaining INTEGER NOT NULL,
        last_refill TIMESTAMPTZ NOT NULL
      );
    `,
  },
};

async function migrate() {
  console.log('\n🚀 Starting 5-Domain Neon Database Migration Runner...\n');

  for (const [name, config] of Object.entries(SCHEMAS)) {
    console.log(`Migrating domain: aiq_${name}...`);
    const client = new Client({
      connectionString: config.url,
      ssl: { rejectUnauthorized: false },
    });

    try {
      await client.connect();
      await client.query(config.sql);
      console.log(`✅ aiq_${name} schema migrated successfully!`);
    } catch (err) {
      console.error(`❌ aiq_${name} migration error: ${err.message}`);
      throw err;
    } finally {
      await client.end();
    }
  }

  console.log('\n🎉 ALL 5 NEON DOMAIN DATABASES SUCCESSFULLY MIGRATED & INITIALIZED!\n');
}

migrate().catch(e => {
  console.error('Migration failed:', e.message);
  process.exit(1);
});
