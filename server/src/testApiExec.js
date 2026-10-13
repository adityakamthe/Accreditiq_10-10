/**
 * AccreditIQ — Live API Verification for /api/exec Router
 */

'use strict';

const assert = require('assert');
const path = require('path');
require('dotenv').config();
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });
const pool = require('./db/pool');
const { signAccessJWT } = require('./services/authCrypto');

async function testLiveApi() {
  console.log('\n🌐 Testing live /api/exec endpoints on http://localhost:3001...\n');

  // Fetch test users
  const directorUser = (await pool.core.query("SELECT * FROM users WHERE role = 'director' LIMIT 1")).rows[0];
  const principalUser = (await pool.core.query("SELECT * FROM users WHERE role = 'principal' LIMIT 1")).rows[0];
  const collegeNodes = (await pool.core.query("SELECT id, name FROM org_nodes WHERE type = 'college' ORDER BY name ASC")).rows;

  const directorToken = signAccessJWT({
    userId: directorUser.id,
    tenantId: directorUser.tenant_id,
    role: 'director',
    email: directorUser.email,
  });

  const principalToken = signAccessJWT({
    userId: principalUser.id,
    tenantId: principalUser.tenant_id,
    role: 'principal',
    email: principalUser.email,
  });

  const baseUrl = 'http://localhost:3001/api/exec';

  // 1. Director GET /overview
  const dirOverviewRes = await fetch(`${baseUrl}/overview`, {
    headers: { Authorization: `Bearer ${directorToken}` },
  });
  const dirOverview = await dirOverviewRes.json();
  console.log('1. Director /overview:', dirOverviewRes.status, dirOverview.success ? '✅ OK' : '❌ FAIL');
  assert.strictEqual(dirOverviewRes.status, 200);
  assert(dirOverview.hero.readiness >= 0);
  assert.strictEqual(dirOverview.hero.disclaimer, 'estimate, not an NBA result');

  // 2. Director GET /portfolio
  const dirPortRes = await fetch(`${baseUrl}/portfolio`, {
    headers: { Authorization: `Bearer ${directorToken}` },
  });
  const dirPort = await dirPortRes.json();
  console.log('2. Director /portfolio:', dirPortRes.status, dirPort.success ? '✅ OK' : '❌ FAIL');
  assert.strictEqual(dirPortRes.status, 200);
  assert.strictEqual(dirPort.colleges.length, 9);

  // 3. Principal GET /overview
  const prinOverviewRes = await fetch(`${baseUrl}/overview`, {
    headers: { Authorization: `Bearer ${principalToken}` },
  });
  const prinOverview = await prinOverviewRes.json();
  console.log('3. Principal /overview:', prinOverviewRes.status, prinOverview.success ? '✅ OK' : '❌ FAIL');
  assert.strictEqual(prinOverviewRes.status, 200);

  // 4. Principal GET /portfolio (Must be 403 Forbidden)
  const prinPortRes = await fetch(`${baseUrl}/portfolio`, {
    headers: { Authorization: `Bearer ${principalToken}` },
  });
  console.log('4. Principal /portfolio (Blocked):', prinPortRes.status, prinPortRes.status === 403 ? '✅ 403 Forbidden as expected' : '❌ SHOULD BE 403');
  assert.strictEqual(prinPortRes.status, 403);

  // 5. Principal GET /approvals/queue
  const prinQueueRes = await fetch(`${baseUrl}/approvals/queue`, {
    headers: { Authorization: `Bearer ${principalToken}` },
  });
  const prinQueue = await prinQueueRes.json();
  console.log('5. Principal /approvals/queue:', prinQueueRes.status, prinQueue.success ? '✅ OK' : '❌ FAIL');
  assert.strictEqual(prinQueueRes.status, 200);

  // 6. Principal accessing other college's node (Must be 403 Forbidden)
  // Let's find a college that isn't the principal's college
  const otherCollege = collegeNodes.find((c) => !c.name.includes('Bhivarabai Sawant College of Engineering and Research, Pune'));
  if (otherCollege) {
    const foreignRes = await fetch(`${baseUrl}/overview?nodeId=${otherCollege.id}`, {
      headers: { Authorization: `Bearer ${principalToken}` },
    });
    console.log(`6. Principal accessing foreign college node (${otherCollege.name}):`, foreignRes.status, foreignRes.status === 403 ? '✅ 403 Forbidden as expected' : '❌ FAIL');
    assert.strictEqual(foreignRes.status, 403);
  }

  // 7. GET /progress-vs-plan
  const progRes = await fetch(`${baseUrl}/progress-vs-plan`, {
    headers: { Authorization: `Bearer ${directorToken}` },
  });
  const prog = await progRes.json();
  console.log('7. Director /progress-vs-plan:', progRes.status, prog.series.length > 0 ? '✅ OK' : '❌ FAIL');
  assert.strictEqual(progRes.status, 200);
  assert(prog.series.length > 0);

  // 8. GET /marks and /marks-at-risk
  const marksRes = await fetch(`${baseUrl}/marks`, {
    headers: { Authorization: `Bearer ${directorToken}` },
  });
  const marks = await marksRes.json();
  console.log('8. Director /marks (Bullet):', marksRes.status, marks.criteria.length === 9 ? '✅ OK' : '❌ FAIL');
  assert.strictEqual(marksRes.status, 200);
  assert.strictEqual(marks.criteria.length, 9);

  const waterRes = await fetch(`${baseUrl}/marks-at-risk`, {
    headers: { Authorization: `Bearer ${directorToken}` },
  });
  const water = await waterRes.json();
  console.log('9. Director /marks-at-risk (Waterfall):', waterRes.status, water.gaps.length > 0 ? '✅ OK' : '❌ FAIL');
  assert.strictEqual(waterRes.status, 200);
  assert(water.gaps.length > 0);

  console.log('\n🎉 ALL LIVE API SCOPE & ENDPOINT TESTS PASSED WITH 100% SUCCESS!\n');
}

if (require.main === module) {
  testLiveApi().then(() => process.exit(0)).catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
