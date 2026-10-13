/**
 * AccreditIQ — Change Events & Audit Feed Service
 * 
 * Manages normalized change events for the Executive Dashboard:
 * - Logs evidence added, narrative edited, approval, return, task closed, event closed with proof
 * - Returns day-grouped changes feed with filters (person, criterion, type, since)
 * - Computes stacked column bar summary per day for widget E
 */

'use strict';

const pool = require('../db/pool');

/**
 * Records a change event
 */
async function recordChangeEvent({
  tenantId,
  nodeId,
  actorId,
  entityType,
  entityId,
  criterionId = null,
  action,
  summary,
  delta = {},
  at = new Date(),
}, client = pool.core) {
  const q = `
    INSERT INTO change_events (
      tenant_id, node_id, actor_id, entity_type, entity_id,
      criterion_id, action, summary, delta, at
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
    RETURNING *;
  `;

  const res = await client.query(q, [
    tenantId,
    nodeId,
    actorId,
    entityType,
    entityId,
    criterionId,
    action,
    summary,
    JSON.stringify(delta),
    at,
  ]);
  return res.rows[0];
}

/**
 * Fetches change feed items filtered by node, type, person, criterion, since
 */
async function getChangesFeed({
  nodeId,
  since = null,
  type = null,
  personId = null,
  criterionId = null,
  limit = 50,
  cursor = null,
}, client = pool.core) {
  // If nodeId is college or group, expand to all descendant nodes
  const nodeClosure = await client.query(
    `SELECT descendant_id FROM org_closure WHERE ancestor_id = $1`,
    [nodeId]
  );
  const nodeIds = nodeClosure.rows.length > 0 
    ? nodeClosure.rows.map((r) => r.descendant_id) 
    : [nodeId];

  const params = [nodeIds];
  let pIdx = 2;

  let query = `
    SELECT ce.id, ce.tenant_id, ce.node_id, ce.actor_id, ce.entity_type,
           ce.entity_id, ce.criterion_id, ce.action, ce.summary, ce.delta,
           ce.at, u.name as actor_name, u.email as actor_email, u.role as actor_role,
           n.name as node_name, n.code as node_code
    FROM change_events ce
    LEFT JOIN users u ON u.id = ce.actor_id
    LEFT JOIN org_nodes n ON n.id = ce.node_id
    WHERE ce.node_id = ANY($1)
  `;

  if (since) {
    query += ` AND ce.at >= $${pIdx++}`;
    params.push(new Date(since));
  }
  if (type) {
    query += ` AND ce.entity_type = $${pIdx++}`;
    params.push(type);
  }
  if (personId) {
    query += ` AND ce.actor_id = $${pIdx++}`;
    params.push(personId);
  }
  if (criterionId) {
    query += ` AND ce.criterion_id = $${pIdx++}`;
    params.push(criterionId);
  }
  if (cursor) {
    query += ` AND ce.at < $${pIdx++}`;
    params.push(new Date(cursor));
  }

  query += ` ORDER BY ce.at DESC LIMIT $${pIdx++}`;
  params.push(limit);

  const res = await client.query(query, params);
  return res.rows;
}

/**
 * Aggregates daily activity by type for stacked column chart (Widget E2)
 */
async function getChangesSummary({
  nodeId,
  days = 30,
}, client = pool.core) {
  const nodeClosure = await client.query(
    `SELECT descendant_id FROM org_closure WHERE ancestor_id = $1`,
    [nodeId]
  );
  const nodeIds = nodeClosure.rows.length > 0 
    ? nodeClosure.rows.map((r) => r.descendant_id) 
    : [nodeId];

  const q = `
    SELECT 
      DATE(ce.at) as event_date,
      COUNT(CASE WHEN ce.entity_type = 'evidence' THEN 1 END) as evidence_count,
      COUNT(CASE WHEN ce.entity_type = 'narrative' THEN 1 END) as narrative_count,
      COUNT(CASE WHEN ce.entity_type = 'approval' THEN 1 END) as approval_count,
      COUNT(CASE WHEN ce.entity_type = 'return' THEN 1 END) as return_count,
      COUNT(CASE WHEN ce.entity_type = 'task' THEN 1 END) as task_count,
      COUNT(CASE WHEN ce.entity_type = 'event' THEN 1 END) as event_count,
      COUNT(*) as total_count
    FROM change_events ce
    WHERE ce.node_id = ANY($1)
      AND ce.at >= CURRENT_DATE - ($2 || ' days')::interval
    GROUP BY DATE(ce.at)
    ORDER BY DATE(ce.at) ASC
  `;

  const res = await client.query(q, [nodeIds, days]);
  
  // Create complete date range (fill missing days with 0)
  const results = [];
  const now = new Date();
  const dateMap = new Map();
  for (const r of res.rows) {
    const dStr = new Date(r.event_date).toISOString().slice(0, 10);
    dateMap.set(dStr, {
      date: dStr,
      evidence: parseInt(r.evidence_count) || 0,
      narrative: parseInt(r.narrative_count) || 0,
      approval: parseInt(r.approval_count) || 0,
      return: parseInt(r.return_count) || 0,
      task: parseInt(r.task_count) || 0,
      event: parseInt(r.event_count) || 0,
      total: parseInt(r.total_count) || 0,
    });
  }

  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    const dStr = d.toISOString().slice(0, 10);
    if (dateMap.has(dStr)) {
      results.push(dateMap.get(dStr));
    } else {
      results.push({
        date: dStr,
        evidence: 0,
        narrative: 0,
        approval: 0,
        return: 0,
        task: 0,
        event: 0,
        total: 0,
      });
    }
  }

  return results;
}

/**
 * Seeds initial realistic change events for test/demo departments if empty
 */
async function seedInitialChangeEvents(client = pool.core) {
  const countRes = await client.query('SELECT COUNT(*) FROM change_events');
  if (parseInt(countRes.rows[0].count) > 20) {
    console.log('✅ Change events table already has sufficient data.');
    return;
  }

  console.log('🌱 Seeding initial change events across departments...');
  const usersRes = await client.query('SELECT id, name, tenant_id FROM users');
  const deptsRes = await client.query("SELECT id, name, code, tenant_id FROM org_nodes WHERE type = 'department'");

  if (usersRes.rows.length === 0 || deptsRes.rows.length === 0) return;

  const actor = usersRes.rows[0];
  const sampleEvents = [
    { type: 'evidence', criterion: 'C1', action: 'EVIDENCE_UPLOADED', summary: 'Uploaded Vision & Mission Stakeholder Survey 2024.pdf', delta: { pages: 12, sha: 'verified' } },
    { type: 'narrative', criterion: 'C2', action: 'NARRATIVE_UPDATED', summary: 'Refined PEO-PO Mapping matrix narrative', delta: { words_added: 145 } },
    { type: 'approval', criterion: 'C1', action: 'CRITERION_APPROVED', summary: 'HOD approved Criterion 1 Vision, Mission & PEOs', delta: { tier: 'HOD', status: 'approved' } },
    { type: 'task', criterion: 'C3', action: 'TASK_COMPLETED', summary: 'Completed Course File Audit for Semester V courses', delta: { status: 'Complete' } },
    { type: 'evidence', criterion: 'C4', action: 'EVIDENCE_UPLOADED', summary: 'Added Student Placement Records AY 2023-24 with Offer Letters', delta: { size_mb: 4.2 } },
    { type: 'narrative', criterion: 'C5', action: 'NARRATIVE_UPDATED', summary: 'Updated Faculty Cadre Ratio justification and Ph.D. share calculation', delta: { words_added: 210 } },
    { type: 'task', criterion: 'C6', action: 'TASK_COMPLETED', summary: 'Finalized Laboratory Equipment Maintenance Log 2024', delta: { status: 'Complete' } },
    { type: 'return', criterion: 'C7', action: 'CRITERION_RETURNED', summary: 'Coordinator returned C7 Continuous Improvement for ATR evidence update', delta: { tier: 'Coordinator', comment: 'Needs Action Taken Report from DAB meeting' } },
  ];

  const now = new Date();
  for (const dept of deptsRes.rows) {
    // Generate 4-8 events spread over the last 14 days
    const numEvents = 5;
    for (let i = 0; i < numEvents; i++) {
      const template = sampleEvents[i % sampleEvents.length];
      const eventDate = new Date(now);
      eventDate.setDate(eventDate.getDate() - (i * 2 + 1));

      await client.query(`
        INSERT INTO change_events (
          tenant_id, node_id, actor_id, entity_type, entity_id,
          criterion_id, action, summary, delta, at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
      `, [
        dept.tenant_id,
        dept.id,
        actor.id,
        template.type,
        `EVT-${dept.code}-${i + 1}`,
        template.criterion,
        template.action,
        `[${dept.name}] ${template.summary}`,
        JSON.stringify(template.delta),
        eventDate,
      ]);
    }
  }

  console.log('✅ Initial change events seeded successfully!');
}

module.exports = {
  recordChangeEvent,
  getChangesFeed,
  getChangesSummary,
  seedInitialChangeEvents,
};
