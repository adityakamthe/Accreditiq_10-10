/**
 * AccreditIQ Connect — WebSocket Real-Time Core Server
 * 
 * Implements:
 * - WebSocket connection handling on /ws/connect
 * - Ticket-based handshake authentication (60s TTL)
 * - Monotonic per-conversation sequencing (seq)
 * - Idempotent message delivery (client_msg_id)
 * - Delivery & read receipts (receipt)
 * - Typing indicators & Presence state (online, away, dnd, offline)
 * - Connection reconnect with resume (lastEventId) and gap recovery
 * - Heartbeat (ping/pong every 25s)
 * - Postgres LISTEN/NOTIFY fan-out readiness
 */

'use strict';

const { WebSocketServer, WebSocket } = require('ws');
const pool = require('../db/pool');
const { wsTickets } = require('../routes/connect');
const { canMention } = require('../services/connectPermissions');
const { createSarCrdtWss } = require('./sarCrdtRelay');
const crypto = require('crypto');

// Map of userId -> Set<WebSocket>
const userSockets = new Map();
// Map of userId -> { status, lastActive }
const presenceState = new Map();
// In-memory event buffer for resume (ring buffer of last 1000 events)
const recentEvents = [];
const MAX_EVENT_BUFFER = 1000;

function bufferEvent(event) {
  recentEvents.push(event);
  if (recentEvents.length > MAX_EVENT_BUFFER) {
    recentEvents.shift();
  }
}

/**
 * Attaches the WebSocket server to the existing HTTP server instance
 */
function initWebSocketServer(httpServer) {
  const wss = new WebSocketServer({ noServer: true });
  const sarWss = createSarCrdtWss();

  httpServer.on('upgrade', (request, socket, head) => {
    const url = new URL(request.url, `http://${request.headers.host}`);
    const sarMatch = url.pathname.match(/^\/ws\/sar\/([A-Za-z0-9_-]+)$/);
    if (sarMatch) {
      sarWss.handleUpgrade(request, socket, head, (ws) => {
        sarWss.emit('connection', ws, request, sarMatch[1], {
          name: url.searchParams.get('user') || 'Co-Author',
        });
      });
      return;
    }

    if (url.pathname === '/ws/connect') {
      const ticket = url.searchParams.get('ticket');
      let userContext = null;

      if (ticket && wsTickets.has(ticket)) {
        userContext = wsTickets.get(ticket);
        wsTickets.delete(ticket); // single use
      }

      if (!userContext) {
        // Reject unauthorized handshake
        socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
        socket.destroy();
        return;
      }

      wss.handleUpgrade(request, socket, head, (ws) => {
        ws.user = userContext;
        wss.emit('connection', ws, request);
      });
    }
  });

  wss.on('connection', async (ws) => {
    const userId = ws.user.userId;
    const tenantId = ws.user.tenantId;

    // Track active connection
    if (!userSockets.has(userId)) {
      userSockets.set(userId, new Set());
    }
    userSockets.get(userId).add(ws);

    // Set presence online
    presenceState.set(userId, { status: 'online', lastActive: Date.now() });
    broadcastPresence(userId, 'online');

    // Subscribe socket to all conversations user belongs to
    ws.subscribedConversations = new Set();
    try {
      const memRes = await pool.core.query(
        `SELECT conversation_id FROM conversation_members WHERE user_id = $1 AND left_at IS NULL`,
        [userId]
      );
      for (const row of memRes.rows) {
        ws.subscribedConversations.add(row.conversation_id);
      }
    } catch (err) {
      console.warn('Failed to load memberships on WS connect:', err.message);
    }

    // Rate limiting: count messages per window
    ws.msgCount = 0;
    ws.lastRateReset = Date.now();

    // Heartbeat setup
    ws.isAlive = true;
    ws.on('pong', () => {
      ws.isAlive = true;
    });

    // Inbound Message Handler
    ws.on('message', async (raw) => {
      try {
        const data = JSON.parse(raw.toString());
        await handleInboundMessage(ws, data);
      } catch (err) {
        console.error('WS message handling error:', err);
        ws.send(JSON.stringify({ type: 'error', error: err.message || 'Invalid payload' }));
      }
    });

    // Disconnect Handler
    ws.on('close', () => {
      if (userSockets.has(userId)) {
        userSockets.get(userId).delete(ws);
        if (userSockets.get(userId).size === 0) {
          userSockets.delete(userId);
          presenceState.set(userId, { status: 'offline', lastActive: Date.now() });
          broadcastPresence(userId, 'offline');
        }
      }
    });

    ws.on('error', (err) => {
      console.warn('WS socket error:', err.message);
    });

    // Initial connection ack
    ws.send(
      JSON.stringify({
        type: 'connect.ok',
        userId,
        timestamp: new Date().toISOString(),
      })
    );
  });

  // Heartbeat interval: ping every 25 seconds
  const heartbeatInterval = setInterval(() => {
    wss.clients.forEach((ws) => {
      if (!ws.isAlive) {
        return ws.terminate();
      }
      ws.isAlive = false;
      ws.ping();
    });
  }, 25000);

  wss.on('close', () => {
    clearInterval(heartbeatInterval);
  });

  console.log('✅ AccreditIQ Connect WebSocket server mounted on /ws/connect');
  return wss;
}

/**
 * Inbound WebSocket Message Processor
 */
async function handleInboundMessage(ws, data) {
  const userId = ws.user.userId;
  const { type, conversationId, eventId } = data;

  // Rate Limiting Check (max 40 messages / minute)
  const now = Date.now();
  if (now - ws.lastRateReset > 60000) {
    ws.msgCount = 0;
    ws.lastRateReset = now;
  }
  ws.msgCount++;
  if (ws.msgCount > 40) {
    ws.send(JSON.stringify({ type: 'error', error: 'Rate limit exceeded. Please slow down.' }));
    return;
  }

  // 1. Resume / Gap Handling
  if (type === 'resume') {
    const { lastEventId } = data;
    if (!lastEventId) {
      ws.send(JSON.stringify({ type: 'resume.gap', reason: 'No lastEventId provided' }));
      return;
    }

    const idx = recentEvents.findIndex((e) => e.eventId === lastEventId);
    if (idx === -1) {
      // Event too old or purged, client must refetch via REST
      ws.send(JSON.stringify({ type: 'resume.gap', reason: 'Event gap detected' }));
    } else {
      const missed = recentEvents.slice(idx + 1);
      for (const ev of missed) {
        ws.send(JSON.stringify(ev));
      }
      ws.send(JSON.stringify({ type: 'resume.ok', replayCount: missed.length }));
    }
    return;
  }

  // 2. Typing Indicator
  if (type === 'typing') {
    const { isTyping } = data;
    if (!conversationId) return;

    broadcastToConversation(
      conversationId,
      {
        type: 'typing',
        conversationId,
        userId,
        isTyping: !!isTyping,
      },
      userId // exclude sender
    );
    return;
  }

  // 3. Read Receipt
  if (type === 'read') {
    const seq = Number(data.seq || 0);
    if (!conversationId || !seq) return;

    await pool.core.query(
      `UPDATE conversation_members 
       SET last_read_seq = GREATEST(last_read_seq, $1) 
       WHERE conversation_id = $2 AND user_id = $3`,
      [seq, conversationId, userId]
    );

    broadcastToConversation(conversationId, {
      type: 'receipt',
      conversationId,
      userId,
      readSeq: seq,
      receiptType: 'read',
    });
    return;
  }

  // 4. Presence Set
  if (type === 'presence.set') {
    const status = data.status || 'online';
    presenceState.set(userId, { status, lastActive: Date.now() });
    broadcastPresence(userId, status);
    return;
  }

  // 5. Send Message via WebSocket
  if (type === 'message.send') {
    const {
      body,
      msgType = 'text',
      replyToId,
      threadRootId,
      mentions = [],
      attachments = [],
      context = {},
      priority = 'normal',
      clientMsgId,
      requestCard,
    } = data;

    if (!conversationId || !body || !body.trim()) {
      ws.send(JSON.stringify({ type: 'error', error: 'conversationId and body are required' }));
      return;
    }

    // Verify membership
    const memCheck = await pool.core.query(
      `SELECT role FROM conversation_members WHERE conversation_id = $1 AND user_id = $2 AND left_at IS NULL`,
      [conversationId, userId]
    );
    if (memCheck.rows.length === 0) {
      ws.send(JSON.stringify({ type: 'error', error: 'You are not a member of this conversation' }));
      return;
    }

    // Check idempotency if clientMsgId provided
    if (clientMsgId) {
      const existing = await pool.core.query(
        `SELECT id, seq, created_at FROM messages WHERE sender_id = $1 AND client_msg_id = $2 LIMIT 1`,
        [userId, clientMsgId]
      );
      if (existing.rows.length > 0) {
        ws.send(
          JSON.stringify({
            type: 'message.new',
            message: existing.rows[0],
            idempotent: true,
          })
        );
        return;
      }
    }

    // Validate mentions
    for (const mentionedId of mentions) {
      const check = await canMention(userId, mentionedId, conversationId);
      if (!check.allowed) {
        ws.send(JSON.stringify({ type: 'error', error: `Cannot mention user: ${check.reason}` }));
        return;
      }
    }

    const client = await pool.core.connect();
    try {
      await client.query('BEGIN');

      const seqRes = await client.query(
        `UPDATE conversations 
         SET last_seq = last_seq + 1, updated_at = NOW() 
         WHERE id = $1 
         RETURNING last_seq`,
        [conversationId]
      );
      const nextSeq = seqRes.rows[0].last_seq;

      const msgRes = await client.query(
        `INSERT INTO messages (
           conversation_id, seq, sender_id, type, body,
           reply_to_id, thread_root_id, mentions, attachments,
           context, priority, client_msg_id
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
         RETURNING *`,
        [
          conversationId,
          nextSeq,
          userId,
          msgType,
          body,
          replyToId || null,
          threadRootId || null,
          JSON.stringify(mentions),
          JSON.stringify(attachments),
          JSON.stringify(context),
          priority,
          clientMsgId || crypto.randomUUID(),
        ]
      );
      const message = msgRes.rows[0];

      // Update sender last_read_seq and last_delivered_seq
      await client.query(
        `UPDATE conversation_members 
         SET last_read_seq = $1, last_delivered_seq = $1 
         WHERE conversation_id = $2 AND user_id = $3`,
        [nextSeq, conversationId, userId]
      );

      let createdCard = null;
      if (requestCard) {
        const cardRes = await client.query(
          `INSERT INTO request_cards (
             message_id, conversation_id, card_type, payload,
             due_at, linked_entity_type, linked_entity_id
           )
           VALUES ($1, $2, $3, $4, $5, $6, $7)
           RETURNING *`,
          [
            message.id,
            conversationId,
            requestCard.cardType,
            JSON.stringify(requestCard.payload || {}),
            requestCard.dueAt ? new Date(requestCard.dueAt) : null,
            requestCard.linkedEntityType || null,
            requestCard.linkedEntityId || null,
          ]
        );
        createdCard = cardRes.rows[0];
      }

      await client.query('COMMIT');

      // Fetch sender name
      const userRes = await pool.core.query('SELECT name, role FROM users WHERE id = $1', [userId]);
      const senderName = userRes.rows[0]?.name || 'Member';
      const senderRole = userRes.rows[0]?.role || 'faculty';

      const eventPayload = {
        type: 'message.new',
        eventId: crypto.randomUUID(),
        conversationId,
        message: {
          ...message,
          sender_name: senderName,
          sender_role: senderRole,
          request_card: createdCard,
        },
      };

      bufferEvent(eventPayload);
      broadcastToConversation(conversationId, eventPayload);

      // Broadcast receipt
      broadcastToConversation(conversationId, {
        type: 'receipt',
        conversationId,
        userId,
        deliveredSeq: nextSeq,
        receiptType: 'delivered',
      });
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
    return;
  }

  // 6. Ping / Pong
  if (type === 'ping') {
    ws.send(JSON.stringify({ type: 'pong', timestamp: Date.now() }));
    return;
  }
}

/**
 * Broadcast event to all active members of a conversation
 */
async function broadcastToConversation(conversationId, event, excludeUserId = null) {
  try {
    const memRes = await pool.core.query(
      `SELECT user_id FROM conversation_members WHERE conversation_id = $1 AND left_at IS NULL`,
      [conversationId]
    );

    for (const row of memRes.rows) {
      if (excludeUserId && row.user_id === excludeUserId) continue;
      sendToUser(row.user_id, event);
    }
  } catch (err) {
    console.warn('broadcastToConversation error:', err.message);
  }
}

/**
 * Send an event payload to all open sockets of a specific user
 */
function sendToUser(userId, event) {
  const sockets = userSockets.get(userId);
  if (!sockets) return;

  const raw = JSON.stringify(event);
  for (const ws of sockets) {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(raw);
    }
  }
}

/**
 * Broadcast presence update to members who share conversations with this user
 */
async function broadcastPresence(userId, status) {
  try {
    const peers = await pool.core.query(
      `SELECT DISTINCT cm2.user_id
       FROM conversation_members cm1
       JOIN conversation_members cm2 ON cm2.conversation_id = cm1.conversation_id
       WHERE cm1.user_id = $1 AND cm2.user_id != $1 AND cm2.left_at IS NULL`,
      [userId]
    );

    const event = {
      type: 'presence',
      userId,
      status,
      timestamp: Date.now(),
    };

    for (const row of peers.rows) {
      sendToUser(row.user_id, event);
    }
  } catch (err) {
    console.warn('broadcastPresence error:', err.message);
  }
}

module.exports = {
  initWebSocketServer,
  broadcastToConversation,
  sendToUser,
  presenceState,
};
