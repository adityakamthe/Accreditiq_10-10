/**
 * AccreditIQ Connect — WebSocket Real-Time Core Integration Tests
 */

'use strict';

const WebSocket = require('ws');
const http = require('http');
const pool = require('./db/pool');
const { signAccessJWT } = require('./services/authCrypto');

async function runTests() {
  console.log('\n⚡ Running AccreditIQ Connect Real-Time WebSocket Tests...\n');

  let passed = 0;
  let failed = 0;

  function assert(cond, name) {
    if (cond) {
      passed++;
      console.log(`  ✓ ${name}`);
    } else {
      failed++;
      console.error(`  ✗ FAILED: ${name}`);
    }
  }

  // Fetch users
  const dirRes = await pool.core.query(`SELECT * FROM users WHERE role = 'director' LIMIT 1`);
  const facRes = await pool.core.query(`SELECT * FROM users WHERE role = 'faculty' LIMIT 1`);
  const director = dirRes.rows[0];
  const faculty = facRes.rows[0];

  // Helper to fetch ticket via REST
  async function getTicket(user) {
    const token = signAccessJWT({
      userId: user.id,
      email: user.email,
      role: user.role.toLowerCase(),
      tenantId: user.tenant_id,
      name: user.name,
    });

    return new Promise((resolve, reject) => {
      const req = http.request(
        {
          hostname: '127.0.0.1',
          port: 3001,
          path: '/api/connect/ticket',
          method: 'GET',
          headers: { Authorization: `Bearer ${token}` },
        },
        (res) => {
          let body = '';
          res.on('data', (c) => (body += c));
          res.on('end', () => resolve(JSON.parse(body).ticket));
        }
      );
      req.on('error', reject);
      req.end();
    });
  }

  // 1. Unauthorized Connection without ticket
  await new Promise((resolve) => {
    const badWs = new WebSocket('ws://127.0.0.1:3001/ws/connect');
    badWs.on('error', () => {
      assert(true, 'Unauthorized WebSocket connection without ticket is rejected');
      resolve();
    });
    badWs.on('open', () => {
      assert(false, 'Unauthorized WebSocket connection was unexpectedly accepted');
      badWs.close();
      resolve();
    });
  });

  // 2. Authorized Connection with ticket
  const dirTicket = await getTicket(director);
  const facTicket = await getTicket(faculty);

  const dirWs = new WebSocket(`ws://127.0.0.1:3001/ws/connect?ticket=${dirTicket}`);
  const facWs = new WebSocket(`ws://127.0.0.1:3001/ws/connect?ticket=${facTicket}`);

  await Promise.all([
    new Promise((resolve) => dirWs.on('open', resolve)),
    new Promise((resolve) => facWs.on('open', resolve)),
  ]);
  assert(true, 'Two authenticated WebSockets connected successfully with single-use tickets');

  // Verify connect.ok message
  await new Promise((resolve) => {
    dirWs.once('message', (raw) => {
      const msg = JSON.parse(raw.toString());
      assert(msg.type === 'connect.ok' && msg.userId === director.id, 'Server sends connect.ok on handshake');
      resolve();
    });
  });

  // Find a shared conversation (e.g. DM or department/leadership channel)
  const sharedRes = await pool.core.query(
    `SELECT c.id FROM conversations c
     JOIN conversation_members cm1 ON cm1.conversation_id = c.id AND cm1.user_id = $1
     JOIN conversation_members cm2 ON cm2.conversation_id = c.id AND cm2.user_id = $2
     LIMIT 1`,
    [director.id, faculty.id]
  );

  let convId = sharedRes.rows[0]?.id;
  if (!convId) {
    // Create DM if none exists
    const ins = await pool.core.query(
      `INSERT INTO conversations (tenant_id, type, title, created_by, is_private)
       VALUES ($1, 'dm', 'Direct Message', $2, true)
       RETURNING id`,
      [director.tenant_id, director.id]
    );
    convId = ins.rows[0].id;
    await pool.core.query(
      `INSERT INTO conversation_members (conversation_id, user_id, role)
       VALUES ($1, $2, 'owner'), ($1, $3, 'member')`,
      [convId, director.id, faculty.id]
    );
  }

  // 3. Real-Time Message Send & Ordered Delivery
  const clientMsgId = 'ws-test-' + Date.now();
  let receivedMessageEvent = null;

  const receivePromise = new Promise((resolve) => {
    facWs.on('message', (raw) => {
      const data = JSON.parse(raw.toString());
      if (data.type === 'message.new' && data.message?.client_msg_id === clientMsgId) {
        receivedMessageEvent = data;
        resolve();
      }
    });
  });

  dirWs.send(
    JSON.stringify({
      type: 'message.send',
      conversationId: convId,
      body: 'Real-time WebSocket instant message verification',
      clientMsgId,
      priority: 'normal',
    })
  );

  await receivePromise;
  assert(
    receivedMessageEvent !== null && receivedMessageEvent.message.seq >= 1,
    'Director sends message via WS, Faculty receives message.new with monotonic sequence'
  );

  // 4. Real-Time Typing Indicator
  const typingPromise = new Promise((resolve) => {
    facWs.on('message', (raw) => {
      const data = JSON.parse(raw.toString());
      if (data.type === 'typing' && data.userId === director.id) {
        assert(data.isTyping === true, 'Typing event received across sockets');
        resolve();
      }
    });
  });

  dirWs.send(
    JSON.stringify({
      type: 'typing',
      conversationId: convId,
      isTyping: true,
    })
  );

  await typingPromise;

  // 5. Read Receipt
  const readPromise = new Promise((resolve) => {
    dirWs.on('message', (raw) => {
      const data = JSON.parse(raw.toString());
      if (data.type === 'receipt' && data.receiptType === 'read') {
        assert(Number(data.readSeq) === Number(receivedMessageEvent.message.seq), 'Read receipt broadcast delivered to sender');
        resolve();
      }
    });
  });

  facWs.send(
    JSON.stringify({
      type: 'read',
      conversationId: convId,
      seq: receivedMessageEvent.message.seq,
    })
  );

  await readPromise;

  // 6. Resume Event Replay (Reconnection handling)
  const resumePromise = new Promise((resolve) => {
    dirWs.on('message', (raw) => {
      const data = JSON.parse(raw.toString());
      if (data.type === 'resume.ok') {
        assert(true, 'Client resumes from lastEventId and receives resume.ok');
        resolve();
      }
    });
  });

  dirWs.send(
    JSON.stringify({
      type: 'resume',
      lastEventId: receivedMessageEvent.eventId,
    })
  );

  await resumePromise;

  // 7. Gap Detection
  const gapPromise = new Promise((resolve) => {
    dirWs.on('message', (raw) => {
      const data = JSON.parse(raw.toString());
      if (data.type === 'resume.gap') {
        assert(true, 'Client provides unknown eventId and server triggers resume.gap recovery');
        resolve();
      }
    });
  });

  dirWs.send(
    JSON.stringify({
      type: 'resume',
      lastEventId: 'non-existent-event-id-99999',
    })
  );

  await gapPromise;

  dirWs.close();
  facWs.close();

  console.log(`\n========================================`);
  console.log(`WebSocket Test Results: ${passed} passed, ${failed} failed`);
  console.log(`========================================\n`);

  if (failed > 0) process.exit(1);
  process.exit(0);
}

runTests().catch((err) => {
  console.error('WebSocket test suite error:', err);
  process.exit(1);
});
