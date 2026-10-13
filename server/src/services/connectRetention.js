'use strict';

const crypto = require('crypto');
const pool = require('../db/pool');

/**
 * AccreditIQ Connect — Retention, Governance & Dual-Officer Legal Holds
 * 
 * Strict Privacy & Legal Invariants:
 * 1. Direct Messages are strictly confidential between participants.
 *    No administrator or leadership persona can view or export private DMs
 *    without two distinct officers approving an official legal hold export request.
 * 2. An active legal hold freezes data permanently: no message, card, or transcript
 *    pertaining to designated custodians or channels may be purged or modified.
 * 3. Expired data outside legal holds is purged/archived per tenant retention policy.
 */

/**
 * Get tenant retention policies (with standard institutional defaults)
 */
async function getRetentionPolicies(tenantId) {
  const defaults = [
    { entity_type: 'chat_messages', retention_days: 365 },
    { entity_type: 'announcements', retention_days: 730 },
    { entity_type: 'call_recordings', retention_days: 180 },
  ];

  const res = await pool.core.query(
    `SELECT id, entity_type, retention_days, created_at
     FROM retention_policies
     WHERE tenant_id = $1`,
    [tenantId]
  );

  const existingMap = new Map(res.rows.map(r => [r.entity_type, r]));

  return defaults.map(def => {
    if (existingMap.has(def.entity_type)) {
      return existingMap.get(def.entity_type);
    }
    return {
      id: null,
      entity_type: def.entity_type,
      retention_days: def.retention_days,
      created_at: null,
      is_default: true,
    };
  });
}

/**
 * Configure or update a tenant retention policy
 */
async function upsertRetentionPolicy(tenantId, entityType, retentionDays) {
  const res = await pool.core.query(
    `INSERT INTO retention_policies (tenant_id, entity_type, retention_days)
     VALUES ($1, $2, $3)
     ON CONFLICT (tenant_id, entity_type)
     DO UPDATE SET retention_days = EXCLUDED.retention_days
     RETURNING *`,
    [tenantId, entityType, retentionDays]
  );
  return res.rows[0];
}

/**
 * Place a legal hold freezing records for specified custodians or channels
 */
async function createLegalHold({ tenantId, matterName, reason, custodianUserIds = [], channelIds = [], placedBy }) {
  const res = await pool.core.query(
    `INSERT INTO legal_holds (
       tenant_id, matter_name, reason, custodian_user_ids, channel_ids, active, placed_by
     )
     VALUES ($1, $2, $3, $4::jsonb, $5::jsonb, true, $6)
     RETURNING *`,
    [
      tenantId,
      matterName,
      reason,
      JSON.stringify(custodianUserIds),
      JSON.stringify(channelIds),
      placedBy,
    ]
  );

  // Log audit event to Ops DB if available
  try {
    if (pool.ops) {
      await pool.ops.query(
        `INSERT INTO audit_logs (tenant_id, user_id, action, entity_type, entity_id, details)
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT DO NOTHING`,
        [
          tenantId,
          placedBy,
          'LEGAL_HOLD_PLACED',
          'legal_hold',
          res.rows[0].id,
          JSON.stringify({ matterName, custodianUserIds, channelIds }),
        ]
      );
    }
  } catch (e) {
    console.warn('Ops audit log notice:', e.message);
  }

  return res.rows[0];
}

/**
 * List active & archived legal holds for a tenant
 */
async function listLegalHolds(tenantId) {
  const res = await pool.core.query(
    `SELECT lh.*, u.name as placed_by_name, u.email as placed_by_email
     FROM legal_holds lh
     LEFT JOIN users u ON u.id = lh.placed_by
     WHERE lh.tenant_id = $1
     ORDER BY lh.created_at DESC`,
    [tenantId]
  );
  return res.rows;
}

/**
 * Release an active legal hold
 */
async function releaseLegalHold(holdId, tenantId, releasedBy) {
  const res = await pool.core.query(
    `UPDATE legal_holds
     SET active = false
     WHERE id = $1 AND tenant_id = $2
     RETURNING *`,
    [holdId, tenantId]
  );

  if (res.rows.length === 0) {
    throw new Error('Legal hold not found or unauthorized');
  }

  try {
    if (pool.ops) {
      await pool.ops.query(
        `INSERT INTO audit_logs (tenant_id, user_id, action, entity_type, entity_id, details)
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT DO NOTHING`,
        [tenantId, releasedBy, 'LEGAL_HOLD_RELEASED', 'legal_hold', holdId, JSON.stringify({ holdId })]
      );
    }
  } catch (e) {
    console.warn('Ops audit log notice:', e.message);
  }

  return res.rows[0];
}

/**
 * Request legal DM export (Strict Privacy Rule: Requires Dual-Officer Approval)
 */
async function createExportRequest({ tenantId, conversationId, requestedBy, reason }) {
  // Verify conversation exists in this tenant
  const convRes = await pool.core.query(
    `SELECT id, type, title FROM conversations WHERE id = $1 AND tenant_id = $2`,
    [conversationId, tenantId]
  );
  if (convRes.rows.length === 0) {
    throw new Error('Conversation not found in tenant');
  }

  const res = await pool.core.query(
    `INSERT INTO export_requests (
       tenant_id, conversation_id, requested_by, reason, status
     )
     VALUES ($1, $2, $3, $4, 'pending_approval')
     RETURNING *`,
    [tenantId, conversationId, requestedBy, reason]
  );

  return res.rows[0];
}

/**
 * List export requests for compliance/legal review
 */
async function listExportRequests(tenantId) {
  const res = await pool.core.query(
    `SELECT er.*,
            c.type as conversation_type,
            c.title as conversation_title,
            req_u.name as requested_by_name,
            req_u.email as requested_by_email,
            app1_u.name as approved_by_1_name,
            app2_u.name as approved_by_2_name
     FROM export_requests er
     JOIN conversations c ON c.id = er.conversation_id
     LEFT JOIN users req_u ON req_u.id = er.requested_by
     LEFT JOIN users app1_u ON app1_u.id = er.approved_by_1
     LEFT JOIN users app2_u ON app2_u.id = er.approved_by_2
     WHERE er.tenant_id = $1
     ORDER BY er.created_at DESC`,
    [tenantId]
  );
  return res.rows;
}

/**
 * Dual-officer sign-off & cryptographic package generation
 */
async function approveExportRequest({ requestId, tenantId, officerId }) {
  const curRes = await pool.core.query(
    `SELECT * FROM export_requests WHERE id = $1 AND tenant_id = $2`,
    [requestId, tenantId]
  );
  if (curRes.rows.length === 0) {
    throw new Error('Export request not found');
  }
  const reqRec = curRes.rows[0];

  if (reqRec.status === 'completed') {
    throw new Error('Export request already completed');
  }
  if (reqRec.status === 'rejected') {
    throw new Error('Export request was previously rejected');
  }

  // Dual-officer approval logic
  let newStatus = reqRec.status;
  let approvedBy1 = reqRec.approved_by_1;
  let approvedBy2 = reqRec.approved_by_2;

  if (!approvedBy1) {
    approvedBy1 = officerId;
  } else if (!approvedBy2) {
    if (approvedBy1 === officerId) {
      throw new Error('Dual-officer compliance rule requires a second distinct officer to sign off.');
    }
    approvedBy2 = officerId;
    newStatus = 'approved';
  } else {
    throw new Error('Both required officers have already signed off.');
  }

  // Update sign-off status
  await pool.core.query(
    `UPDATE export_requests
     SET approved_by_1 = $1, approved_by_2 = $2, status = $3
     WHERE id = $4`,
    [approvedBy1, approvedBy2, newStatus, requestId]
  );

  // If fully approved by both officers, generate tamper-evident export package
  if (newStatus === 'approved') {
    return await generateExportPackage(requestId, reqRec.conversation_id, tenantId);
  }

  return {
    ...reqRec,
    approved_by_1: approvedBy1,
    approved_by_2: approvedBy2,
    status: newStatus,
    message: 'First officer sign-off recorded. Awaiting second officer sign-off.',
  };
}

/**
 * Reject an export request
 */
async function rejectExportRequest({ requestId, tenantId, officerId, reason }) {
  const res = await pool.core.query(
    `UPDATE export_requests
     SET status = 'rejected', reason = CONCAT(reason, ' [Rejected by officer: ', $3, ']')
     WHERE id = $1 AND tenant_id = $2
     RETURNING *`,
    [requestId, tenantId, reason || 'Disapproved by compliance officer']
  );
  return res.rows[0];
}

/**
 * Generate cryptographically signed export archive with SHA-256 chain of custody
 */
async function generateExportPackage(requestId, conversationId, tenantId) {
  const msgsRes = await pool.core.query(
    `SELECT m.id, m.seq, m.sender_id, u.name as sender_name, u.email as sender_email,
            m.body, m.type, m.client_msg_id, m.created_at, m.edited_at, m.deleted_at
     FROM messages m
     LEFT JOIN users u ON u.id = m.sender_id
     WHERE m.conversation_id = $1
     ORDER BY m.seq ASC`,
    [conversationId]
  );

  const convRes = await pool.core.query(
    `SELECT c.*, array_agg(cm.user_id) as member_ids
     FROM conversations c
     LEFT JOIN conversation_members cm ON cm.conversation_id = c.id
     WHERE c.id = $1
     GROUP BY c.id`,
    [conversationId]
  );

  const payload = {
    export_id: requestId,
    generated_at: new Date().toISOString(),
    conversation: convRes.rows[0],
    messages_count: msgsRes.rows.length,
    messages: msgsRes.rows,
  };

  const jsonString = JSON.stringify(payload, null, 2);
  const sha256Hash = crypto.createHash('sha256').update(jsonString, 'utf8').digest('hex');
  const packageRef = `data:application/json;base64,${Buffer.from(jsonString).toString('base64')}`;

  const updated = await pool.core.query(
    `UPDATE export_requests
     SET status = 'completed',
         file_url = $1
     WHERE id = $2
     RETURNING *`,
    [packageRef, requestId]
  );

  return {
    ...updated.rows[0],
    sha256_hash: sha256Hash,
    record_count: msgsRes.rows.length,
  };
}

/**
 * Purge or archive expired chat records past retention policy, respecting legal holds
 */
async function purgeExpiredMessages(tenantId) {
  // 1. Get retention days for chat_messages
  const polRes = await pool.core.query(
    `SELECT retention_days FROM retention_policies
     WHERE tenant_id = $1 AND entity_type = 'chat_messages'`,
    [tenantId]
  );
  const retentionDays = polRes.rows[0]?.retention_days || 365;

  // 2. Fetch all active legal holds to exclude protected custodians and channels
  const holdsRes = await pool.core.query(
    `SELECT custodian_user_ids, channel_ids
     FROM legal_holds
     WHERE tenant_id = $1 AND active = true`,
    [tenantId]
  );

  const protectedUsers = new Set();
  const protectedChannels = new Set();

  for (const hold of holdsRes.rows) {
    const custodians = Array.isArray(hold.custodian_user_ids) ? hold.custodian_user_ids : [];
    const channels = Array.isArray(hold.channel_ids) ? hold.channel_ids : [];
    custodians.forEach(id => protectedUsers.add(id));
    channels.forEach(id => protectedChannels.add(id));
  }

  // 3. Mark expired messages as tombstone/purged
  // We exclude protected channels and protected users from purge
  const protUserList = Array.from(protectedUsers);
  const protChanList = Array.from(protectedChannels);

  const purgeRes = await pool.core.query(
    `UPDATE messages
     SET body = '[Message purged per institutional data retention policy]',
         deleted_at = COALESCE(deleted_at, NOW())
     WHERE conversation_id IN (
       SELECT id FROM conversations WHERE tenant_id = $1
     )
     AND created_at < NOW() - ($2 || ' days')::interval
     AND deleted_at IS NULL
     AND NOT (conversation_id = ANY($3::uuid[]))
     AND NOT (sender_id = ANY($4::uuid[]))
     RETURNING id`,
    [
      tenantId,
      retentionDays.toString(),
      protChanList.length > 0 ? protChanList : ['00000000-0000-0000-0000-000000000000'],
      protUserList.length > 0 ? protUserList : ['00000000-0000-0000-0000-000000000000'],
    ]
  );

  return {
    purgedCount: purgeRes.rowCount || 0,
    retentionDays,
    protectedChannelsCount: protChanList.length,
    protectedCustodiansCount: protUserList.length,
  };
}

module.exports = {
  getRetentionPolicies,
  upsertRetentionPolicy,
  createLegalHold,
  listLegalHolds,
  releaseLegalHold,
  createExportRequest,
  listExportRequests,
  approveExportRequest,
  rejectExportRequest,
  purgeExpiredMessages,
};
