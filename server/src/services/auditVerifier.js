/**
 * AccreditIQ — Immutable Activity Log & Cryptographic Verifier Service (PLT-09)
 *
 * Implements:
 * - SHA-256 cryptographic blockchain-style hash chaining
 * - Monotonic sequence numbers per tenant
 * - Canonical JSON payload sorting to guarantee determinism
 * - Tamper detection with exact sequence break identification
 * - DPDP Act §8 compliant immutable audit ledger
 */

'use strict';

const crypto = require('crypto');
const pool = require('../db/pool');

const GENESIS_PREV_HASH = '0'.repeat(64);

/**
 * Deterministically serialize any JavaScript object / primitive
 */
function canonicalJson(obj) {
  if (obj === null || typeof obj !== 'object') {
    return JSON.stringify(obj);
  }
  if (Array.isArray(obj)) {
    return '[' + obj.map(canonicalJson).join(',') + ']';
  }
  const keys = Object.keys(obj).sort();
  return '{' + keys.map(k => JSON.stringify(k) + ':' + canonicalJson(obj[k])).join(',') + '}';
}

/**
 * Appends a new activity log record with cryptographic chaining
 */
async function recordActivity({ actorId = null, action, entity, payload = {}, tenantId = null }) {
  if (!action || !entity) {
    throw new Error('Action and entity are required for activity logging.');
  }

  const client = await pool.ops.connect();
  try {
    await client.query('BEGIN');

    // Fetch the latest record for this tenant with row-lock to prevent race conditions
    let lastQuery = `
      SELECT sequence_num, curr_hash
      FROM activity_log
      WHERE tenant_id = $1
      ORDER BY sequence_num DESC
      LIMIT 1
      FOR UPDATE
    `;
    let lastParams = [tenantId];

    if (!tenantId) {
      lastQuery = `
        SELECT sequence_num, curr_hash
        FROM activity_log
        WHERE tenant_id IS NULL
        ORDER BY sequence_num DESC
        LIMIT 1
        FOR UPDATE
      `;
      lastParams = [];
    }

    const { rows: lastRows } = await client.query(lastQuery, lastParams);
    const last = lastRows[0];

    const sequenceNum = last && last.sequence_num ? (BigInt(last.sequence_num) + 1n).toString() : '1';
    const prevHash = last && last.curr_hash ? last.curr_hash : GENESIS_PREV_HASH;
    const createdAt = new Date().toISOString();
    const payloadJson = canonicalJson(payload);

    // Compute cryptographic SHA-256 hash
    const contentToHash = `${prevHash}|${sequenceNum}|${actorId || ''}|${action}|${entity}|${payloadJson}|${createdAt}|${tenantId || ''}`;
    const currHash = crypto.createHash('sha256').update(contentToHash).digest('hex');

    const insertRes = await client.query(`
      INSERT INTO activity_log (sequence_num, prev_hash, curr_hash, actor_id, action, entity, payload, created_at, tenant_id)
      VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8, $9)
      RETURNING id, sequence_num, prev_hash, curr_hash, actor_id, action, entity, payload, created_at, tenant_id
    `, [sequenceNum, prevHash, currHash, actorId, action, entity, payloadJson, createdAt, tenantId]);

    await client.query('COMMIT');

    const record = insertRes.rows[0];
    return {
      ...record,
      sequence_num: record.sequence_num.toString(),
    };
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

/**
 * Validates the entire cryptographic hash chain for a tenant
 */
async function verifyAuditChain(tenantId = null) {
  let query = `
    SELECT id, sequence_num, prev_hash, curr_hash, actor_id, action, entity, payload, created_at, tenant_id
    FROM activity_log
    WHERE tenant_id = $1
    ORDER BY sequence_num ASC
  `;
  let params = [tenantId];

  if (!tenantId) {
    query = `
      SELECT id, sequence_num, prev_hash, curr_hash, actor_id, action, entity, payload, created_at, tenant_id
      FROM activity_log
      WHERE tenant_id IS NULL
      ORDER BY sequence_num ASC
    `;
    params = [];
  }

  const { rows } = await pool.ops.query(query, params);

  if (rows.length === 0) {
    return {
      valid: true,
      totalRecords: 0,
      brokenAtSequence: null,
      message: 'Zero activity records found.',
    };
  }

  let expectedPrevHash = GENESIS_PREV_HASH;
  let expectedSeq = 1n;

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const seq = BigInt(row.sequence_num);

    if (i > 0) {
      if (seq !== expectedSeq) {
        return {
          valid: false,
          totalRecords: rows.length,
          brokenAtSequence: row.sequence_num.toString(),
          error: `Sequence numbering gap detected. Expected sequence ${expectedSeq}, but found ${seq}.`,
        };
      }
      if (row.prev_hash !== expectedPrevHash) {
        return {
          valid: false,
          totalRecords: rows.length,
          brokenAtSequence: row.sequence_num.toString(),
          error: `Cryptographic hash chain broken at sequence ${seq}. Expected prev_hash ${expectedPrevHash}, got ${row.prev_hash}.`,
        };
      }
    } else {
      expectedSeq = seq;
      if (seq === 1n && row.prev_hash !== GENESIS_PREV_HASH) {
        return {
          valid: false,
          totalRecords: rows.length,
          brokenAtSequence: row.sequence_num.toString(),
          error: `Invalid genesis block at sequence 1. Expected 64-character zero hash.`,
        };
      }
    }

    // Recompute current hash
    const createdAt = new Date(row.created_at).toISOString();
    const payloadJson = canonicalJson(row.payload || {});
    const contentToHash = `${row.prev_hash}|${row.sequence_num}|${row.actor_id || ''}|${row.action}|${row.entity}|${payloadJson}|${createdAt}|${row.tenant_id || ''}`;
    const computedHash = crypto.createHash('sha256').update(contentToHash).digest('hex');

    if (computedHash !== row.curr_hash) {
      return {
        valid: false,
        totalRecords: rows.length,
        brokenAtSequence: row.sequence_num.toString(),
        error: `Data tampering detected at sequence ${row.sequence_num}. Computed hash does not match stored curr_hash.`,
      };
    }

    expectedPrevHash = row.curr_hash;
    expectedSeq = seq + 1n;
  }

  return {
    valid: true,
    totalRecords: rows.length,
    brokenAtSequence: null,
    message: `All ${rows.length} log entries cryptographically verified. Zero tampering detected.`,
  };
}

module.exports = {
  recordActivity,
  verifyAuditChain,
  canonicalJson,
};

