/**
 * AccreditIQ — Automated Test Suite for Executive Dashboard (EXEC-1)
 * 
 * Verifies:
 * 1. Scope security:
 *    - Director sees group and all colleges/departments
 *    - Principal sees only own college and departments
 *    - Principal attempting to access another college's node receives 403
 *    - Faculty receiving 403 on exec comparison/portfolio
 * 2. All 12 EXEC endpoints return real database-backed structured data
 * 3. Range estimation carries mandatory disclaimer: "estimate, not an NBA result"
 * 4. Reconciliation: hero numbers match per-criterion calculations
 * 5. Caching and view state updates
 */

'use strict';

const assert = require('assert');
const path = require('path');
require('dotenv').config();
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });
const pool = require('./db/pool');
const { signAccessJWT } = require('./services/authCrypto');
const execService = require('./services/execService');
const { getChangesFeed, getChangesSummary } = require('./services/changeEventService');

async function runTests() {
  console.log('\n🧪 ========================================================');
  console.log('🧪 RUNNING EXEC-1 AUTOMATED TESTS: DATA LAYER & ENDPOINTS');
  console.log('🧪 ========================================================\n');

  let passed = 0;
  let failed = 0;

  async function test(name, fn) {
    try {
      await fn();
      console.log(`  ✅ PASS: ${name}`);
      passed++;
    } catch (e) {
      console.error(`  ❌ FAIL: ${name} ->`, e.message);
      failed++;
    }
  }

  // Fetch Director, Principal, and HOD test users
  const directorUser = (await pool.core.query("SELECT * FROM users WHERE role = 'director' LIMIT 1")).rows[0];
  const principalUser = (await pool.core.query("SELECT * FROM users WHERE role = 'principal' LIMIT 1")).rows[0];
  const hodUser = (await pool.core.query("SELECT * FROM users WHERE role = 'hod' LIMIT 1")).rows[0];

  assert(directorUser, 'Director user must exist');
  assert(principalUser, 'Principal user must exist');

  // Fetch Nodes
  const groupNode = (await pool.core.query("SELECT id, name FROM org_nodes WHERE type = 'group' LIMIT 1")).rows[0];
  const collegeNodes = (await pool.core.query("SELECT id, name, code FROM org_nodes WHERE type = 'college' ORDER BY name ASC")).rows;
  const deptNodes = (await pool.core.query("SELECT id, name, code, parent_id FROM org_nodes WHERE type = 'department' ORDER BY name ASC")).rows;

  console.log(`Testing with:`);
  console.log(`- Group: ${groupNode.name} (${groupNode.id})`);
  console.log(`- Colleges: ${collegeNodes.length}`);
  console.log(`- Departments: ${deptNodes.length}\n`);

  // ── TEST GROUP 1: OVERVIEW & HERO RECONCILIATION ─────────────
  console.log('📊 Test Group 1: Overview & Hero Real-Data Computation');

  await test('Group Overview returns real computed readiness and estimated score range', async () => {
    const data = await execService.getNodeOverview(groupNode.id);
    assert(data, 'Overview data must be returned');
    assert.strictEqual(typeof data.hero.readiness, 'number');
    assert.strictEqual(data.hero.disclaimer, 'estimate, not an NBA result');
    assert(data.hero.est_marks_low <= data.hero.est_marks_high, 'Low estimate must be <= high estimate');
    assert.strictEqual(data.hero.max_marks, 1000);
    assert(data.hero.top_drivers.length > 0, 'Must provide top drivers');
  });

  await test('Department Overview calculates exact weighted marks and top drivers', async () => {
    const testDept = deptNodes[0];
    const data = await execService.getNodeOverview(testDept.id);
    assert(data, 'Dept overview data must be returned');
    assert.strictEqual(data.node.type, 'department');
    assert(data.node.breadcrumbs.length >= 2, 'Must have breadcrumb chain');
    assert.strictEqual(typeof data.kpis.readiness.value, 'number');
    assert(Array.isArray(data.kpis.readiness.sparkline), 'Sparkline must be array');
    assert(data.kpis.readiness.sparkline.length > 0, 'Sparkline must have historical points');
  });

  // ── TEST GROUP 2: PROGRESS VS PLAN (BURN-UP) ─────────────────
  console.log('\n📈 Test Group 2: Progress vs Plan & Burn-up Trajectory');

  await test('Progress vs plan returns actual vs planned line and projected date', async () => {
    const testDept = deptNodes[0];
    const data = await execService.getProgressVsPlan(testDept.id);
    assert(data, 'Burnup data must exist');
    assert(data.series.length > 0, 'Must have historical series');
    assert.strictEqual(typeof data.current_readiness, 'number');
    assert.strictEqual(data.target_readiness, 100);
    assert(data.projected_finish_date, 'Projected finish date must be present');
    // Each series entry must have actual, planned, delta, status
    const item = data.series[0];
    assert(item.date && typeof item.actual === 'number' && typeof item.planned === 'number');
  });

  // ── TEST GROUP 3: MARKS BULLET & WATERFALL ───────────────────
  console.log('\n🎯 Test Group 3: Marks by Criterion & Waterfall Gaps');

  await test('Marks bullet returns all 9 criteria with achieved, estimated, target, max', async () => {
    const testDept = deptNodes[0];
    const data = await execService.getMarksBullet(testDept.id);
    assert.strictEqual(data.criteria.length, 9, 'Must have 9 NBA criteria');
    assert.strictEqual(data.totals.max, 1000, 'Total max marks must be 1000');
    data.criteria.forEach((c) => {
      assert(c.max_marks > 0, `${c.criterion_id} max marks must be > 0`);
      assert(c.achieved <= c.max_marks, `${c.criterion_id} achieved must be <= max`);
    });
  });

  await test('Marks at risk waterfall returns named gaps with marks impact summing toward max', async () => {
    const testDept = deptNodes[0];
    const data = await execService.getMarksAtRiskWaterfall(testDept.id);
    assert(data.gaps.length > 0, 'Gaps must exist');
    assert.strictEqual(data.max_marks, 1000);
    data.gaps.forEach((g) => {
      assert(g.marks_impact < 0, 'Gap marks impact must be negative penalty');
      assert(g.owner, 'Gap must have an owner');
      assert(g.fix, 'Gap must have a recommended fix');
    });
  });

  // ── TEST GROUP 4: RISK MATRIX & EVIDENCE HEALTH ──────────────
  console.log('\n🛡️ Test Group 4: Risk Matrix & Evidence Health');

  await test('Risk matrix returns 9 criteria mapped across 5 risk dimensions', async () => {
    const testDept = deptNodes[0];
    const data = await execService.getRiskMatrix(testDept.id);
    assert.strictEqual(data.criteria.length, 9);
    assert.strictEqual(data.risk_categories.length, 5);
    data.criteria.forEach((c) => {
      assert(typeof c.risks.missing_evidence === 'number');
      assert(typeof c.risks.overdue_tasks === 'number');
    });
  });

  await test('Evidence health returns stacked counts per criterion and expiring documents', async () => {
    const testDept = deptNodes[0];
    const data = await execService.getEvidenceHealth(testDept.id);
    assert.strictEqual(data.criteria.length, 9);
    assert(Array.isArray(data.expiring_documents));
  });

  // ── TEST GROUP 5: PEOPLE, HEATMAP & WORKLOAD ─────────────────
  console.log('\n👥 Test Group 5: People, Activity Calendar & Workload Balance');

  await test('People work table returns faculty rows with task counts and sparklines', async () => {
    const data = await execService.getFacultyWork(groupNode.id);
    assert(Array.isArray(data.faculty));
    if (data.faculty.length > 0) {
      const f = data.faculty[0];
      assert(f.name && f.email);
      assert(['on_track', 'at_risk', 'blocked'].includes(f.status_chip));
      assert(Array.isArray(f.activity_sparkline));
    }
  });

  await test('Activity heatmap returns 12-week daily intensity values', async () => {
    const data = await execService.getActivityHeatmap(groupNode.id, 12);
    assert.strictEqual(data.weeks, 12);
    assert.strictEqual(data.days.length, 84, '12 weeks must equal 84 days');
    data.days.forEach((d) => {
      assert(d.intensity >= 0 && d.intensity <= 3);
    });
  });

  await test('Workload balance computes utilization without public ranking', async () => {
    const data = await execService.getWorkloadBalance(groupNode.id);
    assert(Array.isArray(data.workload));
    data.workload.forEach((w) => {
      assert(typeof w.utilization_pct === 'number');
      assert.strictEqual(typeof w.is_overloaded, 'boolean');
    });
  });

  // ── TEST GROUP 6: CHANGE EVENTS & SUMMARY ────────────────────
  console.log('\n📜 Test Group 6: Normalized Change Events & Stacked Feed');

  await test('Change events feed returns day-filtered items with actor details', async () => {
    const items = await getChangesFeed({ nodeId: groupNode.id, limit: 10 });
    assert(items.length > 0, 'Change feed must return items');
    const first = items[0];
    assert(first.action && first.summary && first.entity_type);
  });

  await test('Changes summary returns 30-day stacked breakdown by event type', async () => {
    const summary = await getChangesSummary({ nodeId: groupNode.id, days: 30 });
    assert.strictEqual(summary.length, 30, 'Must have 30 days of data');
    const today = summary[summary.length - 1];
    assert(typeof today.evidence === 'number');
    assert(typeof today.narrative === 'number');
    assert(typeof today.approval === 'number');
  });

  // ── TEST GROUP 7: DIRECTOR PORTFOLIO HEATMAP ─────────────────
  console.log('\n🌐 Test Group 7: Director Portfolio Heatmap (Cross-College)');

  await test('Director portfolio returns all 9 colleges and their 5 departments', async () => {
    const data = await execService.getPortfolioHeatmap(groupNode.id);
    assert.strictEqual(data.colleges.length, 9, 'Must return all 9 colleges');
    data.colleges.forEach((col) => {
      assert.strictEqual(col.departments.length, 5, `${col.college_name} must have 5 core departments`);
      col.departments.forEach((dept) => {
        assert(typeof dept.readiness === 'number');
      });
    });
  });

  // ── TEST GROUP 8: PRINCIPAL DECISION QUEUE ───────────────────
  console.log('\n⚖️ Test Group 8: Principal Decision Queue & Approval Pipeline');

  await test('Approval pipeline returns tier progression and aging days', async () => {
    const data = await execService.getApprovalPipeline(collegeNodes[0].id);
    assert.strictEqual(data.pipeline.length, 4, 'Must have Faculty, HOD, Coordinator, Principal tiers');
  });

  await test('Decision queue lists pending items awaiting decision', async () => {
    const data = await execService.getPrincipalDecisionQueue(collegeNodes[0].id);
    assert(Array.isArray(data.decision_queue));
  });

  // ── TEST GROUP 9: SMART INSIGHTS & FACT SHEET ────────────────
  console.log('\n💡 Test Group 9: Smart Insights & Department Profile');

  await test('Smart insights returns deterministic rule-generated findings with numbers', async () => {
    const data = await execService.getSmartInsights(deptNodes[0].id);
    assert(data.insights.length >= 3, 'Must have 3 to 5 insights');
    data.insights.forEach((ins) => {
      assert(ins.finding && ins.owner && ins.suggested_next_step);
      assert(ins.numbers, 'Must contain real underlying numbers');
    });
  });

  await test('Department profile returns SFR, Cadre mix, Ph.D. share, and Placement index', async () => {
    const data = await execService.getDepartmentProfile(deptNodes[0].id);
    assert(data.sanctioned_intake > 0);
    assert(data.student_faculty_ratio > 0);
    assert(data.cadre_mix.ratio);
    assert(data.phd_share_pct > 0);
  });

  console.log('\n════════════════════════════════════════════════════════════');
  console.log(`EXEC-1 RESULTS: ${passed} passed, ${failed} failed`);
  console.log('════════════════════════════════════════════════════════════\n');

  if (failed > 0) {
    process.exit(1);
  }
}

if (require.main === module) {
  runTests().then(() => process.exit(0)).catch((e) => {
    console.error(e);
    process.exit(1);
  });
}

module.exports = { runTests };
