/**
 * AccreditIQ Connect — Institutional System Channels Provisioning & Membership Sync
 * 
 * Automatically creates and synchronizes institutional channels:
 * 1. Department channels (# Computer Engineering, etc.)
 * 2. Criterion channels (# Computer - Criterion 1 ... Criterion 9)
 * 3. Leadership channels (# College Leadership)
 * 4. Event channels
 */

'use strict';

const pool = require('../db/pool');

/**
 * Ensures system channels exist for a tenant and members are correctly synced
 */
async function syncInstitutionalChannels(tenantId = null, client = pool.core) {
  // If tenantId not provided, fetch all active tenants
  let tenants = [];
  if (tenantId) {
    tenants = [{ id: tenantId }];
  } else {
    const tRes = await client.query('SELECT id, name FROM tenants');
    tenants = tRes.rows;
  }

  for (const t of tenants) {
    await provisionChannelsForTenant(t.id, client);
  }
}

async function provisionChannelsForTenant(tId, client) {
  // 1. Fetch Colleges under this tenant
  const colleges = (
    await client.query(
      `SELECT id, name, code FROM org_nodes WHERE tenant_id = $1 AND type = 'college'`,
      [tId]
    )
  ).rows;

  // Fetch Director(s)
  const directors = (
    await client.query(
      `SELECT u.id FROM users u WHERE u.tenant_id = $1 AND u.role = 'director'`,
      [tId]
    )
  ).rows;

  for (const college of colleges) {
    // ─────────────────────────────────────────────────────────────────────────
    // 1. Leadership Channel per College
    // ─────────────────────────────────────────────────────────────────────────
    let leadConv = (
      await client.query(
        `SELECT id FROM conversations 
         WHERE tenant_id = $1 AND type = 'leadership_channel' AND scope_node_id = $2 LIMIT 1`,
        [tId, college.id]
      )
    ).rows[0];

    if (!leadConv) {
      const ins = await client.query(
        `INSERT INTO conversations (tenant_id, type, scope_node_id, title, is_private)
         VALUES ($1, 'leadership_channel', $2, $3, false)
         RETURNING id`,
        [tId, college.id, `${college.name} — Leadership Council`]
      );
      leadConv = ins.rows[0];
    }

    // Add Director, Principal, Coordinators, HODs to leadership channel
    const leadMembers = (
      await client.query(
        `SELECT DISTINCT u.id, u.role
         FROM users u
         JOIN memberships m ON m.user_id = u.id
         JOIN org_closure oc ON oc.descendant_id = m.org_node_id
         WHERE oc.ancestor_id = $1 AND u.role IN ('director', 'principal', 'coordinator', 'hod')
         UNION
         SELECT u.id, u.role FROM users u WHERE u.tenant_id = $2 AND u.role = 'director'`,
        [college.id, tId]
      )
    ).rows;

    for (const lm of leadMembers) {
      await client.query(
        `INSERT INTO conversation_members (conversation_id, user_id, role)
         VALUES ($1, $2, $3)
         ON CONFLICT (conversation_id, user_id) DO NOTHING`,
        [leadConv.id, lm.id, lm.role === 'principal' || lm.role === 'director' ? 'admin' : 'member']
      );
    }

    // ─────────────────────────────────────────────────────────────────────────
    // 2. Department & Criterion Channels
    // ─────────────────────────────────────────────────────────────────────────
    const departments = (
      await client.query(
        `SELECT id, name, code FROM org_nodes WHERE parent_id = $1 AND type = 'department'`,
        [college.id]
      )
    ).rows;

    for (const dept of departments) {
      // 2a. Department Main Channel
      let deptConv = (
        await client.query(
          `SELECT id FROM conversations 
           WHERE tenant_id = $1 AND type = 'dept_channel' AND scope_node_id = $2 LIMIT 1`,
          [tId, dept.id]
        )
      ).rows[0];

      if (!deptConv) {
        const ins = await client.query(
          `INSERT INTO conversations (tenant_id, type, scope_node_id, title, is_private)
           VALUES ($1, 'dept_channel', $2, $3, false)
           RETURNING id`,
          [tId, dept.id, `# ${dept.name} — Department Channel`]
        );
        deptConv = ins.rows[0];
      }

      // Add all members of department
      const deptUsers = (
        await client.query(
          `SELECT DISTINCT u.id, u.role
           FROM users u
           JOIN memberships m ON m.user_id = u.id
           WHERE m.org_node_id = $1`,
          [dept.id]
        )
      ).rows;

      for (const du of deptUsers) {
        await client.query(
          `INSERT INTO conversation_members (conversation_id, user_id, role)
           VALUES ($1, $2, $3)
           ON CONFLICT (conversation_id, user_id) DO NOTHING`,
          [deptConv.id, du.id, du.role === 'hod' ? 'admin' : 'member']
        );
      }

      // 2b. Criterion Channels (C1 through C9)
      const criteriaList = [
        { id: 'C1', name: 'Vision, Mission & PEOs' },
        { id: 'C2', name: 'Program Curriculum & Teaching-Learning' },
        { id: 'C3', name: 'Course Outcomes & Program Outcomes' },
        { id: 'C4', name: 'Students Performance' },
        { id: 'C5', name: 'Faculty Information & Contributions' },
        { id: 'C6', name: 'Facilities & Technical Support' },
        { id: 'C7', name: 'Continuous Improvement' },
        { id: 'C8', name: 'First Year Academics' },
        { id: 'C9', name: 'Student Support Systems' },
      ];

      for (const crit of criteriaList) {
        let critConv = (
          await client.query(
            `SELECT id FROM conversations
             WHERE tenant_id = $1 AND type = 'criterion_channel' AND scope_node_id = $2 
               AND context_type = 'criterion' AND context_id = $3 LIMIT 1`,
            [tId, dept.id, crit.id]
          )
        ).rows[0];

        if (!critConv) {
          const ins = await client.query(
            `INSERT INTO conversations (tenant_id, type, scope_node_id, context_type, context_id, title, is_private)
             VALUES ($1, 'criterion_channel', $2, 'criterion', $3, $4, false)
             RETURNING id`,
            [tId, dept.id, crit.id, `# ${dept.name} — Criterion ${crit.id} (${crit.name})`]
          );
          critConv = ins.rows[0];
        }

        // Add HOD, Coordinators of college, and assigned faculty for this criterion
        const critMembers = (
          await client.query(
            `-- Assigned faculty
             SELECT ca.user_id, 'member' as role
             FROM criterion_assignments ca
             JOIN memberships m ON m.user_id = ca.user_id
             WHERE m.org_node_id = $1 AND ca.criterion_id = $2
             UNION
             -- HOD of this department
             SELECT u.id as user_id, 'admin' as role
             FROM users u
             JOIN memberships m ON m.user_id = u.id
             WHERE m.org_node_id = $1 AND u.role = 'hod'
             UNION
             -- College coordinator
             SELECT u.id as user_id, 'member' as role
             FROM users u
             JOIN memberships m ON m.user_id = u.id
             WHERE m.org_node_id = $3 AND u.role = 'coordinator'`,
            [dept.id, crit.id, college.id]
          )
        ).rows;

        for (const cm of critMembers) {
          await client.query(
            `INSERT INTO conversation_members (conversation_id, user_id, role)
             VALUES ($1, $2, $3)
             ON CONFLICT (conversation_id, user_id) DO NOTHING`,
            [critConv.id, cm.user_id, cm.role]
          );
        }
      }
    }
  }
}

module.exports = {
  syncInstitutionalChannels,
  provisionChannelsForTenant,
};
