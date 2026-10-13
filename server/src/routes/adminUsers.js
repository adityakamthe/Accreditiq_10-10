/**
 * AccreditIQ — Admin User Management & Provisioning Routes
 * 
 * Provides:
 * - GET  /api/admin/users                 (List users with filters)
 * - POST /api/admin/users                 (Create account & generate one-time credential slip)
 * - POST /api/admin/users/bulk            (Bulk CSV import with dry-run error report)
 * - POST /api/admin/users/:id/reset-password (Generate new temporary password slip)
 * - POST /api/admin/users/:id/deactivate  (Instant deactivation & session kill)
 * - POST /api/admin/users/:id/unlock      (Admin unlock of locked accounts)
 * - GET  /api/admin/audit-log             (View admin_actions log)
 * 
 * Security Guard:
 * Strictly restricted to platform_admin via authenticateJWT and authorize('users:manage').
 * Platform admin is shielded from reading academic narratives, evidence files, or student data.
 */

'use strict';

const express = require('express');
const router = express.Router();
const pool = require('../db/pool');
const { authenticateJWT, authorize } = require('../middleware/authContext');
const {
  hashPassword,
  generateTempPassword,
  hashToken,
} = require('../services/authCrypto');
const { normalizeRole } = require('../services/capabilities');

// Apply authentication and platform_admin authorization to all admin user routes
router.use(authenticateJWT);
router.use(authorize('users:manage'));

/**
 * Log admin action into aiq_ops.admin_actions
 */
async function logAdminAction(adminId, actionType, targetUserId, details) {
  try {
    await pool.ops.query(
      `INSERT INTO admin_actions (admin_id, action_type, target_user_id, details)
       VALUES ($1, $2, $3, $4)`,
      [adminId, actionType, targetUserId, JSON.stringify(details || {})]
    );
  } catch (err) {
    console.error('Failed to log admin action:', err.message);
  }
}

/**
 * GET /api/admin/users
 */
router.get('/', async (req, res) => {
  try {
    const { role, status, search, limit = 50, offset = 0 } = req.query;

    let query = `
      SELECT u.id, u.tenant_id, u.login_id, u.name, u.email, u.role, u.status,
             u.must_change_password, u.mfa_enabled, u.last_login_at, u.locked_until,
             u.created_at,
             t.name as tenant_name,
             COALESCE(
               json_agg(
                 json_build_object('nodeId', m.org_node_id, 'nodeName', onode.name, 'nodeType', onode.type, 'role', m.role)
               ) FILTER (WHERE m.id IS NOT NULL), '[]'
             ) as memberships,
             COALESCE(
               (SELECT json_agg(ca.criterion_id) FROM criterion_assignments ca WHERE ca.user_id = u.id),
               '[]'
             ) as assigned_criteria
      FROM users u
      LEFT JOIN tenants t ON t.id = u.tenant_id
      LEFT JOIN memberships m ON m.user_id = u.id
      LEFT JOIN org_nodes onode ON onode.id = m.org_node_id
      WHERE u.tenant_id = $1
    `;
    const params = [req.user.tenant_id];

    if (role) {
      params.push(normalizeRole(role));
      query += ` AND u.role = $${params.length}`;
    }

    if (status) {
      params.push(status);
      query += ` AND u.status = $${params.length}`;
    }

    if (search) {
      params.push(`%${search.trim().toLowerCase()}%`);
      query += ` AND (LOWER(u.name) LIKE $${params.length} OR LOWER(u.email) LIKE $${params.length} OR LOWER(u.login_id) LIKE $${params.length})`;
    }

    query += ` GROUP BY u.id, t.name ORDER BY u.created_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`;
    params.push(limit, offset);

    const { rows } = await pool.core.query(query, params);

    res.json({ success: true, users: rows });
  } catch (err) {
    console.error('Admin list users error:', err);
    res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * POST /api/admin/users
 * Creates user and returns one-time printable/copyable credential slip
 */
router.post('/', async (req, res) => {
  const client = await pool.core.connect();
  try {
    const {
      name,
      email,
      loginId: inputLoginId,
      role: rawRole,
      orgNodeIds = [],
      assignedCriteria = [],
    } = req.body;

    if (!name || !email || !rawRole) {
      return res.status(400).json({ success: false, error: 'Name, email, and role are required.' });
    }

    const role = normalizeRole(rawRole);

    // Auto-suggest loginId if not provided: first.last or prefix of email
    let loginId = (inputLoginId || email.split('@')[0]).trim().toLowerCase().replace(/[^a-z0-9._-]/g, '');
    if (!loginId) loginId = name.toLowerCase().replace(/\s+/g, '.');

    await client.query('BEGIN');

    // Check duplicate email or loginId
    const dupCheck = await client.query(
      'SELECT id, email, login_id FROM users WHERE LOWER(email) = LOWER($1) OR LOWER(login_id) = LOWER($2)',
      [email.trim(), loginId]
    );

    if (dupCheck.rows.length > 0) {
      const match = dupCheck.rows[0];
      await client.query('ROLLBACK');
      const field = match.email.toLowerCase() === email.trim().toLowerCase() ? 'Email' : 'Login ID';
      return res.status(409).json({ success: false, error: `${field} is already in use by another user.` });
    }

    // Generate strong temporary password
    const tempPassword = generateTempPassword();
    const tempPasswordHash = hashPassword(tempPassword);
    const tempTokenHash = hashToken(tempPassword);
    const expiresAt = new Date(Date.now() + 72 * 3600 * 1000); // 72 hours

    // Insert user
    const userInsert = await client.query(`
      INSERT INTO users (
        tenant_id, login_id, name, email, password_hash, role,
        status, must_change_password, mfa_enabled
      )
      VALUES ($1, $2, $3, $4, $5, $6, 'active', true, false)
      RETURNING id, tenant_id, login_id, name, email, role, status, must_change_password
    `, [req.user.tenant_id, loginId, name.trim(), email.trim().toLowerCase(), tempPasswordHash, role]);

    const newUser = userInsert.rows[0];

    // Record one-time invitation credential hash
    await client.query(`
      INSERT INTO invitations (user_id, token_hash, temp_password_hash, expires_at, issued_by)
      VALUES ($1, $2, $3, $4, $5)
    `, [newUser.id, tempTokenHash, tempPasswordHash, expiresAt, req.user.id]);

    // Insert memberships
    for (const nodeId of orgNodeIds) {
      await client.query(`
        INSERT INTO memberships (user_id, org_node_id, role)
        VALUES ($1, $2, $3)
        ON CONFLICT DO NOTHING
      `, [newUser.id, nodeId, role]);
    }

    // Insert criterion assignments if faculty
    if (role === 'faculty' && assignedCriteria.length > 0) {
      const deptNodeId = orgNodeIds[0] || null;
      for (const critId of assignedCriteria) {
        await client.query(`
          INSERT INTO criterion_assignments (user_id, department_id, criterion_id, assigned_by)
          VALUES ($1, $2, $3, $4)
        `, [newUser.id, deptNodeId, critId, req.user.id]);
      }
    }

    await client.query('COMMIT');

    // Audit log in ops DB
    await logAdminAction(req.user.id, 'USER_CREATED', newUser.id, {
      loginId,
      email: newUser.email,
      role,
      assignedCriteria,
    });

    // Format one-time credential slip for display
    const credentialSlip = {
      name: newUser.name,
      email: newUser.email,
      loginId: newUser.login_id,
      role: newUser.role,
      tempPassword,
      expiresAt: expiresAt.toISOString(),
      copyText: `AccreditIQ Credentials\nName: ${newUser.name}\nLogin ID: ${newUser.login_id}\nEmail: ${newUser.email}\nTemporary Password: ${tempPassword}\nExpires in 72 hours. You will be required to choose a new password upon first login.`,
    };

    res.status(201).json({
      success: true,
      user: newUser,
      credentialSlip,
    });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('Create user error:', err);
    res.status(500).json({ success: false, error: err.message });
  } finally {
    client.release();
  }
});

/**
 * POST /api/admin/users/bulk
 * Bulk create users from CSV with dry-run validation error report
 */
router.post('/bulk', async (req, res) => {
  const { users = [], dryRun = false } = req.body;

  if (!Array.isArray(users) || users.length === 0) {
    return res.status(400).json({ success: false, error: 'Users array is required.' });
  }

  const errors = [];
  const validRows = [];

  // Validation phase
  for (let i = 0; i < users.length; i++) {
    const row = users[i];
    const rowNum = i + 1;

    if (!row.name || !row.name.trim()) {
      errors.push({ row: rowNum, field: 'name', message: 'Name is required' });
      continue;
    }

    if (!row.email || !row.email.includes('@')) {
      errors.push({ row: rowNum, field: 'email', message: 'Valid email is required' });
      continue;
    }

    const role = normalizeRole(row.role || 'faculty');
    const loginId = (row.loginId || row.email.split('@')[0]).trim().toLowerCase().replace(/[^a-z0-9._-]/g, '');

    validRows.push({
      rowNum,
      name: row.name.trim(),
      email: row.email.trim().toLowerCase(),
      loginId,
      role,
      orgNodeIds: row.orgNodeIds || [],
      assignedCriteria: row.assignedCriteria || [],
    });
  }

  // Check database collisions
  if (validRows.length > 0) {
    const emails = validRows.map((r) => r.email);
    const loginIds = validRows.map((r) => r.loginId);

    const existing = await pool.core.query(`
      SELECT email, login_id FROM users
      WHERE email = ANY($1) OR login_id = ANY($2)
    `, [emails, loginIds]);

    const existingEmails = new Set(existing.rows.map((r) => r.email.toLowerCase()));
    const existingLogins = new Set(existing.rows.map((r) => r.login_id.toLowerCase()));

    for (const r of validRows) {
      if (existingEmails.has(r.email)) {
        errors.push({ row: r.rowNum, field: 'email', message: `Email ${r.email} already exists` });
      }
      if (existingLogins.has(r.loginId)) {
        errors.push({ row: r.rowNum, field: 'loginId', message: `Login ID ${r.loginId} already exists` });
      }
    }
  }

  // If dry-run requested, return validation report only
  if (dryRun) {
    return res.json({
      success: true,
      dryRun: true,
      totalRows: users.length,
      validCount: validRows.length - errors.length,
      errorCount: errors.length,
      errors,
    });
  }

  if (errors.length > 0) {
    return res.status(422).json({
      success: false,
      message: 'Validation failed on bulk import. Review errors before proceeding.',
      errors,
    });
  }

  // Execution phase
  const client = await pool.core.connect();
  const createdSlips = [];

  try {
    await client.query('BEGIN');

    for (const row of validRows) {
      const tempPassword = generateTempPassword();
      const tempPasswordHash = hashPassword(tempPassword);
      const tempTokenHash = hashToken(tempPassword);
      const expiresAt = new Date(Date.now() + 72 * 3600 * 1000);

      const ins = await client.query(`
        INSERT INTO users (
          tenant_id, login_id, name, email, password_hash, role,
          status, must_change_password, mfa_enabled
        )
        VALUES ($1, $2, $3, $4, $5, $6, 'active', true, false)
        RETURNING id, login_id, name, email, role
      `, [req.user.tenant_id, row.loginId, row.name, row.email, tempPasswordHash, row.role]);

      const u = ins.rows[0];

      await client.query(`
        INSERT INTO invitations (user_id, token_hash, temp_password_hash, expires_at, issued_by)
        VALUES ($1, $2, $3, $4, $5)
      `, [u.id, tempTokenHash, tempPasswordHash, expiresAt, req.user.id]);

      createdSlips.push({
        name: u.name,
        email: u.email,
        loginId: u.login_id,
        role: u.role,
        tempPassword,
        expiresAt: expiresAt.toISOString(),
      });
    }

    await client.query('COMMIT');

    await logAdminAction(req.user.id, 'BULK_USERS_CREATED', null, {
      count: createdSlips.length,
    });

    res.status(201).json({
      success: true,
      createdCount: createdSlips.length,
      credentialSlips: createdSlips,
    });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    res.status(500).json({ success: false, error: err.message });
  } finally {
    client.release();
  }
});

/**
 * POST /api/admin/users/:id/reset-password
 * Generates a new one-time temporary password, forces change at next login, and kills active sessions
 */
router.post('/:id/reset-password', async (req, res) => {
  const client = await pool.core.connect();
  try {
    const userId = req.params.id;

    const userCheck = await client.query(
      'SELECT id, name, email, login_id, role FROM users WHERE id = $1 AND tenant_id = $2',
      [userId, req.user.tenant_id]
    );

    if (userCheck.rows.length === 0) {
      return res.status(404).json({ success: false, error: 'User not found in current tenant.' });
    }

    const u = userCheck.rows[0];
    const tempPassword = generateTempPassword();
    const tempPasswordHash = hashPassword(tempPassword);
    const tempTokenHash = hashToken(tempPassword);
    const expiresAt = new Date(Date.now() + 72 * 3600 * 1000);

    await client.query('BEGIN');

    // Update user password and force change
    await client.query(`
      UPDATE users
      SET password_hash = $1, must_change_password = true, failed_login_attempts = 0, locked_until = NULL
      WHERE id = $2
    `, [tempPasswordHash, userId]);

    // Insert new invitation
    await client.query(`
      INSERT INTO invitations (user_id, token_hash, temp_password_hash, expires_at, issued_by)
      VALUES ($1, $2, $3, $4, $5)
    `, [userId, tempTokenHash, tempPasswordHash, expiresAt, req.user.id]);

    // Revoke all refresh token sessions
    await client.query(`
      UPDATE refresh_tokens SET revoked_at = NOW() WHERE user_id = $1 AND revoked_at IS NULL
    `, [userId]);

    await client.query('COMMIT');

    await logAdminAction(req.user.id, 'PASSWORD_RESET', userId, {
      targetEmail: u.email,
    });

    const credentialSlip = {
      name: u.name,
      email: u.email,
      loginId: u.login_id,
      role: u.role,
      tempPassword,
      expiresAt: expiresAt.toISOString(),
      copyText: `AccreditIQ Password Reset\nName: ${u.name}\nLogin ID: ${u.login_id}\nEmail: ${u.email}\nNew Temporary Password: ${tempPassword}\nExpires in 72 hours. You must change your password upon logging in.`,
    };

    res.json({ success: true, credentialSlip });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    res.status(500).json({ success: false, error: err.message });
  } finally {
    client.release();
  }
});

/**
 * POST /api/admin/users/:id/deactivate
 * Deactivates user and revokes all sessions immediately
 */
router.post('/:id/deactivate', async (req, res) => {
  try {
    const userId = req.params.id;

    if (userId === req.user.id) {
      return res.status(400).json({ success: false, error: 'Cannot deactivate your own administrator account.' });
    }

    const { rowCount } = await pool.core.query(`
      UPDATE users SET status = 'inactive' WHERE id = $1 AND tenant_id = $2
    `, [userId, req.user.tenant_id]);

    if (rowCount === 0) {
      return res.status(404).json({ success: false, error: 'User not found.' });
    }

    // Kill all sessions
    await pool.core.query('UPDATE refresh_tokens SET revoked_at = NOW() WHERE user_id = $1', [userId]);

    await logAdminAction(req.user.id, 'USER_DEACTIVATED', userId, {});

    res.json({ success: true, message: 'User account deactivated and all sessions terminated.' });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * POST /api/admin/users/:id/unlock
 */
router.post('/:id/unlock', async (req, res) => {
  try {
    const userId = req.params.id;

    await pool.core.query(`
      UPDATE users SET locked_until = NULL, failed_login_attempts = 0, status = 'active'
      WHERE id = $1 AND tenant_id = $2
    `, [userId, req.user.tenant_id]);

    await logAdminAction(req.user.id, 'USER_UNLOCKED', userId, {});

    res.json({ success: true, message: 'Account unlocked successfully.' });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * GET /api/admin/audit-log
 */
router.get('/audit-log', async (req, res) => {
  try {
    const { limit = 100 } = req.query;
    const { rows } = await pool.ops.query(`
      SELECT id, admin_id, action_type, target_user_id, details, created_at
      FROM admin_actions
      ORDER BY created_at DESC
      LIMIT $1
    `, [limit]);

    res.json({ success: true, log: rows });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;
