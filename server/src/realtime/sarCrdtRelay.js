/**
 * AccreditIQ — Yjs CRDT Real-Time Collaborative Authoring Relay (SAR-04)
 *
 * Manages per-criterion Y.Doc rooms, merges incoming base64 CRDT updates,
 * broadcasts deltas to active peers on /ws/sar/:criterionId, and persists
 * consolidated snapshots into aiq_core.criterion_responses.
 */

'use strict';

const Y = require('yjs');
const { WebSocketServer, WebSocket } = require('ws');
const pool = require('../db/pool');

const roomDocs = new Map();     // criterionId -> Y.Doc
const roomSockets = new Map();  // criterionId -> Set<WebSocket>

function getOrCreateRoomDoc(criterionId) {
  const key = String(criterionId || 'C1').toUpperCase();
  if (!roomDocs.has(key)) {
    roomDocs.set(key, new Y.Doc());
  }
  return roomDocs.get(key);
}

function getRoomSnapshotBase64(criterionId) {
  const doc = getOrCreateRoomDoc(criterionId);
  return Buffer.from(Y.encodeStateAsUpdate(doc)).toString('base64');
}

function applyRoomUpdateBase64(criterionId, updateBase64) {
  const doc = getOrCreateRoomDoc(criterionId);
  const bytes = Buffer.from(updateBase64, 'base64');
  Y.applyUpdate(doc, new Uint8Array(bytes));
  return doc;
}

function createSarCrdtWss() {
  const sarWss = new WebSocketServer({ noServer: true });

  sarWss.on('connection', (ws, request, criterionId, userMeta = {}) => {
    const key = String(criterionId || 'C1').toUpperCase();
    const doc = getOrCreateRoomDoc(key);

    if (!roomSockets.has(key)) {
      roomSockets.set(key, new Set());
    }
    const peers = roomSockets.get(key);
    peers.add(ws);

    // Send full initial CRDT state + peer count
    const initBase64 = Buffer.from(Y.encodeStateAsUpdate(doc)).toString('base64');
    ws.send(JSON.stringify({
      type: 'yjs.sync',
      criterionId: key,
      updateBase64: initBase64,
      peerCount: peers.size,
      text: doc.getText('narrative').toString(),
    }));

    // Notify peers of presence change
    for (const peer of peers) {
      if (peer !== ws && peer.readyState === WebSocket.OPEN) {
        peer.send(JSON.stringify({
          type: 'yjs.presence',
          criterionId: key,
          peerCount: peers.size,
          user: userMeta,
        }));
      }
    }

    ws.on('message', async (raw) => {
      try {
        const msg = JSON.parse(raw.toString());
        if (msg.type === 'yjs.update' && msg.updateBase64) {
          applyRoomUpdateBase64(key, msg.updateBase64);

          for (const peer of peers) {
            if (peer !== ws && peer.readyState === WebSocket.OPEN) {
              peer.send(JSON.stringify({
                type: 'yjs.update',
                criterionId: key,
                updateBase64: msg.updateBase64,
                sender: userMeta,
              }));
            }
          }

          // Persist best-effort snapshot if DB configured
          if (pool.core) {
            const stateB64 = Buffer.from(Y.encodeStateAsUpdate(doc)).toString('base64');
            const narrative = doc.getText('narrative').toString();
            pool.core.query(
              `UPDATE criterion_responses
               SET yjs_state = $1, response_text = COALESCE(NULLIF($2, ''), response_text), updated_at = NOW()
               WHERE criterion_id = $3`,
              [stateB64, narrative, key]
            ).catch(() => {});
          }
        }
      } catch (err) {
        ws.send(JSON.stringify({ type: 'error', error: err.message }));
      }
    });

    ws.on('close', () => {
      peers.delete(ws);
      for (const peer of peers) {
        if (peer.readyState === WebSocket.OPEN) {
          peer.send(JSON.stringify({
            type: 'yjs.presence',
            criterionId: key,
            peerCount: peers.size,
          }));
        }
      }
    });
  });

  return sarWss;
}

module.exports = {
  getOrCreateRoomDoc,
  getRoomSnapshotBase64,
  applyRoomUpdateBase64,
  createSarCrdtWss,
};
