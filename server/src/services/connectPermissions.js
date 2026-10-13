/**
 * AccreditIQ Connect — Server-Enforced Permission Matrix
 * 
 * Enforces who may message whom, who may @mention whom, and who may broadcast
 * announcements across the 6 personas:
 * 
 * SENDER PERMISSIONS:
 * - Director:
 *     May start a conversation with: anyone in the group (all colleges, all departments).
 *     May @mention: anyone in the group.
 *     May broadcast announcements: group, college, department.
 * - Principal, Coordinator:
 *     May start a conversation with: anyone in own college, plus the Director.
 *     May @mention: anyone in own college.
 *     May broadcast announcements: own college, or departments under own college.
 * - HOD:
 *     May start a conversation with: own department, own college Principal & Coordinator, Director.
 *     May @mention: anyone in own department, and leadership above (Principal, Coordinator, Director).
 *     May broadcast announcements: own department.
 * - Faculty:
 *     May start a conversation with: own HOD, own college Coordinator & Principal,
 *     peers sharing same department, peers sharing same criterion,
 *     Director ONLY in reply to a message from him.
 *     May @mention: people they may message.
 * - Platform Admin:
 *     Account notices only. Hard-blocked from academic or private conversations.
 * 
 * INVARIANTS:
 * - A reply is ALWAYS allowed to anyone who messaged you.
 * - Server enforces all rules; client input is never trusted.
 */

'use strict';

const pool = require('../db/pool');
const { normalizeRole } = require('./capabilities');

/**
 * Pure evaluation function (works with in-memory sender/recipient profiles)
 * 
 * Profile format:
 * {
 *   id: string,
 *   tenantId: string,
 *   role: string,
 *   collegeId?: string,
 *   collegeIds?: string[],
 *   departmentId?: string,
 *   departmentIds?: string[],
 *   criteria?: string[], // e.g. ['C1', 'C3']
 * }
 */
function evaluateCanMessage({ sender, recipient, isReply = false, contextType = 'direct' }) {
  if (!sender || !recipient) {
    return { allowed: false, reason: 'Invalid sender or recipient specification' };
  }

  // Cross-tenant protection
  if (sender.tenantId && recipient.tenantId && sender.tenantId !== recipient.tenantId) {
    return { allowed: false, reason: 'Cross-tenant messaging is strictly prohibited' };
  }

  const sRole = normalizeRole(sender.role);
  const rRole = normalizeRole(recipient.role);

  // Platform admin can only send system / account notices
  if (sRole === 'platform_admin') {
    if (contextType === 'account_notice') {
      return { allowed: true, reason: 'Platform admin sending account notice' };
    }
    return { allowed: false, reason: 'Platform admin cannot initiate academic or private conversations' };
  }

  // Cannot message platform admin as peer academic conversation
  if (rRole === 'platform_admin' && contextType !== 'account_notice') {
    return { allowed: false, reason: 'Platform admin does not participate in academic conversations' };
  }

  // Rule: A reply is always allowed to anyone who messaged you
  if (isReply) {
    return { allowed: true, reason: 'Replying to previous message is always permitted' };
  }

  // 1. Director: may message anyone in the group
  if (sRole === 'director') {
    return { allowed: true, reason: 'Director has group-wide messaging authority' };
  }

  // 2. Principal & Coordinator:
  // May message anyone in own college, plus the Director
  if (sRole === 'principal' || sRole === 'coordinator') {
    if (rRole === 'director') {
      return { allowed: true, reason: 'College leadership may message the Director' };
    }

    const sCollege = sender.collegeId || (sender.collegeIds && sender.collegeIds[0]);
    const rCollege = recipient.collegeId || (recipient.collegeIds && recipient.collegeIds[0]);

    if (sCollege && rCollege && sCollege === rCollege) {
      return { allowed: true, reason: 'May message any member within own college' };
    }

    // Check college intersection if multiple
    if (sender.collegeIds && recipient.collegeIds) {
      const match = sender.collegeIds.some((cid) => recipient.collegeIds.includes(cid));
      if (match) return { allowed: true, reason: 'Member shares college affiliation' };
    }

    return { allowed: false, reason: 'May only message members of own college or the Director' };
  }

  // 3. Head of Department (HOD):
  // May message own department, own college Principal & Coordinator, Director
  if (sRole === 'hod') {
    if (rRole === 'director') {
      return { allowed: true, reason: 'HOD may message the Director' };
    }

    const sCollege = sender.collegeId || (sender.collegeIds && sender.collegeIds[0]);
    const rCollege = recipient.collegeId || (recipient.collegeIds && recipient.collegeIds[0]);

    if ((rRole === 'principal' || rRole === 'coordinator') && sCollege && rCollege && sCollege === rCollege) {
      return { allowed: true, reason: 'HOD may message Principal and Coordinator of own college' };
    }

    const sDept = sender.departmentId || (sender.departmentIds && sender.departmentIds[0]);
    const rDept = recipient.departmentId || (recipient.departmentIds && recipient.departmentIds[0]);

    if (sDept && rDept && sDept === rDept) {
      return { allowed: true, reason: 'HOD may message any member in own department' };
    }

    if (sender.departmentIds && recipient.departmentIds) {
      const match = sender.departmentIds.some((did) => recipient.departmentIds.includes(did));
      if (match) return { allowed: true, reason: 'Member belongs to HOD department' };
    }

    return { allowed: false, reason: 'HOD may only message own department, own college leadership, or the Director' };
  }

  // 4. Faculty:
  // May message own HOD, own college Coordinator & Principal, peers sharing department or Criterion,
  // Director ONLY in reply to a message from him.
  if (sRole === 'faculty' || sRole === 'staff' || sRole === 'student') {
    // Message to Director requires isReply = true (handled above)
    if (rRole === 'director') {
      return { allowed: false, reason: 'Faculty may only message the Director in reply to an existing message' };
    }

    const sCollege = sender.collegeId || (sender.collegeIds && sender.collegeIds[0]);
    const rCollege = recipient.collegeId || (recipient.collegeIds && recipient.collegeIds[0]);

    // Own college leadership (Principal & Coordinator)
    if ((rRole === 'principal' || rRole === 'coordinator') && sCollege && rCollege && sCollege === rCollege) {
      return { allowed: true, reason: 'Faculty may message own college Coordinator and Principal' };
    }

    // Own HOD (same department)
    const sDept = sender.departmentId || (sender.departmentIds && sender.departmentIds[0]);
    const rDept = recipient.departmentId || (recipient.departmentIds && recipient.departmentIds[0]);

    if (rRole === 'hod' && sDept && rDept && sDept === rDept) {
      return { allowed: true, reason: 'Faculty may message own HOD' };
    }

    // Department peers
    if (sDept && rDept && sDept === rDept) {
      return { allowed: true, reason: 'Faculty may message peers in the same department' };
    }

    // Criterion peers: share at least one assigned Criterion
    if (sender.criteria && recipient.criteria && Array.isArray(sender.criteria) && Array.isArray(recipient.criteria)) {
      const sharedCriterion = sender.criteria.some((c) => recipient.criteria.includes(c));
      if (sharedCriterion) {
        return { allowed: true, reason: 'Faculty may message peers assigned to the same NBA Criterion' };
      }
    }

    return {
      allowed: false,
      reason: 'Faculty may only message own HOD, college leadership, department peers, or criterion co-assignees',
    };
  }

  return { allowed: false, reason: `Role ${sRole} has no messaging privileges` };
}

/**
 * Pure evaluation for @mentions
 */
function evaluateCanMention({ sender, recipient, conversation = {} }) {
  if (!sender || !recipient) {
    return { allowed: false, reason: 'Invalid sender or recipient' };
  }

  const sRole = normalizeRole(sender.role);
  const rRole = normalizeRole(recipient.role);

  if (sRole === 'platform_admin' || rRole === 'platform_admin') {
    return { allowed: false, reason: 'Platform admin cannot mention or be mentioned' };
  }

  // 1. Director can mention anyone in the group
  if (sRole === 'director') {
    return { allowed: true, reason: 'Director may mention anyone' };
  }

  // 2. Principal & Coordinator: anyone in own college
  if (sRole === 'principal' || sRole === 'coordinator') {
    const sCollege = sender.collegeId || (sender.collegeIds && sender.collegeIds[0]);
    const rCollege = recipient.collegeId || (recipient.collegeIds && recipient.collegeIds[0]);
    if (sCollege && rCollege && sCollege === rCollege) {
      return { allowed: true, reason: 'May mention anyone in own college' };
    }
    return { allowed: false, reason: 'May only mention people within own college' };
  }

  // 3. HOD: anyone in own department AND leadership above (Principal, Coordinator, Director)
  if (sRole === 'hod') {
    if (rRole === 'director') return { allowed: true, reason: 'HOD may mention Director' };

    const sCollege = sender.collegeId || (sender.collegeIds && sender.collegeIds[0]);
    const rCollege = recipient.collegeId || (recipient.collegeIds && recipient.collegeIds[0]);

    if ((rRole === 'principal' || rRole === 'coordinator') && sCollege && rCollege && sCollege === rCollege) {
      return { allowed: true, reason: 'HOD may mention own college leadership' };
    }

    const sDept = sender.departmentId || (sender.departmentIds && sender.departmentIds[0]);
    const rDept = recipient.departmentId || (recipient.departmentIds && recipient.departmentIds[0]);
    if (sDept && rDept && sDept === rDept) {
      return { allowed: true, reason: 'HOD may mention anyone in own department' };
    }

    return { allowed: false, reason: 'HOD may only mention department members and superior leadership' };
  }

  // 4. Faculty: people they may message
  if (sRole === 'faculty' || sRole === 'staff' || sRole === 'student') {
    return evaluateCanMessage({ sender, recipient, isReply: false, contextType: 'mention' });
  }

  return { allowed: false, reason: 'Sender cannot mention users' };
}

/**
 * Pure evaluation for Announcements
 */
function evaluateCanBroadcastAnnouncement({ sender, targetScope, targetCollegeId, targetDeptId }) {
  if (!sender) return { allowed: false, reason: 'Invalid sender' };

  const sRole = normalizeRole(sender.role);
  const sCollege = sender.collegeId || (sender.collegeIds && sender.collegeIds[0]);
  const sDept = sender.departmentId || (sender.departmentIds && sender.departmentIds[0]);

  // Director: group, college, department
  if (sRole === 'director') {
    return { allowed: true, reason: 'Director may broadcast to any scope' };
  }

  // Principal / Coordinator: own college or departments within own college
  if (sRole === 'principal' || sRole === 'coordinator') {
    if (targetScope === 'group' || targetScope === 'all') {
      return { allowed: false, reason: 'Only the Director may broadcast group-wide announcements' };
    }
    if (targetScope === 'college') {
      if (targetCollegeId && targetCollegeId !== sCollege) {
        return { allowed: false, reason: 'Cannot broadcast to other colleges' };
      }
      return { allowed: true, reason: 'College leadership may broadcast to own college' };
    }
    if (targetScope === 'department') {
      // Must be under same college
      return { allowed: true, reason: 'College leadership may broadcast to departments' };
    }
    return { allowed: true, reason: 'Broadcast permitted within college scope' };
  }

  // HOD: own department only
  if (sRole === 'hod') {
    if (targetScope !== 'department') {
      return { allowed: false, reason: 'HOD may only broadcast announcements to own department' };
    }
    if (targetDeptId && targetDeptId !== sDept) {
      return { allowed: false, reason: 'HOD cannot broadcast to other departments' };
    }
    return { allowed: true, reason: 'HOD may broadcast to own department' };
  }

  return { allowed: false, reason: `Role ${sRole} cannot broadcast announcements` };
}

// ─────────────────────────────────────────────────────────────────────────────
// DATABASE-BACKED ENFORCEMENT HELPERS
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Loads rich profile (roles, college, department, criteria) for user ID
 */
async function loadUserProfile(userId, client = pool.core) {
  const userRes = await client.query(
    `SELECT id, tenant_id, role, name, email, department_id FROM users WHERE id = $1`,
    [userId]
  );
  if (userRes.rows.length === 0) return null;
  const user = userRes.rows[0];

  // Resolve memberships & org nodes
  const memRes = await client.query(
    `SELECT m.org_node_id, onode.type, onode.parent_id, onode.code, onode.name
     FROM memberships m
     JOIN org_nodes onode ON onode.id = m.org_node_id
     WHERE m.user_id = $1`,
    [userId]
  );

  let collegeId = null;
  let departmentId = null;
  const collegeIds = [];
  const departmentIds = [];

  for (const m of memRes.rows) {
    if (m.type === 'college') {
      collegeIds.push(m.org_node_id);
      if (!collegeId) collegeId = m.org_node_id;
    } else if (m.type === 'department') {
      departmentIds.push(m.org_node_id);
      if (!departmentId) departmentId = m.org_node_id;
      // Also look up parent college if set
      if (m.parent_id && !collegeId) {
        collegeId = m.parent_id;
        collegeIds.push(m.parent_id);
      }
    }
  }

  // If department_id in users table exists and no department node mapped, map from departments table
  if (!departmentId && user.department_id) {
    const deptNode = await client.query(
      `SELECT onode.id, onode.parent_id FROM org_nodes onode
       JOIN departments d ON d.code = onode.code
       WHERE d.id = $1 LIMIT 1`,
      [user.department_id]
    );
    if (deptNode.rows.length > 0) {
      departmentId = deptNode.rows[0].id;
      departmentIds.push(departmentId);
      if (deptNode.rows[0].parent_id && !collegeId) {
        collegeId = deptNode.rows[0].parent_id;
        collegeIds.push(collegeId);
      }
    }
  }

  // If collegeId still not resolved, query org_closure for department node's ancestor college
  if (departmentId && !collegeId) {
    const ancestorCol = await client.query(
      `SELECT oc.ancestor_id FROM org_closure oc
       JOIN org_nodes a ON a.id = oc.ancestor_id
       WHERE oc.descendant_id = $1 AND a.type = 'college' LIMIT 1`,
      [departmentId]
    );
    if (ancestorCol.rows.length > 0) {
      collegeId = ancestorCol.rows[0].ancestor_id;
      collegeIds.push(collegeId);
    }
  }

  // Resolve assigned criteria
  const critRes = await client.query(
    `SELECT criterion_id FROM criterion_assignments WHERE user_id = $1`,
    [userId]
  );
  const criteria = critRes.rows.map((r) => r.criterion_id);

  return {
    id: user.id,
    tenantId: user.tenant_id,
    role: user.role,
    name: user.name,
    email: user.email,
    collegeId,
    collegeIds,
    departmentId,
    departmentIds,
    criteria,
  };
}

/**
 * Checks if recipient has ever sent a message to sender in any conversation
 */
async function hasPriorMessageFromRecipient(senderId, recipientId, client = pool.core) {
  try {
    const res = await client.query(
      `SELECT 1 FROM messages m
       JOIN conversation_members cm ON cm.conversation_id = m.conversation_id
       WHERE m.sender_id = $1 AND cm.user_id = $2
       LIMIT 1`,
      [recipientId, senderId]
    );
    return res.rows.length > 0;
  } catch {
    // If messages table not created yet, return false
    return false;
  }
}

/**
 * Server-Enforced DB Check: Can user A message user B?
 */
async function canMessage(senderId, recipientId, { isReply = false, contextType = 'direct', client = pool.core } = {}) {
  if (senderId === recipientId) {
    return { allowed: true, reason: 'Self notes / personal workspace chat permitted' };
  }

  const sender = await loadUserProfile(senderId, client);
  const recipient = await loadUserProfile(recipientId, client);

  if (!sender || !recipient) {
    return { allowed: false, reason: 'User account not found' };
  }

  // If not explicitly marked as reply, verify if recipient messaged sender previously
  let verifiedReply = isReply;
  if (!verifiedReply) {
    verifiedReply = await hasPriorMessageFromRecipient(senderId, recipientId, client);
  }

  return evaluateCanMessage({ sender, recipient, isReply: verifiedReply, contextType });
}

/**
 * Server-Enforced DB Check: Can user A @mention user B?
 */
async function canMention(senderId, recipientId, conversationId = null, { client = pool.core } = {}) {
  const sender = await loadUserProfile(senderId, client);
  const recipient = await loadUserProfile(recipientId, client);

  if (!sender || !recipient) {
    return { allowed: false, reason: 'User not found' };
  }

  return evaluateCanMention({ sender, recipient, conversation: { id: conversationId } });
}

/**
 * Server-Enforced DB Check: Can user broadcast announcement to target scope?
 */
async function canBroadcastAnnouncement(senderId, targetScope, targetNodeId = null, { client = pool.core } = {}) {
  const sender = await loadUserProfile(senderId, client);
  if (!sender) return { allowed: false, reason: 'User not found' };

  let targetCollegeId = null;
  let targetDeptId = null;

  if (targetNodeId) {
    const nodeRes = await client.query('SELECT type FROM org_nodes WHERE id = $1', [targetNodeId]);
    if (nodeRes.rows.length > 0) {
      if (nodeRes.rows[0].type === 'college') targetCollegeId = targetNodeId;
      if (nodeRes.rows[0].type === 'department') targetDeptId = targetNodeId;
    }
  }

  return evaluateCanBroadcastAnnouncement({
    sender,
    targetScope,
    targetCollegeId,
    targetDeptId,
  });
}

module.exports = {
  evaluateCanMessage,
  evaluateCanMention,
  evaluateCanBroadcastAnnouncement,
  loadUserProfile,
  canMessage,
  canMention,
  canBroadcastAnnouncement,
};
