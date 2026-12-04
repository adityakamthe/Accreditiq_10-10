/**
 * AccreditIQ — Organisation Hierarchy & Scope API
 * 
 * Provides:
 * - GET /api/org/tree                    (Returns full accessible org tree with readiness & risk metrics)
 * - GET /api/org/colleges                (Colleges within user's permitted scope)
 * - GET /api/org/departments/:collegeId  (Departments under a college with progress stats)
 * - GET /api/org/cycles/:departmentId    (Active SAR cycles & academic years for a department)
 */

'use strict';

const express = require('express');
const router = express.Router();
const fs = require('fs');
const path = require('path');
const pool = require('../db/pool');
const { authenticateJWT, resolveUserScope } = require('../middleware/authContext');
const { normalizeRole } = require('../services/capabilities');
const { hashPassword, signAccessJWT } = require('../services/authCrypto');
const { recordActivity, verifyAuditChain } = require('../services/auditVerifier');
const { provisionTenant } = require('../services/tenantProvisioner');
const frameworkPackRegistry = require('../services/frameworkPackRegistry');
const policyWatcherService = require('../services/policyWatcherService');

/**
 * GET /api/org/setup-status
 * Checks if the system has been initialized with at least one tenant
 */
router.get('/setup-status', async (req, res) => {
  try {
    const { rows } = await pool.core.query('SELECT count(*)::int AS count FROM tenants;');
    const count = rows[0]?.count || 0;
    res.json({
      success: true,
      needsSetup: count === 0,
      tenantCount: count,
    });
  } catch (err) {
    console.error('GET /setup-status error:', err.message);
    res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * GET /api/org/audit/verify-chain
 * Validates cryptographic SHA-256 hash chaining of ops activity log
 */
router.get('/audit/verify-chain', authenticateJWT, async (req, res) => {
  try {
    const role = normalizeRole(req.user.role);
    if (role !== 'platform_admin' && role !== 'director' && role !== 'principal' && role !== 'auditor') {
      return res.status(403).json({ success: false, error: 'Cryptographic audit verification requires Administrator, Director, Principal, or Auditor privileges.' });
    }

    const tenantId = req.query.tenantId || req.user.tenant_id;
    const report = await verifyAuditChain(tenantId);

    res.json({
      success: true,
      ...report,
    });
  } catch (err) {
    console.error('Audit verification error:', err.message);
    res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * POST /api/org/bootstrap
 * One-click bootstrap wizard endpoint for new institutions (Multi-Domain PLT-01)
 */
router.post('/bootstrap', async (req, res) => {
  const {
    name,
    code,
    tier = 'tier2_ug',
    cycleYear = '2026-2027',
    adminEmail,
    adminPassword,
    adminName = 'System Administrator',
    departments = [],
    branding = {},
  } = req.body;

  if (!name || !code || !adminEmail) {
    return res.status(400).json({
      success: false,
      error: 'Institute Name, Code, and Admin Email are required.',
    });
  }

  try {
    const { rows: tRows } = await pool.core.query('SELECT count(*)::int AS count FROM tenants;');
    const count = tRows[0]?.count || 0;

    let actorId = null;

    // If already bootstrapped, verify caller is authenticated as platform_admin
    if (count > 0) {
      const authHeader = req.headers.authorization;
      if (!authHeader) {
        return res.status(403).json({
          success: false,
          error: 'Institution is already bootstrapped. Login as Platform Administrator to configure.',
        });
      }
      try {
        const token = authHeader.split(' ')[1];
        const { verifyAccessJWT } = require('../services/authCrypto');
        const decoded = verifyAccessJWT(token);
        if (decoded.role !== 'platform_admin') {
          return res.status(403).json({ success: false, error: 'Only Platform Administrators may provision new institutions.' });
        }
        actorId = decoded.userId;
      } catch (authErr) {
        return res.status(401).json({ success: false, error: 'Invalid administrator authorization token.' });
      }
    }

    const result = await provisionTenant({
      name,
      code,
      tier,
      cycleYear,
      adminEmail,
      adminPassword,
      adminName,
      departments,
      branding,
      actorId,
    });

    res.status(201).json(result);
  } catch (err) {
    console.error('Bootstrap error:', err.message);
    res.status(500).json({ success: false, error: err.message });
  }
});

router.use(authenticateJWT);

/**
 * GET /api/org/tree
 * Returns colleges and departments visible to the caller with portfolio metrics
 */
router.get('/tree', async (req, res) => {
  try {
    const role = normalizeRole(req.user.role);
    const { nodeIds } = await resolveUserScope(req.user.id, role, pool.core);

    // Fetch tenant root group node
    const groupRes = await pool.core.query(`
      SELECT id, name, code, branding
      FROM org_nodes
      WHERE tenant_id = $1 AND type = 'group'
      LIMIT 1
    `, [req.user.tenant_id]);

    const groupNode = groupRes.rows[0] || { id: null, name: req.user.tenant_name || 'AccreditIQ Group', code: 'GRP' };

    // Fetch colleges in scope
    let collegeQuery = `
      SELECT id, parent_id, name, code, branding
      FROM org_nodes
      WHERE tenant_id = $1 AND type = 'college'
    `;
    const collegeParams = [req.user.tenant_id];

    if (role !== 'director' && role !== 'platform_admin' && nodeIds.length > 0) {
      collegeQuery += ` AND (id = ANY($2) OR id IN (SELECT parent_id FROM org_nodes WHERE id = ANY($2)))`;
      collegeParams.push(nodeIds);
    }

    const collegesRes = await pool.core.query(collegeQuery, collegeParams);
    const colleges = collegesRes.rows;

    // Fetch departments for each college
    const enrichedColleges = [];

    for (const col of colleges) {
      let deptQuery = `
        SELECT id, parent_id, name, code, branding
        FROM org_nodes
        WHERE parent_id = $1 AND type = 'department'
      `;
      const deptParams = [col.id];

      if (role === 'hod' || role === 'faculty') {
        deptQuery += ` AND id = ANY($2)`;
        deptParams.push(nodeIds);
      }

      const deptsRes = await pool.core.query(deptQuery, deptParams);
      const depts = deptsRes.rows;

      // Calculate aggregate stats for departments
      const enrichedDepts = [];
      let totalReadiness = 0;
      let totalOverdue = 0;
      let totalRisks = 0;

      for (const d of depts) {
        // Query tasks and cycle completion
        const taskStats = await pool.core.query(`
          SELECT 
            COUNT(*) FILTER (WHERE status = 'Overdue') as overdue_count,
            COUNT(*) FILTER (WHERE priority = 'High') as high_priority_count
          FROM tasks t
          WHERE sar_cycle_id IN (
            SELECT sc.id FROM sar_cycles sc 
            JOIN departments dept ON dept.id = sc.department_id 
            WHERE dept.code = $1
          )
        `, [d.code]);

        const respStats = await pool.core.query(`
          SELECT 
            COALESCE(AVG(completion_pct), 0) as avg_completion,
            COALESCE(SUM(scored_marks), 0) as total_score
          FROM criterion_responses cr
          WHERE sar_cycle_id IN (
            SELECT sc.id FROM sar_cycles sc 
            JOIN departments dept ON dept.id = sc.department_id 
            WHERE dept.code = $1
          )
        `, [d.code]);

        const overdueCount = parseInt(taskStats.rows[0]?.overdue_count || 0, 10);
        const openRisks = parseInt(taskStats.rows[0]?.high_priority_count || 0, 10);
        const rawAvg = respStats.rows[0]?.avg_completion;
        const readinessScore = rawAvg !== null && rawAvg !== undefined ? Math.round(parseFloat(rawAvg)) : 0;

        totalReadiness += readinessScore;
        totalOverdue += overdueCount;
        totalRisks += openRisks;

        enrichedDepts.push({
          id: d.id,
          name: d.name,
          code: d.code,
          readinessScore,
          openRisks,
          overdueTasks: overdueCount,
          activeCycle: '2024-25',
        });
      }

      const colAvgReadiness = depts.length > 0 ? Math.round(totalReadiness / depts.length) : 0;

      enrichedColleges.push({
        id: col.id,
        name: col.name,
        code: col.code,
        branding: col.branding || {},
        readinessScore: colAvgReadiness,
        openRisks: totalRisks,
        overdueTasks: totalOverdue,
        departmentCount: depts.length,
        departments: enrichedDepts,
      });
    }

    res.json({
      success: true,
      group: groupNode,
      colleges: enrichedColleges,
    });
  } catch (err) {
    console.error('Org tree error:', err);
    res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * GET /api/org/cycles/:departmentId
 */
router.get('/cycles/:departmentId', async (req, res) => {
  try {
    const { departmentId } = req.params;

    // Check department code from org_nodes
    const dept = (await pool.core.query('SELECT code FROM org_nodes WHERE id = $1', [departmentId])).rows[0];

    const { rows } = await pool.core.query(`
      SELECT sc.id, sc.academic_year, sc.status, sc.submission_deadline
      FROM sar_cycles sc
      JOIN departments d ON d.id = sc.department_id
      WHERE d.code = $1 OR sc.department_id = $2
      ORDER BY sc.academic_year DESC
    `, [dept?.code || '', departmentId]);

    res.json({ success: true, cycles: rows });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * GET /api/org/settings
 * Retrieve tenant profile, NBA tier, and configuration
 */
router.get('/settings', async (req, res) => {
  try {
    const tenantRes = await pool.core.query(`
      SELECT t.id, t.name, t.code, t.established_year, t.principal_can_author,
             n.branding
      FROM tenants t
      LEFT JOIN org_nodes n ON n.tenant_id = t.id AND n.type = 'group'
      WHERE t.id = $1
      LIMIT 1;
    `, [req.user.tenant_id]);

    if (!tenantRes.rows.length) {
      return res.status(404).json({ success: false, error: 'Tenant not found.' });
    }

    const t = tenantRes.rows[0];
    const branding = t.branding || {};

    res.json({
      success: true,
      data: {
        id: t.id,
        name: t.name,
        code: t.code,
        establishedYear: t.established_year,
        principalCanAuthor: t.principal_can_author,
        primaryAcademicYear: branding.primaryAcademicYear || '2025-2026',
        targetAttainmentThreshold: branding.targetAttainmentThreshold || 60,
        gradingScale: branding.gradingScale || 'absolute',
        tier: branding.tier || 'tier2_ug',
        logoUrl: branding.logoUrl || null,
        themeColor: branding.themeColor || '#2563eb',
      },
    });
  } catch (err) {
    console.error('GET /settings error:', err.message);
    res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * PUT /api/org/settings
 * Update tenant details and branding/policy settings
 */
router.put('/settings', async (req, res) => {
  try {
    const {
      name,
      code,
      primaryAcademicYear,
      targetAttainmentThreshold,
      gradingScale,
      tier,
      logoUrl,
      themeColor,
      principalCanAuthor,
    } = req.body;

    const client = await pool.core.connect();
    try {
      await client.query('BEGIN');

      // Update tenant
      if (name || code || principalCanAuthor !== undefined) {
        await client.query(`
          UPDATE tenants
          SET name = COALESCE($1, name),
              code = COALESCE($2, code),
              principal_can_author = COALESCE($3, principal_can_author)
          WHERE id = $4;
        `, [name || null, code || null, principalCanAuthor !== undefined ? principalCanAuthor : null, req.user.tenant_id]);
      }

      // Update branding in group org_node
      const groupRes = await client.query(`
        SELECT id, branding FROM org_nodes WHERE tenant_id = $1 AND type = 'group' LIMIT 1;
      `, [req.user.tenant_id]);

      if (groupRes.rows.length) {
        const curBranding = groupRes.rows[0].branding || {};
        const newBranding = {
          ...curBranding,
          ...(primaryAcademicYear && { primaryAcademicYear }),
          ...(targetAttainmentThreshold !== undefined && { targetAttainmentThreshold }),
          ...(gradingScale && { gradingScale }),
          ...(tier && { tier }),
          ...(logoUrl !== undefined && { logoUrl }),
          ...(themeColor && { themeColor }),
        };

        await client.query(`
          UPDATE org_nodes
          SET branding = $1
          WHERE id = $2;
        `, [JSON.stringify(newBranding), groupRes.rows[0].id]);
      }

      await client.query('COMMIT');
      res.json({ success: true, message: 'Settings saved successfully.' });
    } catch (e) {
      await client.query('ROLLBACK');
      throw e;
    } finally {
      client.release();
    }
  } catch (err) {
    console.error('PUT /settings error:', err.message);
    res.status(500).json({ success: false, error: err.message });
  }
});

// ── DPDP Act Compliance: Data Portability Export ────────────────────────────
router.get('/dpdp/export', async (req, res) => {
  try {
    const userId = req.user ? req.user.id : req.query.userId;
    if (!userId) {
      return res.status(400).json({ success: false, error: 'User identifier required for DPDP export.' });
    }

    const userRes = await pool.core.query(`
      SELECT id, name, email, login_id, role, status, created_at, last_login_at
      FROM users WHERE id = $1;
    `, [userId]);

    if (!userRes.rows.length) {
      return res.status(404).json({ success: false, error: 'User not found.' });
    }

    const user = userRes.rows[0];

    // Export tasks
    let tasks = [];
    try {
      const taskRes = await pool.core.query('SELECT * FROM tasks WHERE assignee_user_id = $1', [userId]);
      tasks = taskRes.rows;
    } catch (e) {}

    // Export document uploads
    let uploads = [];
    try {
      const docRes = await pool.evidence.query('SELECT id, file_name, file_size_bytes, uploaded_at, sha256_hash FROM documents WHERE uploaded_by = $1', [userId]);
      uploads = docRes.rows;
    } catch (e) {}

    const exportBundle = {
      complianceStandard: 'Digital Personal Data Protection Act (DPDP) 2023',
      exportTimestamp: new Date().toISOString(),
      principal: {
        id: user.id,
        name: user.name,
        email: user.email,
        loginId: user.login_id,
        role: user.role,
        accountCreated: user.created_at,
        lastLogin: user.last_login_at,
      },
      assignedTasks: tasks,
      uploadedEvidenceRecords: uploads,
    };

    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', `attachment; filename="dpdp_export_${userId}.json"`);
    res.json({ success: true, data: exportBundle });
  } catch (err) {
    console.error('DPDP export error:', err.message);
    res.status(500).json({ success: false, error: err.message });
  }
});

// ── DPDP Act Compliance: Right to Erasure / Anonymization ───────────────────
router.post('/dpdp/anonymize', async (req, res) => {
  try {
    const { userId, reason } = req.body;
    if (!userId) {
      return res.status(400).json({ success: false, error: 'userId is required for anonymization.' });
    }

    const pseudonym = `anonymized_${Date.now().toString(36)}`;
    const maskedEmail = `${pseudonym}@anonymized.internal`;

    const { rows } = await pool.core.query(`
      UPDATE users
      SET
        name = 'De-identified Subject',
        email = $1,
        login_id = $2,
        status = 'suspended'
      WHERE id = $3
      RETURNING id, name, email, status;
    `, [maskedEmail, pseudonym, userId]);

    if (!rows.length) {
      return res.status(404).json({ success: false, error: 'User not found.' });
    }

    res.json({
      success: true,
      message: 'User personal identifiable information pseudonymized in compliance with DPDP Act. Academic audit trail preserved.',
      anonymizedId: rows[0].id,
      pseudonym,
    });
  } catch (err) {
    console.error('DPDP anonymization error:', err.message);
    res.status(500).json({ success: false, error: err.message });
  }
});

// ── Phase 4: Multi-Framework Accreditation Pack Registry ─────────────────────
router.get('/packs', async (req, res) => {
  try {
    const packs = await frameworkPackRegistry.listFrameworkPacks(req.user?.tenant_id || null);
    res.json({ success: true, data: packs });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/packs/:packId', async (req, res) => {
  try {
    const pack = await frameworkPackRegistry.getFrameworkPackById(
      req.params.packId,
      req.user?.tenant_id || null,
    );
    if (!pack) {
      return res.status(404).json({ success: false, error: 'Framework pack not found.' });
    }
    res.json({ success: true, data: pack });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post('/packs', async (req, res) => {
  try {
    const saved = await frameworkPackRegistry.registerFrameworkPack(
      req.body?.pack || req.body,
      req.user?.tenant_id || null,
      Boolean(req.body?.activate),
    );
    res.status(201).json({ success: true, data: saved });
  } catch (err) {
    res.status(err.statusCode || 500).json({ success: false, error: err.message });
  }
});

router.post('/packs/diff', async (req, res) => {
  try {
    const { sourcePackId, targetPackId } = req.body || {};
    const tenantId = req.user?.tenant_id || null;
    const [sourcePack, targetPack] = await Promise.all([
      frameworkPackRegistry.getFrameworkPackById(sourcePackId, tenantId),
      frameworkPackRegistry.getFrameworkPackById(targetPackId, tenantId),
    ]);
    if (!sourcePack || !targetPack) {
      return res.status(404).json({ success: false, error: 'Source or target framework pack not found.' });
    }
    const diff = frameworkPackRegistry.diffFrameworkPacks(sourcePack, targetPack);
    res.json({ success: true, data: diff });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// ── Phase 4: Automated Regulatory Policy Watcher ─────────────────────────────
router.get('/policy-updates', async (req, res) => {
  try {
    const updates = await policyWatcherService.listPolicyUpdates(
      req.user?.tenant_id || null,
      req.query.status || null,
    );
    res.json({ success: true, data: updates });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post('/policy-updates/scan', async (req, res) => {
  try {
    const customFeeds = Array.isArray(req.body?.feeds) && req.body.feeds.length > 0
      ? req.body.feeds
      : undefined;
    const result = await policyWatcherService.scanPolicyFeeds({
      feeds: customFeeds,
      tenantId: req.user?.tenant_id || null,
      persist: req.body?.persist !== false,
    });
    res.json({ success: true, data: result });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post('/policy-updates/analyze', async (req, res) => {
  try {
    const analysis = policyWatcherService.analyzePolicyCircularText(req.body || {});
    const saved = req.body?.persist === false
      ? analysis
      : await policyWatcherService.persistPolicyUpdate(analysis, req.user?.tenant_id || null);
    res.json({ success: true, data: saved });
  } catch (err) {
    res.status(400).json({ success: false, error: err.message });
  }
});

router.patch('/policy-updates/:id/status', async (req, res) => {
  try {
    const updated = await policyWatcherService.updatePolicyStatus(
      req.params.id,
      req.body?.status,
      req.user?.tenant_id || null,
    );
    if (!updated) {
      return res.status(404).json({ success: false, error: 'Policy update not found.' });
    }
    res.json({ success: true, data: updated });
  } catch (err) {
    res.status(400).json({ success: false, error: err.message });
  }
});

module.exports = router;
