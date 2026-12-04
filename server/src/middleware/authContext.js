/**
 * AccreditIQ — Authentication & Tenant Context Middleware
 * 
 * Provides:
 * 1. authenticateJWT: Validates Ed25519 Bearer token and attaches user profile.
 * 2. resolveUserScope: Resolves visible org nodes (via memberships & org_closure) and assigned criteria.
 * 3. withTenantContext: Sets PostgreSQL session variables (SET LOCAL app.*) per request to enforce RLS.
 * 4. authorize(capability): Rejects requests if caller lacks the required capability.
 */

'use strict';

const pool = require('../db/pool');
const { verifyAccessJWT } = require('../services/authCrypto');
const { hasCapability, normalizeRole, getRoleCapabilities } = require('../services/capabilities');

/**
 * Resolves visible node IDs and criteria assignments for a user based on memberships and closure tree
 */
async function resolveUserScope(userId, rawRole, client = pool.core) {
  const role = normalizeRole(rawRole);

  // Query all active criteria for leadership roles
  const critsRes = await client.query('SELECT id FROM criteria ORDER BY number ASC');
  const allCriteria = critsRes.rows.length > 0
    ? critsRes.rows.map((r) => r.id)
    : ['C1','C2','C3','C4','C5','C6','C7','C8','C9','C10'];

  // 1. Director: see all nodes under their tenant
  if (role === 'director' || role === 'platform_admin') {
    const nodes = await client.query(
      `SELECT onode.id FROM org_nodes onode
       JOIN users u ON u.tenant_id = onode.tenant_id
       WHERE u.id = $1`,
      [userId]
    );
    return {
      nodeIds: nodes.rows.map((r) => r.id),
      criteria: allCriteria,
    };
  }

  // 2. Coordinator & Principal: see all nodes under their college(s)
  if (role === 'coordinator' || role === 'principal') {
    const nodes = await client.query(
      `SELECT DISTINCT oc.descendant_id as id
       FROM memberships m
       JOIN org_closure oc ON oc.ancestor_id = m.org_node_id
       WHERE m.user_id = $1`,
      [userId]
    );
    return {
      nodeIds: nodes.rows.map((r) => r.id),
      criteria: allCriteria,
    };
  }

  // 3. HOD: see only their own department(s)
  if (role === 'hod') {
    const nodes = await client.query(
      `SELECT DISTINCT oc.descendant_id as id
       FROM memberships m
       JOIN org_closure oc ON oc.ancestor_id = m.org_node_id
       WHERE m.user_id = $1`,
      [userId]
    );
    return {
      nodeIds: nodes.rows.map((r) => r.id),
      criteria: allCriteria,
    };
  }

  // 4. Faculty: see own department, but only assigned criteria writable
  const deptNodes = await client.query(
    `SELECT DISTINCT m.org_node_id as id
     FROM memberships m
     WHERE m.user_id = $1`,
    [userId]
  );

  const crits = await client.query(
    `SELECT criterion_id FROM criterion_assignments WHERE user_id = $1`,
    [userId]
  );

  return {
    nodeIds: deptNodes.rows.map((r) => r.id),
    criteria: crits.rows.map((r) => r.criterion_id),
  };
}

/**
 * Middleware: Verifies Ed25519 JWT
 */
async function authenticateJWT(req, res, next) {
  try {
    const authHeader = req.headers.authorization;
    let token = null;

    if (authHeader && authHeader.startsWith('Bearer ')) {
      token = authHeader.split(' ')[1];
    } else if (req.cookies && req.cookies.accessToken) {
      token = req.cookies.accessToken;
    }

    if (!token) {
      return res.status(401).json({ success: false, error: 'Authentication required. No token provided.' });
    }

    const decoded = verifyAccessJWT(token);

    // Fetch live user status and tenant details
    const { rows } = await pool.core.query(
      `SELECT u.id, u.tenant_id, u.login_id, u.name, u.email, u.role, u.status, u.mfa_enabled,
              t.name as tenant_name, t.code as tenant_code,
              COALESCE(t.principal_can_author, false) as principal_can_author
       FROM users u
       LEFT JOIN tenants t ON t.id = u.tenant_id
       WHERE u.id = $1`,
      [decoded.userId]
    );

    if (rows.length === 0) {
      return res.status(401).json({ success: false, error: 'User account not found.' });
    }

    const user = rows[0];
    if (user.status !== 'active') {
      return res.status(403).json({ success: false, error: `Account is ${user.status}. Access denied.` });
    }

    user.role = normalizeRole(user.role);
    user.principalCanAuthor = !!user.principal_can_author;
    user.capabilities = getRoleCapabilities(user.role, { principalCanAuthor: user.principalCanAuthor });

    req.user = user;
    next();
  } catch (err) {
    return res.status(401).json({ success: false, error: 'Invalid or expired authentication token.' });
  }
}

/**
 * Executes a callback inside an isolated PostgreSQL transaction on the specified
 * domain pool (`core`, `academic`, `evidence`, `ai`, `ops`) under non-owner
 * `accreditiq_app` role with parameterized `app.tenant_id` session context.
 */
async function runWithTenantContext(domain = 'core', tenantId, fn, contextMeta = {}) {
  const domainPool = pool[domain] || pool.pools?.[domain] || pool.core;
  if (!domainPool) {
    throw new Error(`Database pool for domain '${domain}' is unavailable.`);
  }

  const client = await domainPool.connect();
  try {
    await client.query('BEGIN');
    await client.query('SET LOCAL ROLE accreditiq_app');
    await client.query("SELECT set_config('app.bypass_rls', 'false', true)");
    if (tenantId) {
      await client.query("SELECT set_config('app.tenant_id', $1, true)", [String(tenantId)]);
    }
    if (contextMeta.userId) {
      await client.query("SELECT set_config('app.user_id', $1, true)", [String(contextMeta.userId)]);
    }
    if (contextMeta.role) {
      await client.query("SELECT set_config('app.role', $1, true)", [String(contextMeta.role)]);
    }

    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

/**
 * Middleware: Injects PostgreSQL RLS session variables for db transactions
 */
function withDomainTenantContext(domain = 'core', handler) {
  return async (req, res, next) => {
    const domainPool = pool[domain] || pool.pools?.[domain] || pool.core;
    const client = await domainPool.connect();
    try {
      if (req.user) {
        const { nodeIds, criteria } = await resolveUserScope(req.user.id, req.user.role, pool.core);
        req.userScope = { nodeIds, criteria };

        await client.query('BEGIN');
        await client.query('SET LOCAL ROLE accreditiq_app');
        await client.query("SELECT set_config('app.bypass_rls', 'false', true)");
        await client.query("SELECT set_config('app.tenant_id', $1, true)", [String(req.user.tenant_id || '')]);
        await client.query("SELECT set_config('app.user_id', $1, true)", [String(req.user.id || '')]);
        await client.query("SELECT set_config('app.role', $1, true)", [String(req.user.role || '')]);
        await client.query("SELECT set_config('app.node_ids', $1, true)", [(nodeIds || []).join(',')]);
        await client.query("SELECT set_config('app.criteria', $1, true)", [(criteria || []).join(',')]);
      }

      req.db = client;
      await handler(req, res);
      if (req.user) await client.query('COMMIT');
    } catch (err) {
      if (req.user) await client.query('ROLLBACK').catch(() => {});
      next(err);
    } finally {
      client.release();
    }
  };
}

function withTenantContext(handler) {
  return withDomainTenantContext('core', handler);
}

/**
 * Middleware: Enforces Capability-Based Authorization
 */
function authorize(requiredCapability) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ success: false, error: 'Authentication required' });
    }

    const context = { principalCanAuthor: !!req.user.principalCanAuthor };
    if (!hasCapability(req.user.role, requiredCapability, context)) {
      return res.status(403).json({
        success: false,
        error: `Permission denied. Role '${req.user.role}' lacks required capability '${requiredCapability}'.`,
      });
    }

    next();
  };
}

module.exports = {
  authenticateJWT,
  withTenantContext,
  withDomainTenantContext,
  runWithTenantContext,
  authorize,
  resolveUserScope,
};
