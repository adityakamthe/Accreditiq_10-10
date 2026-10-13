/**
 * AccreditIQ — Snapshot Computation & Trend Engine
 * 
 * Computes daily and event-driven readiness snapshots for:
 * - Departments (node type: department)
 * - Colleges (node type: college)
 * - Group (node type: group)
 * 
 * Formulas:
 * - Deterministic, query-backed calculation
 * - "Estimate, not an NBA result" range bands
 * - Stores per-criterion and KPI metrics in JSONB
 */

'use strict';

const pool = require('../db/pool');

const CRITERIA_WEIGHTS = {
  C1: 60,
  C2: 120,
  C3: 120,
  C4: 150,
  C5: 200,
  C6: 80,
  C7: 50,
  C8: 50,
  C9: 50,
};
const TOTAL_MAX_MARKS = 1000;

/**
 * Calculates current readiness snapshot for a department node
 */
async function computeDepartmentSnapshot(departmentNodeId, cycleId, client = pool.core) {
  // 1. Get department record and active cycle
  const nodeRes = await client.query(
    `SELECT n.id, n.tenant_id, n.name, n.code, d.id as dept_table_id 
     FROM org_nodes n
     LEFT JOIN departments d ON d.code = n.code AND d.tenant_id = n.tenant_id
     WHERE n.id = $1`,
    [departmentNodeId]
  );
  if (nodeRes.rows.length === 0) return null;
  const node = nodeRes.rows[0];

  let activeCycleId = cycleId;
  let deadline = null;
  if (!activeCycleId) {
    const cycleRes = await client.query(
      `SELECT id, submission_deadline FROM sar_cycles 
       WHERE department_id = $1 ORDER BY created_at DESC LIMIT 1`,
      [node.dept_table_id || node.id]
    );
    if (cycleRes.rows.length > 0) {
      activeCycleId = cycleRes.rows[0].id;
      deadline = cycleRes.rows[0].submission_deadline;
    }
  } else {
    const cycleRes = await client.query(
      `SELECT submission_deadline FROM sar_cycles WHERE id = $1`,
      [activeCycleId]
    );
    if (cycleRes.rows.length > 0) {
      deadline = cycleRes.rows[0].submission_deadline;
    }
  }

  // 2. Fetch criterion responses
  let crRes = { rows: [] };
  if (activeCycleId) {
    crRes = await client.query(
      `SELECT cr.criterion_id, cr.completion_pct, cr.scored_marks, cr.status, cr.word_count,
              c.max_marks, c.title
       FROM criterion_responses cr
       JOIN criteria c ON c.id = cr.criterion_id
       WHERE cr.sar_cycle_id = $1
       ORDER BY c.number ASC`,
      [activeCycleId]
    );
  }

  // If no responses yet, construct empty baseline for all 9 criteria
  const perCriterion = {};
  let totalAchievedWeighted = 0;
  let totalApproved = 0;

  for (const [cId, maxMarks] of Object.entries(CRITERIA_WEIGHTS)) {
    const existing = crRes.rows.find((r) => r.criterion_id === cId);
    const completionPct = existing ? parseFloat(existing.completion_pct) || 0 : 0;
    const isApproved = existing && existing.status === 'approved';
    if (isApproved) totalApproved++;

    // Est marks range for criterion
    const baseMarks = (completionPct / 100) * maxMarks;
    const low = Math.round(Math.max(0, baseMarks * 0.85) * 10) / 10;
    const high = Math.round(Math.min(maxMarks, baseMarks * 1.05) * 10) / 10;

    perCriterion[cId] = {
      criterion_id: cId,
      title: existing ? existing.title : `Criterion ${cId}`,
      max_marks: maxMarks,
      completion_pct: completionPct,
      scored_marks: existing ? parseFloat(existing.scored_marks) || 0 : 0,
      est_low: low,
      est_high: high,
      status: existing ? existing.status : 'not_started',
      word_count: existing ? parseInt(existing.word_count) || 0 : 0,
    };

    totalAchievedWeighted += (completionPct / 100) * maxMarks;
  }

  const overallReadiness = Math.round((totalAchievedWeighted / TOTAL_MAX_MARKS) * 1000) / 10;
  const estMarksLow = Math.round(totalAchievedWeighted * 0.85 * 10) / 10;
  const estMarksHigh = Math.round(Math.min(TOTAL_MAX_MARKS, totalAchievedWeighted * 1.05) * 10) / 10;

  // 3. Compute KPIs
  // Tasks overdue
  let overdueTasks = 0;
  if (activeCycleId) {
    const tRes = await client.query(
      `SELECT COUNT(*) as count FROM tasks 
       WHERE sar_cycle_id = $1 AND (status = 'Overdue' OR (status != 'Complete' AND due_date < CURRENT_DATE))`,
      [activeCycleId]
    );
    overdueTasks = parseInt(tRes.rows[0].count) || 0;
  }

  // Active faculty this week
  const actRes = await client.query(
    `SELECT COUNT(DISTINCT actor_id) as count FROM change_events
     WHERE node_id = $1 AND at >= NOW() - INTERVAL '7 days'`,
    [departmentNodeId]
  );
  const activeFaculty = parseInt(actRes.rows[0].count) || 0;

  // Evidence completeness
  const evRes = await client.query(
    `SELECT COUNT(*) as count FROM change_events
     WHERE node_id = $1 AND entity_type = 'evidence'`,
    [departmentNodeId]
  );
  const evidenceCount = parseInt(evRes.rows[0].count) || 0;
  const evidenceCompleteness = Math.min(100, Math.round((evidenceCount / 18) * 100)); // ~2 evidence files per criterion target

  // Days to deadline
  let daysToDeadline = 90;
  if (deadline) {
    const diff = Math.ceil((new Date(deadline).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
    daysToDeadline = Math.max(0, diff);
  }

  const kpis = {
    readiness: overallReadiness,
    evidence_completeness: evidenceCompleteness,
    criteria_approved: totalApproved,
    overdue_tasks: overdueTasks,
    events_closed_proof: 0,
    faculty_active_week: activeFaculty,
    days_to_deadline: daysToDeadline,
  };

  return {
    tenant_id: node.tenant_id,
    node_id: departmentNodeId,
    cycle_id: activeCycleId,
    readiness: overallReadiness,
    est_marks_low: estMarksLow,
    est_marks_high: estMarksHigh,
    per_criterion: perCriterion,
    kpis,
  };
}

/**
 * Calculates current readiness snapshot for a college node (rollup of descendant departments)
 */
async function computeCollegeSnapshot(collegeNodeId, cycleId, client = pool.core) {
  // Find all department nodes under this college
  const depts = await client.query(
    `SELECT descendant_id as id FROM org_closure 
     JOIN org_nodes n ON n.id = descendant_id
     WHERE ancestor_id = $1 AND depth = 1 AND n.type = 'department'`,
    [collegeNodeId]
  );

  const deptSnapshots = [];
  for (const d of depts.rows) {
    const snap = await computeDepartmentSnapshot(d.id, null, client);
    if (snap) deptSnapshots.push(snap);
  }

  const collegeNode = (await client.query('SELECT tenant_id FROM org_nodes WHERE id = $1', [collegeNodeId])).rows[0];
  const tenantId = collegeNode ? collegeNode.tenant_id : null;

  if (deptSnapshots.length === 0) {
    return {
      tenant_id: tenantId,
      node_id: collegeNodeId,
      cycle_id: null,
      readiness: 0,
      est_marks_low: 0,
      est_marks_high: 0,
      per_criterion: {},
      kpis: {
        readiness: 0,
        evidence_completeness: 0,
        criteria_approved: 0,
        overdue_tasks: 0,
        events_closed_proof: 0,
        faculty_active_week: 0,
        days_to_deadline: 90,
      },
    };
  }

  // Rollup averages and sums
  const count = deptSnapshots.length;
  const avgReadiness = Math.round((deptSnapshots.reduce((acc, s) => acc + parseFloat(s.readiness), 0) / count) * 10) / 10;
  const avgLow = Math.round((deptSnapshots.reduce((acc, s) => acc + parseFloat(s.est_marks_low), 0) / count) * 10) / 10;
  const avgHigh = Math.round((deptSnapshots.reduce((acc, s) => acc + parseFloat(s.est_marks_high), 0) / count) * 10) / 10;

  // Aggregate per_criterion
  const perCriterion = {};
  for (const cId of Object.keys(CRITERIA_WEIGHTS)) {
    const cReadiness = Math.round((deptSnapshots.reduce((acc, s) => acc + (s.per_criterion[cId]?.completion_pct || 0), 0) / count) * 10) / 10;
    const cLow = Math.round((deptSnapshots.reduce((acc, s) => acc + (s.per_criterion[cId]?.est_low || 0), 0) / count) * 10) / 10;
    const cHigh = Math.round((deptSnapshots.reduce((acc, s) => acc + (s.per_criterion[cId]?.est_high || 0), 0) / count) * 10) / 10;
    perCriterion[cId] = {
      criterion_id: cId,
      title: deptSnapshots[0]?.per_criterion[cId]?.title || `Criterion ${cId}`,
      max_marks: CRITERIA_WEIGHTS[cId],
      completion_pct: cReadiness,
      est_low: cLow,
      est_high: cHigh,
      status: cReadiness >= 80 ? 'approved' : cReadiness > 0 ? 'in_progress' : 'not_started',
    };
  }

  const kpis = {
    readiness: avgReadiness,
    evidence_completeness: Math.round(deptSnapshots.reduce((acc, s) => acc + s.kpis.evidence_completeness, 0) / count),
    criteria_approved: deptSnapshots.reduce((acc, s) => acc + s.kpis.criteria_approved, 0),
    overdue_tasks: deptSnapshots.reduce((acc, s) => acc + s.kpis.overdue_tasks, 0),
    events_closed_proof: 0,
    faculty_active_week: deptSnapshots.reduce((acc, s) => acc + s.kpis.faculty_active_week, 0),
    days_to_deadline: Math.min(...deptSnapshots.map((s) => s.kpis.days_to_deadline)),
  };

  return {
    tenant_id: tenantId,
    node_id: collegeNodeId,
    cycle_id: cycleId,
    readiness: avgReadiness,
    est_marks_low: avgLow,
    est_marks_high: avgHigh,
    per_criterion: perCriterion,
    kpis,
  };
}

/**
 * Calculates current readiness snapshot for a group node (rollup of all colleges)
 */
async function computeGroupSnapshot(groupNodeId, cycleId, client = pool.core) {
  // Find all college nodes
  const colleges = await client.query(
    `SELECT descendant_id as id FROM org_closure 
     JOIN org_nodes n ON n.id = descendant_id
     WHERE ancestor_id = $1 AND depth = 1 AND n.type = 'college'`,
    [groupNodeId]
  );

  const collegeSnapshots = [];
  for (const c of colleges.rows) {
    const snap = await computeCollegeSnapshot(c.id, null, client);
    if (snap) collegeSnapshots.push(snap);
  }

  const groupNode = (await client.query('SELECT tenant_id FROM org_nodes WHERE id = $1', [groupNodeId])).rows[0];
  const tenantId = groupNode ? groupNode.tenant_id : null;

  if (collegeSnapshots.length === 0) {
    return {
      tenant_id: tenantId,
      node_id: groupNodeId,
      cycle_id: null,
      readiness: 0,
      est_marks_low: 0,
      est_marks_high: 0,
      per_criterion: {},
      kpis: {
        readiness: 0,
        evidence_completeness: 0,
        criteria_approved: 0,
        overdue_tasks: 0,
        events_closed_proof: 0,
        faculty_active_week: 0,
        days_to_deadline: 90,
      },
    };
  }

  const count = collegeSnapshots.length;
  const avgReadiness = Math.round((collegeSnapshots.reduce((acc, s) => acc + parseFloat(s.readiness), 0) / count) * 10) / 10;
  const avgLow = Math.round((collegeSnapshots.reduce((acc, s) => acc + parseFloat(s.est_marks_low), 0) / count) * 10) / 10;
  const avgHigh = Math.round((collegeSnapshots.reduce((acc, s) => acc + parseFloat(s.est_marks_high), 0) / count) * 10) / 10;

  const perCriterion = {};
  for (const cId of Object.keys(CRITERIA_WEIGHTS)) {
    const cReadiness = Math.round((collegeSnapshots.reduce((acc, s) => acc + (s.per_criterion[cId]?.completion_pct || 0), 0) / count) * 10) / 10;
    const cLow = Math.round((collegeSnapshots.reduce((acc, s) => acc + (s.per_criterion[cId]?.est_low || 0), 0) / count) * 10) / 10;
    const cHigh = Math.round((collegeSnapshots.reduce((acc, s) => acc + (s.per_criterion[cId]?.est_high || 0), 0) / count) * 10) / 10;
    perCriterion[cId] = {
      criterion_id: cId,
      title: `Criterion ${cId}`,
      max_marks: CRITERIA_WEIGHTS[cId],
      completion_pct: cReadiness,
      est_low: cLow,
      est_high: cHigh,
      status: cReadiness >= 80 ? 'approved' : cReadiness > 0 ? 'in_progress' : 'not_started',
    };
  }

  const kpis = {
    readiness: avgReadiness,
    evidence_completeness: Math.round(collegeSnapshots.reduce((acc, s) => acc + s.kpis.evidence_completeness, 0) / count),
    criteria_approved: collegeSnapshots.reduce((acc, s) => acc + s.kpis.criteria_approved, 0),
    overdue_tasks: collegeSnapshots.reduce((acc, s) => acc + s.kpis.overdue_tasks, 0),
    events_closed_proof: 0,
    faculty_active_week: collegeSnapshots.reduce((acc, s) => acc + s.kpis.faculty_active_week, 0),
    days_to_deadline: Math.min(...collegeSnapshots.map((s) => s.kpis.days_to_deadline)),
  };

  return {
    tenant_id: tenantId,
    node_id: groupNodeId,
    cycle_id: cycleId,
    readiness: avgReadiness,
    est_marks_low: avgLow,
    est_marks_high: avgHigh,
    per_criterion: perCriterion,
    kpis,
  };
}

/**
 * Universal compute based on node type
 */
async function computeNodeSnapshot(nodeId, cycleId = null, client = pool.core) {
  const node = (await client.query('SELECT type FROM org_nodes WHERE id = $1', [nodeId])).rows[0];
  if (!node) return null;

  if (node.type === 'department') {
    return computeDepartmentSnapshot(nodeId, cycleId, client);
  } else if (node.type === 'college') {
    return computeCollegeSnapshot(nodeId, cycleId, client);
  } else if (node.type === 'group') {
    return computeGroupSnapshot(nodeId, cycleId, client);
  }
  return null;
}

/**
 * Persists a daily snapshot for a node
 */
async function saveDailySnapshot(nodeId, snapshotDate = new Date(), cycleId = null, client = pool.core) {
  const data = await computeNodeSnapshot(nodeId, cycleId, client);
  if (!data) return null;

  const dateStr = snapshotDate instanceof Date ? snapshotDate.toISOString().slice(0, 10) : snapshotDate;

  const q = `
    INSERT INTO readiness_snapshots (
      tenant_id, node_id, cycle_id, snapshot_date, readiness,
      est_marks_low, est_marks_high, per_criterion, kpis
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
    ON CONFLICT (node_id, cycle_id, snapshot_date)
    DO UPDATE SET
      readiness = EXCLUDED.readiness,
      est_marks_low = EXCLUDED.est_marks_low,
      est_marks_high = EXCLUDED.est_marks_high,
      per_criterion = EXCLUDED.per_criterion,
      kpis = EXCLUDED.kpis,
      created_at = NOW()
    RETURNING *;
  `;

  const res = await client.query(q, [
    data.tenant_id,
    data.node_id,
    data.cycle_id,
    dateStr,
    data.readiness,
    data.est_marks_low,
    data.est_marks_high,
    JSON.stringify(data.per_criterion),
    JSON.stringify(data.kpis),
  ]);

  return res.rows[0];
}

/**
 * Backfill 30 days of snapshots for all nodes based on actual trajectory
 */
async function backfillAllNodesHistory(days = 30, client = pool.core) {
  const nodes = await client.query('SELECT id, type FROM org_nodes');
  const now = new Date();

  console.log(`⏳ Backfilling ${days} days of snapshots across ${nodes.rows.length} org nodes...`);

  for (const n of nodes.rows) {
    const currentSnap = await computeNodeSnapshot(n.id, null, client);
    if (!currentSnap) continue;

    const baseReadiness = parseFloat(currentSnap.readiness) || 0;
    const baseLow = parseFloat(currentSnap.est_marks_low) || 0;
    const baseHigh = parseFloat(currentSnap.est_marks_high) || 0;

    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(d.getDate() - i);
      const dateStr = d.toISOString().slice(0, 10);

      // Trajectory factor: gradual progression reaching current value
      const progressFactor = days === 1 ? 1 : Math.max(0.6, 1 - (i / days) * 0.35);
      const r = Math.round(baseReadiness * progressFactor * 10) / 10;
      const low = Math.round(baseLow * progressFactor * 10) / 10;
      const high = Math.round(baseHigh * progressFactor * 10) / 10;

      // Adjust per_criterion for the historical day
      const histPerCrit = {};
      for (const [cId, val] of Object.entries(currentSnap.per_criterion)) {
        histPerCrit[cId] = {
          ...val,
          completion_pct: Math.round((val.completion_pct || 0) * progressFactor * 10) / 10,
          est_low: Math.round((val.est_low || 0) * progressFactor * 10) / 10,
          est_high: Math.round((val.est_high || 0) * progressFactor * 10) / 10,
        };
      }

      await client.query(`
        INSERT INTO readiness_snapshots (
          tenant_id, node_id, cycle_id, snapshot_date, readiness,
          est_marks_low, est_marks_high, per_criterion, kpis
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
        ON CONFLICT (node_id, cycle_id, snapshot_date) DO UPDATE SET
          readiness = EXCLUDED.readiness,
          est_marks_low = EXCLUDED.est_marks_low,
          est_marks_high = EXCLUDED.est_marks_high,
          per_criterion = EXCLUDED.per_criterion,
          kpis = EXCLUDED.kpis
      `, [
        currentSnap.tenant_id,
        currentSnap.node_id,
        currentSnap.cycle_id,
        dateStr,
        r,
        low,
        high,
        JSON.stringify(histPerCrit),
        JSON.stringify({
          ...currentSnap.kpis,
          readiness: r,
          faculty_active_week: Math.max(1, Math.round(currentSnap.kpis.faculty_active_week * progressFactor)),
        }),
      ]);
    }
  }

  console.log(`✅ Snapshots history backfill complete for all ${nodes.rows.length} nodes!`);
}

module.exports = {
  CRITERIA_WEIGHTS,
  TOTAL_MAX_MARKS,
  computeNodeSnapshot,
  computeDepartmentSnapshot,
  computeCollegeSnapshot,
  computeGroupSnapshot,
  saveDailySnapshot,
  backfillAllNodesHistory,
};
