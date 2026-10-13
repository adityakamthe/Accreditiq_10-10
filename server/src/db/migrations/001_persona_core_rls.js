/**
 * AccreditIQ — Migration 001: Persona Organization Hierarchy, Roles & RLS
 * 
 * Sets up:
 * 1. org_nodes (group -> college -> department -> program)
 * 2. org_closure (closure table for fast subtree queries)
 * 3. users table extensions (login_id, status, mfa, lockout)
 * 4. memberships table (many-to-many user <-> org_node with role)
 * 5. criterion_assignments table
 * 6. invitations table (one-time credential hashing)
 * 7. refresh_tokens table (family rotation tracking)
 * 8. messaging & notifications tables
 * 9. login_events & admin_actions in aiq_ops
 * 10. PostgreSQL Row-Level Security (RLS) policies with session variables:
 *     app.tenant_id, app.user_id, app.role, app.node_ids, app.criteria, app.bypass_rls
 */

'use strict';

const pool = require('../pool');

async function runMigration() {
  console.log('\n🚀 [Workstream A] Running Migration 001: Persona Org Tree, Roles & RLS...\n');

  const coreClient = await pool.core.connect();
  const opsClient = await pool.ops.connect();

  try {
    // ══════════════════════════════════════════════════════════════════════════
    // PART 1: CORE DATABASE (aiq_core)
    // ══════════════════════════════════════════════════════════════════════════
    await coreClient.query('BEGIN');

    // 1.0 Non-Owner App Role for Strict RLS Enforcement
    await coreClient.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'accreditiq_app') THEN
          CREATE ROLE accreditiq_app NOLOGIN NOBYPASSRLS;
        END IF;
      END $$;
      GRANT accreditiq_app TO neondb_owner;
      GRANT ALL ON ALL TABLES IN SCHEMA public TO accreditiq_app;
      GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO accreditiq_app;
    `);

    // 1.1 Organisation Nodes & Closure
    await coreClient.query(`
      CREATE TABLE IF NOT EXISTS org_nodes (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE,
        parent_id UUID REFERENCES org_nodes(id) ON DELETE CASCADE,
        type VARCHAR(30) NOT NULL CHECK (type IN ('group', 'college', 'department', 'program')),
        name VARCHAR(255) NOT NULL,
        code VARCHAR(50),
        branding JSONB DEFAULT '{}'::jsonb,
        created_at TIMESTAMPTZ DEFAULT NOW()
      );

      CREATE INDEX IF NOT EXISTS idx_org_nodes_tenant ON org_nodes(tenant_id);
      CREATE INDEX IF NOT EXISTS idx_org_nodes_parent ON org_nodes(parent_id);
      CREATE INDEX IF NOT EXISTS idx_org_nodes_type ON org_nodes(type);

      CREATE TABLE IF NOT EXISTS org_closure (
        ancestor_id UUID NOT NULL REFERENCES org_nodes(id) ON DELETE CASCADE,
        descendant_id UUID NOT NULL REFERENCES org_nodes(id) ON DELETE CASCADE,
        depth INTEGER NOT NULL,
        PRIMARY KEY (ancestor_id, descendant_id)
      );

      CREATE INDEX IF NOT EXISTS idx_org_closure_descendant ON org_closure(descendant_id);
      CREATE INDEX IF NOT EXISTS idx_org_closure_depth ON org_closure(depth);
    `);
    console.log('✅ org_nodes and org_closure tables initialized.');

    // 1.2 Users table extensions
    await coreClient.query(`
      ALTER TABLE users ADD COLUMN IF NOT EXISTS login_id VARCHAR(100);
      ALTER TABLE users ADD COLUMN IF NOT EXISTS status VARCHAR(30) DEFAULT 'active';
      ALTER TABLE users ADD COLUMN IF NOT EXISTS must_change_password BOOLEAN DEFAULT false;
      ALTER TABLE users ADD COLUMN IF NOT EXISTS mfa_enabled BOOLEAN DEFAULT false;
      ALTER TABLE users ADD COLUMN IF NOT EXISTS mfa_secret VARCHAR(255);
      ALTER TABLE users ADD COLUMN IF NOT EXISTS last_login_at TIMESTAMPTZ;
      ALTER TABLE users ADD COLUMN IF NOT EXISTS locked_until TIMESTAMPTZ;
      ALTER TABLE users ADD COLUMN IF NOT EXISTS failed_login_attempts INTEGER DEFAULT 0;

      -- Update role constraint to support 6 target roles
      ALTER TABLE users DROP CONSTRAINT IF EXISTS users_role_check;
      ALTER TABLE users ADD CONSTRAINT users_role_check CHECK (
        role IN ('director', 'coordinator', 'principal', 'hod', 'faculty', 'platform_admin',
                 'staff', 'student', 'reviewer',
                 'Director', 'Coordinator', 'Principal', 'HOD', 'Faculty', 'Admin')
      );
    `);

    // Populate unique login_ids for existing users if null
    const existingUsers = (await coreClient.query('SELECT id, email, role, name, login_id FROM users')).rows;
    for (const u of existingUsers) {
      if (!u.login_id) {
        let suggested = u.email.split('@')[0].toLowerCase();
        // ensure uniqueness
        let candidate = suggested;
        let suffix = 1;
        while ((await coreClient.query('SELECT id FROM users WHERE login_id = $1 AND id != $2', [candidate, u.id])).rows.length > 0) {
          candidate = `${suggested}${suffix++}`;
        }
        await coreClient.query('UPDATE users SET login_id = $1 WHERE id = $2', [candidate, u.id]);
      }
      // Normalize role to lowercase
      const normRole = u.role.toLowerCase() === 'admin' ? 'platform_admin' : u.role.toLowerCase();
      await coreClient.query('UPDATE users SET role = $1 WHERE id = $2', [normRole, u.id]);
    }

    // Add unique constraint and index on login_id
    await coreClient.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM pg_constraint WHERE conname = 'users_login_id_unique'
        ) THEN
          ALTER TABLE users ADD CONSTRAINT users_login_id_unique UNIQUE (login_id);
        END IF;
      END $$;

      CREATE INDEX IF NOT EXISTS idx_users_login_id ON users(login_id);
      CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
      CREATE INDEX IF NOT EXISTS idx_users_tenant ON users(tenant_id);
    `);
    console.log('✅ users table extended with login_id, status, mfa, and normalized roles.');

    // 1.3 Seed org tree from existing tenants and departments
    const tenants = (await coreClient.query('SELECT id, name, code FROM tenants')).rows;
    for (const tenant of tenants) {
      // 1. Group Node
      let groupNode = (await coreClient.query(
        "SELECT id FROM org_nodes WHERE tenant_id = $1 AND type = 'group' LIMIT 1",
        [tenant.id]
      )).rows[0];

      if (!groupNode) {
        const ins = await coreClient.query(
          "INSERT INTO org_nodes (tenant_id, type, name, code) VALUES ($1, 'group', $2, $3) RETURNING id",
          [tenant.id, tenant.name, tenant.code]
        );
        groupNode = ins.rows[0];
        // self closure
        await coreClient.query(
          "INSERT INTO org_closure (ancestor_id, descendant_id, depth) VALUES ($1, $1, 0) ON CONFLICT DO NOTHING",
          [groupNode.id]
        );
      }

      // 2. College Node under Group
      let collegeNode = (await coreClient.query(
        "SELECT id FROM org_nodes WHERE parent_id = $1 AND type = 'college' LIMIT 1",
        [groupNode.id]
      )).rows[0];

      if (!collegeNode) {
        const ins = await coreClient.query(
          "INSERT INTO org_nodes (tenant_id, parent_id, type, name, code) VALUES ($1, $2, 'college', $3, $4) RETURNING id",
          [tenant.id, groupNode.id, `${tenant.name} Campus`, `${tenant.code}-COL`]
        );
        collegeNode = ins.rows[0];
        await coreClient.query(`
          INSERT INTO org_closure (ancestor_id, descendant_id, depth) VALUES
            ($1, $1, 0),
            ($2, $1, 1)
          ON CONFLICT DO NOTHING
        `, [collegeNode.id, groupNode.id]);
      }

      // 3. Department Nodes under College
      const depts = (await coreClient.query('SELECT id, name, code FROM departments WHERE tenant_id = $1', [tenant.id])).rows;
      for (const d of depts) {
        let deptNode = (await coreClient.query(
          "SELECT id FROM org_nodes WHERE parent_id = $1 AND code = $2 AND type = 'department' LIMIT 1",
          [collegeNode.id, d.code]
        )).rows[0];

        if (!deptNode) {
          const ins = await coreClient.query(
            "INSERT INTO org_nodes (tenant_id, parent_id, type, name, code) VALUES ($1, $2, 'department', $3, $4) RETURNING id",
            [tenant.id, collegeNode.id, d.name, d.code]
          );
          deptNode = ins.rows[0];
          await coreClient.query(`
            INSERT INTO org_closure (ancestor_id, descendant_id, depth) VALUES
              ($1, $1, 0),
              ($2, $1, 1),
              ($3, $1, 2)
            ON CONFLICT DO NOTHING
          `, [deptNode.id, collegeNode.id, groupNode.id]);
        }
      }
    }
    console.log('✅ org_nodes and org_closure populated with Group -> College -> Department hierarchy.');

    // 1.4 Memberships table
    await coreClient.query(`
      CREATE TABLE IF NOT EXISTS memberships (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        org_node_id UUID NOT NULL REFERENCES org_nodes(id) ON DELETE CASCADE,
        role VARCHAR(50) NOT NULL CHECK (role IN ('director', 'coordinator', 'principal', 'hod', 'faculty', 'platform_admin', 'staff', 'student', 'reviewer')),
        created_at TIMESTAMPTZ DEFAULT NOW(),
        UNIQUE(user_id, org_node_id, role)
      );

      CREATE INDEX IF NOT EXISTS idx_memberships_user ON memberships(user_id);
      CREATE INDEX IF NOT EXISTS idx_memberships_node ON memberships(org_node_id);
      CREATE INDEX IF NOT EXISTS idx_memberships_role ON memberships(role);
    `);

    // Populate memberships for current users based on their role and department/tenant
    for (const u of existingUsers) {
      const normRole = u.role.toLowerCase() === 'admin' ? 'platform_admin' : u.role.toLowerCase();
      let targetNodeId = null;

      if (normRole === 'director') {
        const gn = await coreClient.query("SELECT id FROM org_nodes WHERE type = 'group' LIMIT 1");
        if (gn.rows.length > 0) targetNodeId = gn.rows[0].id;
      } else if (normRole === 'coordinator' || normRole === 'principal') {
        const cn = await coreClient.query("SELECT id FROM org_nodes WHERE type = 'college' LIMIT 1");
        if (cn.rows.length > 0) targetNodeId = cn.rows[0].id;
      } else {
        // HOD or faculty: assign to department node
        const dn = await coreClient.query(
          "SELECT onode.id FROM org_nodes onode JOIN departments d ON d.code = onode.code WHERE d.id = (SELECT department_id FROM users WHERE id = $1) LIMIT 1",
          [u.id]
        );
        if (dn.rows.length > 0) {
          targetNodeId = dn.rows[0].id;
        } else {
          const anyDept = await coreClient.query("SELECT id FROM org_nodes WHERE type = 'department' LIMIT 1");
          if (anyDept.rows.length > 0) targetNodeId = anyDept.rows[0].id;
        }
      }

      if (targetNodeId) {
        await coreClient.query(`
          INSERT INTO memberships (user_id, org_node_id, role)
          VALUES ($1, $2, $3)
          ON CONFLICT (user_id, org_node_id, role) DO NOTHING
        `, [u.id, targetNodeId, normRole]);
      }
    }
    console.log('✅ memberships table initialized and mapped.');

    // 1.5 Criterion Assignments table
    await coreClient.query(`
      CREATE TABLE IF NOT EXISTS criterion_assignments (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        department_id UUID REFERENCES org_nodes(id) ON DELETE CASCADE,
        criterion_id VARCHAR(10) NOT NULL,
        sub_criterion_code VARCHAR(50),
        assigned_by UUID REFERENCES users(id),
        due_date DATE,
        created_at TIMESTAMPTZ DEFAULT NOW()
      );

      CREATE INDEX IF NOT EXISTS idx_crit_assign_user ON criterion_assignments(user_id);
      CREATE INDEX IF NOT EXISTS idx_crit_assign_dept ON criterion_assignments(department_id);
      CREATE INDEX IF NOT EXISTS idx_crit_assign_crit ON criterion_assignments(criterion_id);
    `);

    // 1.6 Invitations table (temporary passwords & token hashing)
    await coreClient.query(`
      CREATE TABLE IF NOT EXISTS invitations (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        token_hash VARCHAR(255),
        temp_password_hash VARCHAR(255),
        expires_at TIMESTAMPTZ NOT NULL,
        used_at TIMESTAMPTZ,
        issued_by UUID REFERENCES users(id),
        created_at TIMESTAMPTZ DEFAULT NOW()
      );

      CREATE INDEX IF NOT EXISTS idx_invitations_user ON invitations(user_id);
      CREATE INDEX IF NOT EXISTS idx_invitations_token ON invitations(token_hash);
    `);

    // 1.7 Refresh Tokens table (family rotation tracking)
    await coreClient.query(`
      CREATE TABLE IF NOT EXISTS refresh_tokens (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        family_id UUID NOT NULL,
        token_hash VARCHAR(255) NOT NULL,
        expires_at TIMESTAMPTZ NOT NULL,
        revoked_at TIMESTAMPTZ,
        replaced_by VARCHAR(255),
        device_info JSONB,
        created_at TIMESTAMPTZ DEFAULT NOW()
      );

      CREATE INDEX IF NOT EXISTS idx_refresh_tokens_family ON refresh_tokens(family_id);
      CREATE INDEX IF NOT EXISTS idx_refresh_tokens_user ON refresh_tokens(user_id);
      CREATE INDEX IF NOT EXISTS idx_refresh_tokens_hash ON refresh_tokens(token_hash);
    `);

    // 1.8 Messaging & Notifications tables
    await coreClient.query(`
      CREATE TABLE IF NOT EXISTS message_threads (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE,
        title VARCHAR(255),
        context_type VARCHAR(50),
        context_id VARCHAR(100),
        created_by UUID REFERENCES users(id),
        created_at TIMESTAMPTZ DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS messages (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        thread_id UUID NOT NULL REFERENCES message_threads(id) ON DELETE CASCADE,
        sender_id UUID NOT NULL REFERENCES users(id),
        content TEXT NOT NULL,
        created_at TIMESTAMPTZ DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS message_recipients (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        message_id UUID NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
        recipient_id UUID NOT NULL REFERENCES users(id),
        delivered_at TIMESTAMPTZ DEFAULT NOW(),
        read_at TIMESTAMPTZ,
        UNIQUE(message_id, recipient_id)
      );

      CREATE TABLE IF NOT EXISTS notifications (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE,
        user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        title VARCHAR(255) NOT NULL,
        message TEXT NOT NULL,
        type VARCHAR(50) NOT NULL,
        link TEXT,
        is_read BOOLEAN DEFAULT false,
        read_at TIMESTAMPTZ,
        created_at TIMESTAMPTZ DEFAULT NOW()
      );

      CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, is_read);
    `);
    console.log('✅ invitations, refresh_tokens, messaging & notifications tables created.');

    // 1.9 Enable PostgreSQL Row-Level Security (RLS) on core tables
    const rlsTables = [
      'users',
      'org_nodes',
      'memberships',
      'criterion_assignments',
      'sar_cycles',
      'criterion_responses',
      'sar_approvals',
      'tasks',
      'message_threads',
      'messages',
      'notifications'
    ];

    for (const table of rlsTables) {
      await coreClient.query(`ALTER TABLE ${table} ENABLE ROW LEVEL SECURITY;`);
      await coreClient.query(`ALTER TABLE ${table} FORCE ROW LEVEL SECURITY;`);
    }

    // Drop previous policies to make migration idempotent
    await coreClient.query(`
      DROP POLICY IF EXISTS rls_tenant_users ON users;
      DROP POLICY IF EXISTS rls_tenant_org_nodes ON org_nodes;
      DROP POLICY IF EXISTS rls_tenant_criterion_responses ON criterion_responses;
      DROP POLICY IF EXISTS rls_tenant_tasks ON tasks;
      DROP POLICY IF EXISTS rls_tenant_approvals ON sar_approvals;
    `);

    // Define RLS Policies
    // Users table: users can read users within the same tenant, or if bypass_rls is on
    await coreClient.query(`
      CREATE POLICY rls_tenant_users ON users
      FOR ALL
      USING (
        current_setting('app.bypass_rls', true) = 'on'
        OR current_setting('app.tenant_id', true) IS NULL
        OR tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid
      );
    `);

    // Org nodes: visible if within same tenant
    await coreClient.query(`
      CREATE POLICY rls_tenant_org_nodes ON org_nodes
      FOR ALL
      USING (
        current_setting('app.bypass_rls', true) = 'on'
        OR current_setting('app.tenant_id', true) IS NULL
        OR tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid
      );
    `);

    // Tasks table: visible if matching tenant or node_ids; faculty sees assigned or dept tasks
    await coreClient.query(`
      CREATE POLICY rls_tenant_tasks ON tasks
      FOR ALL
      USING (
        current_setting('app.bypass_rls', true) = 'on'
        OR current_setting('app.role', true) IN ('director', 'platform_admin')
        OR (
          current_setting('app.node_ids', true) IS NOT NULL
          AND sar_cycle_id IN (
            SELECT id FROM sar_cycles
            WHERE department_id::text = ANY(string_to_array(current_setting('app.node_ids', true), ','))
          )
        )
        OR assigned_to = NULLIF(current_setting('app.user_id', true), '')::uuid
      );
    `);

    // Criterion responses: platform_admin strictly blocked; faculty can only write assigned criteria
    await coreClient.query(`
      CREATE POLICY rls_tenant_criterion_responses ON criterion_responses
      FOR ALL
      USING (
        current_setting('app.bypass_rls', true) = 'on'
        OR (
          current_setting('app.role', true) != 'platform_admin'
          AND (
            current_setting('app.role', true) = 'director'
            OR current_setting('app.node_ids', true) IS NULL
            OR sar_cycle_id IN (
              SELECT id FROM sar_cycles
              WHERE department_id::text = ANY(string_to_array(current_setting('app.node_ids', true), ','))
            )
          )
        )
      )
      WITH CHECK (
        current_setting('app.bypass_rls', true) = 'on'
        OR (
          current_setting('app.role', true) != 'platform_admin'
          AND (
            current_setting('app.role', true) IN ('director', 'coordinator', 'principal', 'hod')
            OR (
              current_setting('app.role', true) = 'faculty'
              AND (
                current_setting('app.criteria', true) IS NULL
                OR criterion_id = ANY(string_to_array(current_setting('app.criteria', true), ','))
              )
            )
          )
        )
      );
    `);

    await coreClient.query('COMMIT');
    console.log('✅ RLS policies compiled and enabled on aiq_core.');

    // ══════════════════════════════════════════════════════════════════════════
    // PART 2: OPS DATABASE (aiq_ops)
    // ══════════════════════════════════════════════════════════════════════════
    await opsClient.query('BEGIN');

    await opsClient.query(`
      CREATE TABLE IF NOT EXISTS login_events (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id UUID,
        login_id VARCHAR(100),
        ip VARCHAR(60),
        device TEXT,
        outcome VARCHAR(50) NOT NULL,
        error_reason TEXT,
        at TIMESTAMPTZ DEFAULT NOW()
      );

      CREATE INDEX IF NOT EXISTS idx_login_events_user ON login_events(user_id);
      CREATE INDEX IF NOT EXISTS idx_login_events_at ON login_events(at);

      CREATE TABLE IF NOT EXISTS admin_actions (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        admin_id UUID NOT NULL,
        action_type VARCHAR(100) NOT NULL,
        target_user_id UUID,
        details JSONB,
        created_at TIMESTAMPTZ DEFAULT NOW()
      );

      CREATE INDEX IF NOT EXISTS idx_admin_actions_admin ON admin_actions(admin_id);
      CREATE INDEX IF NOT EXISTS idx_admin_actions_created ON admin_actions(created_at);
    `);

    await opsClient.query('COMMIT');
    console.log('✅ login_events and admin_actions compiled on aiq_ops.');

    console.log('\n🎉 [Workstream A] Migration 001 executed successfully!\n');
  } catch (err) {
    await coreClient.query('ROLLBACK').catch(() => {});
    await opsClient.query('ROLLBACK').catch(() => {});
    console.error('❌ Migration 001 error:', err);
    throw err;
  } finally {
    coreClient.release();
    opsClient.release();
  }
}

if (require.main === module) {
  runMigration().then(() => process.exit(0)).catch(() => process.exit(1));
}

module.exports = { runMigration };
