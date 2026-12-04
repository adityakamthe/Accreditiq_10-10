/**
 * AccreditIQ — TDD Test Suite for Yjs CRDT Real-Time Collaboration (SAR-04)
 *
 * Verifies two concurrent WebSocket clients editing the same SAR criterion
 * converge to identical CRDT document state via /ws/sar/:criterionId.
 */

'use strict';

const assert = require('assert');
const http = require('http');
const Y = require('yjs');
const { WebSocket } = require('ws');
const { createSarCrdtWss, getOrCreateRoomDoc } = require('../realtime/sarCrdtRelay');

async function runTests() {
  console.log('\n🧪 ========================================================');
  console.log('🧪 RUNNING TDD TESTS: YJS CRDT COLLABORATIVE SYNC (SAR-04)');
  console.log('🧪 ========================================================\n');

  let passed = 0;
  let failed = 0;

  const sarWss = createSarCrdtWss();
  const server = http.createServer((_req, res) => res.end('ok'));
  server.on('upgrade', (req, socket, head) => {
    const url = new URL(req.url, `http://${req.headers.host}`);
    const m = url.pathname.match(/^\/ws\/sar\/([A-Za-z0-9_-]+)$/);
    if (m) {
      sarWss.handleUpgrade(req, socket, head, (ws) => {
        sarWss.emit('connection', ws, req, m[1], { name: 'Tester' });
      });
    } else {
      socket.destroy();
    }
  });

  await new Promise((r) => server.listen(0, r));
  const port = server.address().port;

  try {
    const docA = new Y.Doc();
    const docB = new Y.Doc();

    const wsA = new WebSocket(`ws://127.0.0.1:${port}/ws/sar/C3`);
    const wsB = new WebSocket(`ws://127.0.0.1:${port}/ws/sar/C3`);

    const syncA = new Promise((resolve) => {
      wsA.on('message', (raw) => {
        const msg = JSON.parse(raw.toString());
        if (msg.type === 'yjs.sync' || msg.type === 'yjs.update') {
          Y.applyUpdate(docA, new Uint8Array(Buffer.from(msg.updateBase64, 'base64')));
          if (msg.type === 'yjs.sync') resolve();
        }
      });
    });

    const syncB = new Promise((resolve) => {
      wsB.on('message', (raw) => {
        const msg = JSON.parse(raw.toString());
        if (msg.type === 'yjs.sync' || msg.type === 'yjs.update') {
          Y.applyUpdate(docB, new Uint8Array(Buffer.from(msg.updateBase64, 'base64')));
          if (msg.type === 'yjs.sync') resolve();
        }
      });
    });

    await Promise.all([syncA, syncB]);

    // Concurrent edits from A and B
    const updA = new Promise((resolve) => {
      docA.once('update', (u) => {
        wsA.send(JSON.stringify({ type: 'yjs.update', updateBase64: Buffer.from(u).toString('base64') }));
        resolve();
      });
    });
    const updB = new Promise((resolve) => {
      docB.once('update', (u) => {
        wsB.send(JSON.stringify({ type: 'yjs.update', updateBase64: Buffer.from(u).toString('base64') }));
        resolve();
      });
    });

    docA.getText('narrative').insert(0, 'NBA CO-PO attainment is 78%. ');
    docB.getText('narrative').insert(0, '[Reviewed by HOD] ');

    await Promise.all([updA, updB]);
    await new Promise((r) => setTimeout(r, 150));

    const textA = docA.getText('narrative').toString();
    const textB = docB.getText('narrative').toString();
    const serverText = getOrCreateRoomDoc('C3').getText('narrative').toString();

    assert.strictEqual(textA, textB, `Client docs diverged: "${textA}" vs "${textB}"`);
    assert.strictEqual(textA, serverText, 'Client and server CRDT states must match');
    assert.ok(textA.includes('NBA CO-PO attainment') && textA.includes('[Reviewed by HOD]'));

    console.log(`  ✅ PASS: Concurrent Yjs CRDT updates converged cleanly across A, B & Server ("${textA}")`);
    passed++;

    wsA.close();
    wsB.close();
  } catch (e) {
    console.error('  ❌ FAIL: Yjs CRDT relay test ->', e.message);
    failed++;
  } finally {
    sarWss.close();
    server.close();
  }

  console.log('\n========================================================');
  console.log(`TOTAL TESTS: ${passed + failed} | PASSED: ${passed} | FAILED: ${failed}`);
  console.log('========================================================\n');
  process.exit(failed > 0 ? 1 : 0);
}

runTests().catch((err) => {
  console.error(err);
  process.exit(1);
});
