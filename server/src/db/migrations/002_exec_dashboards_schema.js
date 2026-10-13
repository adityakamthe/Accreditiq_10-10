/**
 * AccreditIQ — Migration 002: Executive Dashboard Data Layer & Schema
 * 
 * Tables created:
 * 1. readiness_snapshots (daily/event snapshot of readiness, score range, per-criterion & KPIs)
 * 2. change_events (normalized audit/change feed with deltas)
 * 3. user_view_state (last seen timestamp and active scope)
 * 4. dept_targets (leader-defined targets and milestones)
 * 5. alert_rules (configurable alert thresholds)
 * 6. alerts (generated actionable alerts)
 */

'use strict';

const path = require('path');
require('dotenv').config();
require('dotenv').config({ path: path.resolve(__dirname, '../../../../.env') });
const pool = require('../pool');

async function runMigration() {
  console.log('\n🚀 [EXEC-1] Running Migration 002: Executive Dashboard Schema...\n');

  const client = await pool.core.connect();

  try {
    await client.query('BEGIN');

    // 1. readiness_snapshots table
    await client.query(`
      CREATE TABLE IF NOT EXISTS readiness_snapshots (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE,
        node_id UUID NOT NULL,
        cycle_id UUID REFERENCES sar_cycles(id) ON DELETE CASCADE,
        snapshot_date DATE NOT NULL,
        readiness NUMERIC(5,2) NOT NULL DEFAULT 0,
        est_marks_low NUMERIC(6,2) NOT NULL DEFAULT 0,
        est_marks_high NUMERIC(6,2) NOT NULL DEFAULT 0,
        per_criterion JSONB NOT NULL DEFAULT '{}'::jsonb,
        kpis JSONB NOT NULL DEFAULT '{}'::jsonb,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        UNIQUE(node_id, cycle_id, snapshot_date)
      );

      CREATE INDEX IF NOT EXISTS idx_readiness_snapshots_node_date 
        ON readiness_snapshots(node_id, snapshot_date DESC);
      CREATE INDEX IF NOT EXISTS idx_readiness_snapshots_cycle 
        ON readiness_snapshots(cycle_id);
    `);
    console.log('✅ readiness_snapshots table created.');

    // 2. change_events table
    await client.query(`
      CREATE TABLE IF NOT EXISTS change_events (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE,
        node_id UUID NOT NULL,
        actor_id UUID REFERENCES users(id) ON DELETE SET NULL,
        entity_type VARCHAR(50) NOT NULL,
        entity_id VARCHAR(255),
        criterion_id VARCHAR(10),
        action VARCHAR(100) NOT NULL,
        summary TEXT NOT NULL,
        delta JSONB DEFAULT '{}'::jsonb,
        at TIMESTAMPTZ DEFAULT NOW()
      );

      CREATE INDEX IF NOT EXISTS idx_change_events_node_at 
        ON change_events(node_id, at DESC);
      CREATE INDEX IF NOT EXISTS idx_change_events_actor 
        ON change_events(actor_id);
      CREATE INDEX IF NOT EXISTS idx_change_events_criterion 
        ON change_events(criterion_id);
      CREATE INDEX IF NOT EXISTS idx_change_events_type 
        ON change_events(entity_type);
    `);
    console.log('✅ change_events table created.');

    // 3. user_view_state table
    await client.query(`
      CREATE TABLE IF NOT EXISTS user_view_state (
        user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
        last_seen_at TIMESTAMPTZ DEFAULT NOW(),
        last_scope JSONB DEFAULT '{}'::jsonb,
        updated_at TIMESTAMPTZ DEFAULT NOW()
      );
    `);
    console.log('✅ user_view_state table created.');

    // 4. dept_targets table
    await client.query(`
      CREATE TABLE IF NOT EXISTS dept_targets (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE,
        node_id UUID NOT NULL,
        cycle_id UUID REFERENCES sar_cycles(id) ON DELETE CASCADE,
        metric VARCHAR(50) NOT NULL,
        target_value NUMERIC(6,2) NOT NULL,
        target_date DATE NOT NULL,
        set_by UUID REFERENCES users(id) ON DELETE SET NULL,
        created_at TIMESTAMPTZ DEFAULT NOW()
      );

      CREATE INDEX IF NOT EXISTS idx_dept_targets_node 
        ON dept_targets(node_id, cycle_id);
    `);
    console.log('✅ dept_targets table created.');

    // 5. alert_rules and alerts tables
    await client.query(`
      CREATE TABLE IF NOT EXISTS alert_rules (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE,
        node_id UUID,
        rule_type VARCHAR(50) NOT NULL,
        threshold NUMERIC(10,2) NOT NULL,
        is_active BOOLEAN DEFAULT true,
        created_at TIMESTAMPTZ DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS alerts (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE,
        node_id UUID NOT NULL,
        rule_id UUID REFERENCES alert_rules(id) ON DELETE SET NULL,
        severity VARCHAR(20) DEFAULT 'warning' CHECK (severity IN ('info', 'warning', 'critical')),
        title VARCHAR(255) NOT NULL,
        message TEXT NOT NULL,
        metadata JSONB DEFAULT '{}'::jsonb,
        is_dismissed BOOLEAN DEFAULT false,
        created_at TIMESTAMPTZ DEFAULT NOW()
      );

      CREATE INDEX IF NOT EXISTS idx_alerts_node_active 
        ON alerts(node_id, is_dismissed, created_at DESC);
    `);
    console.log('✅ alert_rules and alerts tables created.');

    // 6. Grant permissions to accreditiq_app
    await client.query(`
      DO $$
      BEGIN
        IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'accreditiq_app') THEN
          GRANT ALL ON readiness_snapshots TO accreditiq_app;
          GRANT ALL ON change_events TO accreditiq_app;
          GRANT ALL ON user_view_state TO accreditiq_app;
          GRANT ALL ON dept_targets TO accreditiq_app;
          GRANT ALL ON alert_rules TO accreditiq_app;
          GRANT ALL ON alerts TO accreditiq_app;
        END IF;
      END $$;
    `);

    await client.query('COMMIT');
    console.log('\n🎉 Migration 002 completed successfully!\n');
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('❌ Migration 002 failed:', err);
    throw err;
  } finally {
    client.release();
  }
}

if (require.main === module) {
  runMigration().then(() => process.exit(0)).catch(() => process.exit(1));
}

module.exports = { runMigration };
