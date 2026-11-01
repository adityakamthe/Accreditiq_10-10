/**
 * AccreditIQ Connect — REST API Automated Test Suite
 */

'use strict';

const pool = require('./db/pool');
const { signAccessJWT } = require('./services/authCrypto');
const http = require('http');

async function runTests() {
  console.log('\n📡 Running AccreditIQ Connect REST API Integration Tests...\n');

  // 1. Fetch Director and ensure Faculty user exists
  const usersRes = await pool.core.query(`
    SELECT id, email, role, name, tenant_id FROM users 
    WHERE role IN ('director', 'Director')
  `);

  let director = usersRes.rows[0];

  // Ensure faculty user exists
  let facRes = await pool.core.query(`
    SELECT id, email, role, name, tenant_id FROM users WHERE role = 'faculty' LIMIT 1
  `);
  let faculty = facRes.rows[0];

  if (!faculty && director) {
    const dept = (await pool.core.query(`SELECT id FROM departments WHERE tenant_id = $1 LIMIT 1`, [director.tenant_id])).rows[0];
    const ins = await pool.core.query(`
      INSERT INTO users (tenant_id, email, password_hash, name, role, login_id, department_id)
      VALUES ($1, 'faculty.demo@bscoe.edu.in', 'hash', 'Prof. A. K. Sharma', 'faculty', 'faculty.demo', $2)
      RETURNING id, email, role, name, tenant_id
    `, [director.tenant_id, dept ? dept.id : null]);
    faculty = ins.rows[0];
  }

  if (!director || !faculty) {
    console.error('Director or faculty user missing from test db');
    process.exit(1);
  }

  // Generate tokens
  const dirToken = signAccessJWT({
    userId: director.id,
    email: director.email,
    role: director.role.toLowerCase(),
    tenantId: director.tenant_id,
    name: director.name,
  });

  const facToken = signAccessJWT({
    userId: faculty.id,
    email: faculty.email,
    role: faculty.role.toLowerCase(),
    tenantId: faculty.tenant_id,
    name: faculty.name,
  });

  let passed = 0;
  let failed = 0;

  // Check if server is running on port 3001, otherwise spin up ephemeral express server
  let testPort = 3001;
  let ephemeralServer = null;

  const isServerRunning = await new Promise((resolve) => {
    const probe = http.get('http://127.0.0.1:3001/api/connect/ticket', (res) => resolve(res.statusCode < 500));
    probe.on('error', () => resolve(false));
  });

  if (!isServerRunning) {
    const express = require('express');
    const app = express();
    app.use(express.json());
    const connectExport = require('./routes/connect');
    app.use('/api/connect', connectExport.router || connectExport);
    ephemeralServer = http.createServer(app);
    await new Promise((resolve) => ephemeralServer.listen(0, resolve));
    testPort = ephemeralServer.address().port;
  }

  function assert(cond, name) {
    if (cond) {
      passed++;
      console.log(`  ✓ ${name}`);
    } else {
      failed++;
      console.error(`  ✗ FAILED: ${name}`);
    }
  }

  async function apiRequest(method, path, body = null, token = dirToken) {
    return new Promise((resolve, reject) => {
      const data = body ? JSON.stringify(body) : null;
      const options = {
        hostname: '127.0.0.1',
        port: testPort,
        path,
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
          ...(data ? { 'Content-Length': Buffer.byteLength(data) } : {}),
        },
      };

      const req = http.request(options, (res) => {
        let respBody = '';
        res.on('data', (chunk) => (respBody += chunk));
        res.on('end', () => {
          try {
            resolve({ status: res.statusCode, data: JSON.parse(respBody) });
          } catch {
            resolve({ status: res.statusCode, data: respBody });
          }
        });
      });

      req.on('error', reject);
      if (data) req.write(data);
      req.end();
    });
  }

  // Test 1: Ticket Generation
  const ticketRes = await apiRequest('GET', '/api/connect/ticket', null, dirToken);
  assert(ticketRes.status === 200 && ticketRes.data.ticket, 'GET /api/connect/ticket generates 60s ticket');

  // Test 2: Fetch Conversations (System Channels)
  const convsRes = await apiRequest('GET', '/api/connect/conversations', null, dirToken);
  assert(convsRes.status === 200 && Array.isArray(convsRes.data.conversations), 'GET /api/connect/conversations returns list');
  console.log(`     Found ${convsRes.data.conversations.length} active channels/conversations for Director`);

  // Test 3: Create DM (Director -> Faculty)
  const createDmRes = await apiRequest(
    'POST',
    '/api/connect/conversations',
    {
      type: 'dm',
      recipientId: faculty.id,
      initialMessage: 'Hello, please review Criterion 3 report.',
      contextType: 'criterion',
      contextId: 'C3',
    },
    dirToken
  );
  assert(
    createDmRes.status === 201 || (createDmRes.status === 200 && createDmRes.data.conversationId),
    'POST /api/connect/conversations creates or returns existing DM'
  );
  const conversationId = createDmRes.data.conversationId;

  // Test 4: Forbidden DM Attempt (Faculty -> Director unsolicited)
  // Let's create a fresh dummy user to test unsolicited message to director
  const uniqueLogin = 'test_unsolicited_' + Date.now();
  const dummyRes = await pool.core.query(`
    INSERT INTO users (tenant_id, email, password_hash, name, role, login_id)
    VALUES ($1, $2, 'hash', 'Test Unsolicited', 'faculty', $3)
    RETURNING id, email, role, tenant_id, name
  `, [director.tenant_id, `${uniqueLogin}@test.com`, uniqueLogin]);
  const freshFaculty = dummyRes.rows[0];
  const freshFacToken = signAccessJWT({
    userId: freshFaculty.id,
    email: freshFaculty.email,
    role: 'faculty',
    tenantId: freshFaculty.tenant_id,
    name: freshFaculty.name,
  });

  const forbiddenDmRes = await apiRequest(
    'POST',
    '/api/connect/conversations',
    {
      type: 'dm',
      recipientId: director.id,
    },
    freshFacToken
  );
  assert(
    forbiddenDmRes.status === 403,
    'POST /api/connect/conversations blocks unsolicited DM from faculty to Director (403 Forbidden)'
  );

  // Test 5: Send Message in DM
  const clientMsgId = 'test-msg-' + Date.now();
  const sendRes = await apiRequest(
    'POST',
    `/api/connect/conversations/${conversationId}/messages`,
    {
      body: 'Director note: please ensure documentation for C3.1 is uploaded by Friday.',
      type: 'text',
      clientMsgId,
      priority: 'urgent',
    },
    dirToken
  );
  assert(sendRes.status === 201 && sendRes.data.message.seq >= 1, 'POST /api/connect/conversations/:id/messages sends message with sequence');
  const messageId = sendRes.data.message.id;

  // Test 6: Idempotent resend
  const idempotentRes = await apiRequest(
    'POST',
    `/api/connect/conversations/${conversationId}/messages`,
    {
      body: 'Director note: duplicate send test',
      type: 'text',
      clientMsgId,
    },
    dirToken
  );
  assert(idempotentRes.status === 200 && idempotentRes.data.idempotent, 'Idempotent resend with clientMsgId returns existing message');

  // Test 7: Fetch messages
  const getMsgsRes = await apiRequest('GET', `/api/connect/conversations/${conversationId}/messages`, null, dirToken);
  assert(getMsgsRes.status === 200 && getMsgsRes.data.messages.length > 0, 'GET /api/connect/conversations/:id/messages returns messages');

  // Test 8: Toggle Reaction
  const reactRes = await apiRequest('POST', `/api/connect/messages/${messageId}/reactions`, { emoji: '👍' }, dirToken);
  assert(reactRes.status === 200 && reactRes.data.action === 'added', 'POST /api/connect/messages/:id/reactions toggles reaction');

  // Test 9: Mark Read
  const readRes = await apiRequest('POST', `/api/connect/conversations/${conversationId}/read`, { seq: 5 }, dirToken);
  assert(readRes.status === 200 && readRes.data.success, 'POST /api/connect/conversations/:id/read updates last_read_seq');

  // Test 10: Broadcast Announcement with Hash Chaining
  const annRes = await apiRequest(
    'POST',
    '/api/connect/announcements',
    {
      title: 'NBA Internal Audit Schedule',
      body: 'All department heads and criterion owners must have evidence bundles ready by Monday 10:00 AM.',
      scope: { type: 'group' },
      priority: 'urgent',
      requiresAck: true,
      ackDeadline: new Date(Date.now() + 86400000 * 2).toISOString(),
    },
    dirToken
  );
  assert(
    annRes.status === 201 && annRes.data.announcement.curr_hash,
    'POST /api/connect/announcements broadcasts official announcement with SHA-256 tamper hash'
  );

  // Test 11: Acknowledgement Tracker
  const trackerRes = await apiRequest('GET', `/api/connect/announcements/${annRes.data.announcement.id}/tracker`, null, dirToken);
  assert(trackerRes.status === 200 && trackerRes.data.stats, 'GET /api/connect/announcements/:id/tracker returns live statistics');

  // Test 12: Search
  const searchRes = await apiRequest('GET', `/api/connect/search?q=evidence`, null, dirToken);
  assert(searchRes.status === 200 && Array.isArray(searchRes.data.results), 'GET /api/connect/search performs scoped full-text search');

  console.log(`\n========================================`);
  console.log(`REST Test Results: ${passed} passed, ${failed} failed`);
  console.log(`========================================\n`);

  if (ephemeralServer) ephemeralServer.close();
  if (failed > 0) process.exit(1);
  process.exit(0);
}

runTests().catch((err) => {
  console.error('Test suite failed:', err);
  process.exit(1);
});
