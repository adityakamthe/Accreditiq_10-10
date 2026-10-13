/**
 * Dashboard Service — computes aggregated metrics from DB
 * Falls back to mock data when DB is unavailable (dev mode)
 */
const pool = require('../db/pool');

// ─── Overall readiness summary ────────────────────────────────────────────────
async function getDashboardSummary(cycleId) {
  try {
    let resolvedCycleId = cycleId;
    if (!resolvedCycleId || resolvedCycleId === 'mock' || !/^[0-9a-fA-F-]{36}$/.test(resolvedCycleId)) {
      const cycRes = await pool.core.query('SELECT id FROM sar_cycles ORDER BY academic_year DESC LIMIT 1');
      if (cycRes.rows.length > 0) {
        resolvedCycleId = cycRes.rows[0].id;
      }
    }

    const { rows } = await pool.core.query(`
      SELECT
        cr.criterion_id,
        cr.scored_marks,
        cr.completion_pct,
        cr.status,
        c.max_marks,
        c.title
      FROM criterion_responses cr
      JOIN criteria c ON c.id = cr.criterion_id
      WHERE cr.sar_cycle_id = $1
      ORDER BY cr.criterion_id
    `, [resolvedCycleId]);

    if (!rows || rows.length === 0) {
      return {
        overall: 0,
        estimatedMarks: 0,
        totalMarks: 1000,
        criteria: [],
      };
    }

    // Get live evidence counts from aiq_evidence
    let evCounts = {};
    try {
      const evRes = await pool.evidence.query(`
        SELECT criterion_id, count(*)::int AS count
        FROM evidence_links
        GROUP BY criterion_id
      `);
      evCounts = Object.fromEntries(evRes.rows.map(r => [r.criterion_id, r.count]));
    } catch (e) {
      console.warn('Could not query evidence_links:', e.message);
    }

    const enrichedCriteria = rows.map(r => ({
      ...r,
      evidence_count: evCounts[r.criterion_id] || 0,
      total_docs: evCounts[r.criterion_id] || 0,
    }));

    const totalMarks = enrichedCriteria.reduce((s, r) => s + parseInt(r.max_marks || 0), 0);
    const scoredMarks = enrichedCriteria.reduce((s, r) => s + parseFloat(r.scored_marks || 0), 0);
    const overallPct = totalMarks > 0 ? Math.round((scoredMarks / totalMarks) * 100) : 0;

    return {
      overall: overallPct,
      estimatedMarks: scoredMarks,
      totalMarks: totalMarks || 1000,
      criteria: enrichedCriteria,
    };
  } catch (err) {
    console.error('getDashboardSummary error:', err.message);
    return {
      overall: 0,
      estimatedMarks: 0,
      totalMarks: 1000,
      criteria: [],
    };
  }
}

// ─── Gaps ─────────────────────────────────────────────────────────────────────
async function getGaps(cycleId) {
  try {
    let resolvedCycleId = cycleId;
    if (!resolvedCycleId || !/^[0-9a-fA-F-]{36}$/.test(resolvedCycleId)) {
      const cycRes = await pool.core.query('SELECT id FROM sar_cycles ORDER BY academic_year DESC LIMIT 1');
      if (cycRes.rows.length > 0) {
        resolvedCycleId = cycRes.rows[0].id;
      }
    }
    if (!resolvedCycleId) return [];

    const { rows } = await pool.core.query(`
      SELECT 
        cr.criterion_id,
        cr.status,
        cr.completion_pct,
        c.title,
        c.max_marks
      FROM criterion_responses cr
      JOIN criteria c ON c.id = cr.criterion_id
      WHERE cr.sar_cycle_id = $1 AND cr.completion_pct < 100
      ORDER BY cr.criterion_id
    `, [resolvedCycleId]);

    return (rows || []).map((r, idx) => ({
      id: `gap-${idx + 1}`,
      description: `Criterion ${r.criterion_id} (${r.title}) completion is at ${r.completion_pct}%.`,
      criterionId: r.criterion_id,
      severity: r.completion_pct < 40 ? 'Critical' : r.completion_pct < 70 ? 'Major' : 'Minor',
      marksImpact: Math.round(((100 - parseFloat(r.completion_pct || 0)) / 100) * parseInt(r.max_marks || 0)),
      suggestedFix: `Review requirements and attach necessary evidence for ${r.criterion_id}.`,
      resolved: false,
    }));
  } catch (err) {
    console.error('getGaps error:', err.message);
    return [];
  }
}

// ─── Tasks ────────────────────────────────────────────────────────────────────
async function getTasks(cycleId, userId = null) {
  try {
    let resolvedCycleId = cycleId;
    if (!resolvedCycleId || !/^[0-9a-fA-F-]{36}$/.test(resolvedCycleId)) {
      const cycRes = await pool.core.query('SELECT id FROM sar_cycles ORDER BY academic_year DESC LIMIT 1');
      if (cycRes.rows.length > 0) {
        resolvedCycleId = cycRes.rows[0].id;
      }
    }
    if (!resolvedCycleId) return [];

    const params = [resolvedCycleId];
    let query = `
      SELECT t.*, u.name AS assignee_name, c.title AS criterion_title
      FROM tasks t
      LEFT JOIN users u ON u.id = t.assigned_to
      LEFT JOIN criteria c ON c.id = t.criterion_id
      WHERE t.sar_cycle_id = $1
    `;
    if (userId) { query += ' AND t.assigned_to = $2'; params.push(userId); }
    query += ' ORDER BY t.due_date ASC';

    const { rows } = await pool.core.query(query, params);
    return rows || [];
  } catch (err) {
    console.error('getTasks error:', err.message);
    return [];
  }
}

// ─── Activity feed ────────────────────────────────────────────────────────────
async function getActivity(limit = 20, offset = 0) {
  try {
    const { rows } = await pool.ops.query(`
      SELECT 
        id,
        actor_id AS actor_user_id,
        action,
        entity,
        payload,
        created_at
      FROM activity_log
      ORDER BY created_at DESC
      LIMIT $1 OFFSET $2
    `, [limit, offset]);
    return rows || [];
  } catch (err) {
    console.error('getActivity error:', err.message);
    return [];
  }
}

// ─── AI readiness ─────────────────────────────────────────────────────────────
async function getAIReadiness(cycleId) {
  const summary = await getDashboardSummary(cycleId);
  const score = summary.overall || 0;

  if (!summary.criteria || summary.criteria.length === 0) {
    return {
      score: 0,
      riskLevel: 'Not Started',
      strongestCriterion: 'None',
      weakestCriterion: 'None',
      gaps: [],
      suggestions: [],
      insights: [],
    };
  }

  const riskLevel = score >= 80 ? 'Low' : score >= 60 ? 'Medium' : score >= 40 ? 'High' : 'Critical';

  const lowCriteria = summary.criteria.filter(c => parseFloat(c.completion_pct || 0) < 50);
  const gaps = lowCriteria.map(c => `Criterion ${c.criterion_id} completion is below 50% (${c.completion_pct}%).`);
  const suggestions = lowCriteria.map(c => `Focus on evidence collection and narrative drafting for ${c.criterion_id} (${c.title}).`);

  const insights = lowCriteria.slice(0, 3).map((c, idx) => ({
    id: `ins-${idx + 1}`,
    type: 'risk',
    criterionId: c.criterion_id,
    text: `Criterion ${c.criterion_id} scored marks are currently ${c.scored_marks}/${c.max_marks}. Evidence attachments required.`,
    confidenceScore: 0.95,
    sourceRefs: [c.criterion_id],
  }));

  return {
    score,
    riskLevel,
    strongestCriterion: summary.criteria.reduce((max, c) => parseFloat(c.completion_pct || 0) > parseFloat(max.completion_pct || 0) ? c : max, summary.criteria[0])?.title || 'None',
    weakestCriterion: summary.criteria.reduce((min, c) => parseFloat(c.completion_pct || 0) < parseFloat(min.completion_pct || 0) ? c : min, summary.criteria[0])?.title || 'None',
    gaps,
    suggestions,
    insights,
  };
}

module.exports = { getDashboardSummary, getGaps, getTasks, getActivity, getAIReadiness };
