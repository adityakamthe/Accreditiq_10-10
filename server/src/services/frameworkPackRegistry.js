/**
 * AccreditIQ — Phase 4 Multi-Framework Accreditation Pack Registry
 *
 * Manages schema-validated accreditation rulebooks (NBA, NAAC, NIRF, ABET, CUSTOM),
 * structural weight diffs across frameworks/versions, and PostgreSQL persistence.
 */

'use strict';

const fs = require('fs');
const path = require('path');
const { z } = require('zod');
const pool = require('../db/pool');

const PACKS_DIR = path.resolve(__dirname, '../packs');

const SubcriterionSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  marks: z.number().nonnegative(),
});

const CriterionSchema = z.object({
  id: z.string().min(1),
  number: z.number().int().positive(),
  title: z.string().min(1),
  max_marks: z.number().positive(),
  cluster: z.string().optional(),
  subcriteria: z.array(SubcriterionSchema).min(1),
  required_evidence: z.array(z.string()).default([]),
});

const FrameworkPackSchema = z.object({
  pack_id: z.string().min(3),
  framework: z.enum(['NBA', 'NAAC', 'NIRF', 'ABET', 'CUSTOM']),
  variant: z.string().min(2),
  version: z.string().min(1),
  total_marks: z.number().positive(),
  institution_type: z.string().optional(),
  program_outcomes: z
    .array(
      z.object({
        id: z.string(),
        name: z.string(),
        bloom: z.string().optional(),
      }),
    )
    .optional()
    .default([]),
  criteria: z.array(CriterionSchema).min(1),
});

function validateFrameworkPack(rawPack) {
  const parsed = FrameworkPackSchema.safeParse(rawPack);
  if (!parsed.success) {
    return {
      valid: false,
      errors: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`),
      data: null,
    };
  }
  return { valid: true, errors: [], data: parsed.data };
}

function loadBuiltinPacks() {
  if (!fs.existsSync(PACKS_DIR)) return [];
  const files = fs.readdirSync(PACKS_DIR).filter((f) => f.endsWith('.json'));
  const packs = [];
  for (const file of files) {
    try {
      const raw = JSON.parse(fs.readFileSync(path.join(PACKS_DIR, file), 'utf8'));
      const check = validateFrameworkPack(raw);
      if (check.valid) {
        packs.push({ ...check.data, is_builtin: true, fileName: file });
      }
    } catch (err) {
      console.warn(`[FrameworkRegistry] Skipping malformed pack ${file}:`, err.message);
    }
  }
  return packs;
}

function diffFrameworkPacks(sourcePack, targetPack) {
  if (!sourcePack || !targetPack) {
    throw new Error('Both sourcePack and targetPack are required for framework diff.');
  }

  const srcMap = new Map((sourcePack.criteria || []).map((c) => [c.id, c]));
  const tgtMap = new Map((targetPack.criteria || []).map((c) => [c.id, c]));

  const addedCriteria = [];
  const removedCriteria = [];
  const changedCriteria = [];

  for (const [id, crit] of tgtMap.entries()) {
    if (!srcMap.has(id)) {
      addedCriteria.push({ id, title: crit.title, max_marks: crit.max_marks });
    } else {
      const prev = srcMap.get(id);
      const delta = Number((crit.max_marks - prev.max_marks).toFixed(2));
      const titleChanged = crit.title !== prev.title;
      if (delta !== 0 || titleChanged || crit.subcriteria.length !== prev.subcriteria.length) {
        changedCriteria.push({
          id,
          sourceTitle: prev.title,
          targetTitle: crit.title,
          sourceMarks: prev.max_marks,
          targetMarks: crit.max_marks,
          markDelta: delta,
          subcriteriaCountDelta: crit.subcriteria.length - prev.subcriteria.length,
        });
      }
    }
  }

  for (const [id, crit] of srcMap.entries()) {
    if (!tgtMap.has(id)) {
      removedCriteria.push({ id, title: crit.title, max_marks: crit.max_marks });
    }
  }

  return {
    sourcePackId: sourcePack.pack_id,
    sourceFramework: sourcePack.framework,
    sourceVersion: sourcePack.version,
    targetPackId: targetPack.pack_id,
    targetFramework: targetPack.framework,
    targetVersion: targetPack.version,
    totalMarkDelta: Number(((targetPack.total_marks || 0) - (sourcePack.total_marks || 0)).toFixed(2)),
    addedCriteria,
    removedCriteria,
    changedCriteria,
  };
}

function mapFrameworkTypeForDb(framework) {
  if (framework === 'NBA') return 'NBA_TIER2';
  if (['NAAC', 'NIRF', 'ABET'].includes(framework)) return framework;
  return 'NBA_TIER2';
}

async function listFrameworkPacks(tenantId = null) {
  const builtins = loadBuiltinPacks();
  const byKey = new Map(builtins.map((p) => [`${p.pack_id}@${p.version}`, p]));

  if (pool.core) {
    try {
      const { rows } = await pool.core.query(
        `
        SELECT id, pack_key, version, framework_type, title, total_marks, schema_json, is_active, created_at
        FROM framework_packs
        WHERE tenant_id IS NULL OR tenant_id = $1::uuid
        ORDER BY created_at DESC
        `,
        [tenantId || null],
      );
      for (const row of rows) {
        const schema = row.schema_json || {};
        byKey.set(`${row.pack_key}@${row.version}`, {
          ...schema,
          id: row.id,
          pack_id: row.pack_key,
          version: row.version,
          is_builtin: false,
          is_active: row.is_active,
          created_at: row.created_at,
        });
      }
    } catch {
      // Fallback safely to builtin validated JSON packs if DB unavailable
    }
  }

  return Array.from(byKey.values());
}

async function getFrameworkPackById(packId, tenantId = null) {
  const all = await listFrameworkPacks(tenantId);
  return all.find((p) => p.pack_id === packId) || null;
}

async function registerFrameworkPack(rawPack, tenantId = null, activate = false) {
  const check = validateFrameworkPack(rawPack);
  if (!check.valid) {
    const err = new Error(`Invalid framework pack schema: ${check.errors.join('; ')}`);
    err.statusCode = 400;
    throw err;
  }

  const pack = check.data;
  if (!pool.core) {
    return { ...pack, persisted: false };
  }

  const { rows } = await pool.core.query(
    `
    INSERT INTO framework_packs (tenant_id, pack_key, version, framework_type, title, total_marks, schema_json, is_active)
    VALUES ($1::uuid, $2, $3, $4, $5, $6, $7::jsonb, $8)
    ON CONFLICT (pack_key, version) DO UPDATE SET
      title = EXCLUDED.title,
      total_marks = EXCLUDED.total_marks,
      schema_json = EXCLUDED.schema_json,
      is_active = EXCLUDED.is_active
    RETURNING id, pack_key, version, framework_type, title, total_marks, is_active, created_at
    `,
    [
      tenantId || null,
      pack.pack_id,
      pack.version,
      mapFrameworkTypeForDb(pack.framework),
      pack.variant,
      Math.round(pack.total_marks),
      JSON.stringify(pack),
      Boolean(activate),
    ],
  );

  return { ...pack, ...rows[0], persisted: true };
}

module.exports = {
  FrameworkPackSchema,
  validateFrameworkPack,
  loadBuiltinPacks,
  diffFrameworkPacks,
  listFrameworkPacks,
  getFrameworkPackById,
  registerFrameworkPack,
};
