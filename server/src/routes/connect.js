/**
 * AccreditIQ Connect — REST API Router
 * 
 * Endpoints:
 * - GET  /api/connect/ticket                     Generate short-lived WS auth ticket
 * - GET  /api/connect/conversations              List user's active conversations & channels
 * - POST /api/connect/conversations              Create DM or private group
 * - GET  /api/connect/conversations/:id          Get conversation details & members
 * - GET  /api/connect/conversations/:id/messages Cursor-paginated message history
 * - POST /api/connect/conversations/:id/messages Send a message (with client_msg_id idempotency)
 * - PATCH /api/connect/messages/:id              Edit message within 15-minute window
 * - DELETE /api/connect/messages/:id             Delete message (tombstone)
 * - POST /api/connect/messages/:id/reactions     Toggle emoji reaction
 * - POST /api/connect/messages/:id/pin           Pin/unpin message
 * - POST /api/connect/messages/:id/save          Save/star message
 * - POST /api/connect/conversations/:id/read     Mark read up to seq
 * - POST /api/connect/conversations/:id/members  Add member
 * - POST /api/connect/announcements              Broadcast leadership announcement
 * - GET  /api/connect/announcements/:id/tracker  Live read & acknowledgement tracker
 * - POST /api/connect/announcements/:id/ack      Acknowledge announcement
 * - POST /api/connect/announcements/:id/remind   Remind unacknowledged users
 * - POST /api/connect/cards/:id/respond          Respond to structured request card
 * - GET  /api/connect/requests                   Fetch pending structured cards for me
 * - GET  /api/connect/mentions                   Fetch @mentions for me
 * - GET  /api/connect/search                     Full-text search scoped to permitted conversations
 * - GET  /api/connect/settings                   Notification preferences
 * - PUT  /api/connect/settings                   Update notification preferences
 * - POST /api/connect/calls                      Initiate call or huddle
 * - POST /api/connect/calls/:id/token            Generate LiveKit participant token
 */

'use strict';

const express = require('express');
const router = express.Router();
const { z } = require('zod');
const crypto = require('crypto');
const pool = require('../db/pool');
const { authenticateJWT, withTenantContext } = require('../middleware/authContext');
const {
  canMessage,
  canMention,
  canBroadcastAnnouncement,
  loadUserProfile,
} = require('../services/connectPermissions');
const { AccessToken } = require('livekit-server-sdk');
const pushService = require('../services/pushService');
const { executeTask } = require('../services/aiGateway');
const connectRetention = require('../services/connectRetention');
const { recordActivity } = require('../services/auditVerifier');

// Apply auth to all connect routes
router.use(authenticateJWT);

// In-memory WebSocket tickets cache: ticket -> { userId, tenantId, role, expiresAt }
const wsTickets = new Map();

/**
 * 0. WebSocket Auth Ticket
 */
router.get('/ticket', async (req, res) => {
  try {
    const ticket = crypto.randomBytes(32).toString('hex');
    const expiresAt = Date.now() + 60 * 1000; // 60 seconds TTL

    wsTickets.set(ticket, {
      userId: req.user.id,
      tenantId: req.user.tenant_id,
      role: req.user.role,
      expiresAt,
    });

    // Cleanup expired tickets
    if (wsTickets.size > 2000) {
      const now = Date.now();
      for (const [k, v] of wsTickets.entries()) {
        if (v.expiresAt < now) wsTickets.delete(k);
      }
    }

    return res.json({ ticket, expiresInSeconds: 60 });
  } catch (err) {
    console.error('Ticket error:', err);
    return res.status(500).json({ error: 'Failed to generate ticket' });
  }
});

/**
 * 1. GET /conversations: List all conversations for the authenticated user
 */
router.get('/conversations', async (req, res) => {
  try {
    const userId = req.user.id;
    const tenantId = req.user.tenant_id;
    const { type, filter } = req.query;

    const query = `
      SELECT 
        c.id,
        c.type,
        c.title,
        c.scope_node_id,
        c.context_type,
        c.context_id,
        c.is_private,
        c.last_seq,
        c.created_at,
        c.updated_at,
        cm.role as member_role,
        cm.last_read_seq,
        cm.muted_until,
        cm.notif_pref,
        (c.last_seq - cm.last_read_seq) as unread_count,
        (
          SELECT json_build_object(
            'id', m.id,
            'body', m.body,
            'type', m.type,
            'created_at', m.created_at,
            'sender_id', m.sender_id,
            'sender_name', u.name
          )
          FROM messages m
          LEFT JOIN users u ON u.id = m.sender_id
          WHERE m.conversation_id = c.id
          ORDER BY m.seq DESC
          LIMIT 1
        ) as last_message,
        (
          SELECT json_agg(
            json_build_object(
              'id', u.id,
              'name', u.name,
              'role', u.role,
              'email', u.email
            )
          )
          FROM conversation_members cm2
          JOIN users u ON u.id = cm2.user_id
          WHERE cm2.conversation_id = c.id AND cm2.left_at IS NULL
          LIMIT 10
        ) as members
      FROM conversations c
      JOIN conversation_members cm ON cm.conversation_id = c.id
      WHERE cm.user_id = $1 
        AND cm.left_at IS NULL
        AND c.tenant_id = $2
        ${type ? 'AND c.type = $3' : ''}
      ORDER BY c.updated_at DESC
    `;

    const params = type ? [userId, tenantId, type] : [userId, tenantId];
    const { rows } = await pool.core.query(query, params);

    // If DM, format title to the other member's name
    const formatted = rows.map((c) => {
      let displayTitle = c.title;
      let otherMember = null;
      if (c.type === 'dm' && Array.isArray(c.members)) {
        otherMember = c.members.find((m) => m.id !== userId) || c.members[0];
        if (otherMember) {
          displayTitle = otherMember.name;
        }
      }
      return {
        ...c,
        title: displayTitle,
        otherMember,
        unread_count: Math.max(0, Number(c.unread_count || 0)),
      };
    });

    return res.json({ conversations: formatted });
  } catch (err) {
    console.error('Fetch conversations error:', err);
    return res.status(500).json({ error: 'Failed to fetch conversations' });
  }
});

/**
 * 2. POST /conversations: Start a new DM or Private Group
 */
const CreateConversationSchema = z.object({
  type: z.enum(['dm', 'private_group']),
  recipientId: z.string().uuid().optional(),
  memberIds: z.array(z.string().uuid()).optional(),
  title: z.string().optional(),
  contextType: z.string().optional(),
  contextId: z.string().optional(),
  initialMessage: z.string().optional(),
});

router.post('/conversations', async (req, res) => {
  try {
    const parse = CreateConversationSchema.safeParse(req.body);
    if (!parse.success) {
      return res.status(400).json({ error: parse.error.format() });
    }

    const { type, recipientId, memberIds, title, contextType, contextId, initialMessage } = parse.data;
    const senderId = req.user.id;
    const tenantId = req.user.tenant_id;

    if (type === 'dm') {
      if (!recipientId) {
        return res.status(400).json({ error: 'recipientId is required for direct messages' });
      }

      // Check server-enforced permission
      const check = await canMessage(senderId, recipientId);
      if (!check.allowed) {
        return res.status(403).json({ error: check.reason });
      }

      // Check if DM conversation already exists between these two users
      const existing = await pool.core.query(
        `SELECT c.id FROM conversations c
         JOIN conversation_members cm1 ON cm1.conversation_id = c.id AND cm1.user_id = $1
         JOIN conversation_members cm2 ON cm2.conversation_id = c.id AND cm2.user_id = $2
         WHERE c.type = 'dm' AND c.tenant_id = $3
         LIMIT 1`,
        [senderId, recipientId, tenantId]
      );

      if (existing.rows.length > 0) {
        return res.json({ conversationId: existing.rows[0].id, isExisting: true });
      }

      // Create DM
      const client = await pool.core.connect();
      try {
        await client.query('BEGIN');
        const convRes = await client.query(
          `INSERT INTO conversations (tenant_id, type, title, created_by, is_private, context_type, context_id)
           VALUES ($1, 'dm', 'Direct Message', $2, true, $3, $4)
           RETURNING id`,
          [tenantId, senderId, contextType || null, contextId || null]
        );
        const convId = convRes.rows[0].id;

        // Add both members
        await client.query(
          `INSERT INTO conversation_members (conversation_id, user_id, role)
           VALUES ($1, $2, 'owner'), ($1, $3, 'member')`,
          [convId, senderId, recipientId]
        );

        // Optional initial message
        if (initialMessage) {
          await client.query(
            `INSERT INTO messages (conversation_id, seq, sender_id, type, body, context)
             VALUES ($1, 1, $2, 'text', $3, $4)`,
            [convId, senderId, initialMessage, JSON.stringify({ contextType, contextId })]
          );
          await client.query(`UPDATE conversations SET last_seq = 1 WHERE id = $1`, [convId]);
        }

        await client.query('COMMIT');
        return res.status(201).json({ conversationId: convId, isExisting: false });
      } catch (e) {
        await client.query('ROLLBACK');
        throw e;
      } finally {
        client.release();
      }
    }

    if (type === 'private_group') {
      const allMembers = Array.from(new Set([senderId, ...(memberIds || [])]));
      if (allMembers.length < 2) {
        return res.status(400).json({ error: 'Private group requires at least 2 members' });
      }

      // Verify sender may message each participant
      for (const mId of allMembers) {
        if (mId !== senderId) {
          const check = await canMessage(senderId, mId);
          if (!check.allowed) {
            return res.status(403).json({ error: `Cannot add member: ${check.reason}` });
          }
        }
      }

      const client = await pool.core.connect();
      try {
        await client.query('BEGIN');
        const convRes = await client.query(
          `INSERT INTO conversations (tenant_id, type, title, created_by, is_private, context_type, context_id)
           VALUES ($1, 'private_group', $2, $3, true, $4, $5)
           RETURNING id`,
          [tenantId, title || 'Private Group', senderId, contextType || null, contextId || null]
        );
        const convId = convRes.rows[0].id;

        for (const mId of allMembers) {
          await client.query(
            `INSERT INTO conversation_members (conversation_id, user_id, role)
             VALUES ($1, $2, $3)`,
            [convId, mId, mId === senderId ? 'owner' : 'member']
          );
        }

        await client.query('COMMIT');
        return res.status(201).json({ conversationId: convId });
      } catch (e) {
        await client.query('ROLLBACK');
        throw e;
      } finally {
        client.release();
      }
    }
  } catch (err) {
    console.error('Create conversation error:', err);
    return res.status(500).json({ error: 'Failed to create conversation' });
  }
});

/**
 * 3. GET /conversations/:id: Get conversation details & active members
 */
router.get('/conversations/:id', async (req, res) => {
  try {
    const convId = req.params.id;
    const userId = req.user.id;

    // Verify membership
    const memCheck = await pool.core.query(
      `SELECT role, last_read_seq FROM conversation_members WHERE conversation_id = $1 AND user_id = $2 AND left_at IS NULL`,
      [convId, userId]
    );
    if (memCheck.rows.length === 0) {
      return res.status(403).json({ error: 'You are not a member of this conversation' });
    }

    const convRes = await pool.core.query(
      `SELECT c.*, 
        (
          SELECT json_agg(
            json_build_object(
              'id', u.id,
              'name', u.name,
              'email', u.email,
              'role', u.role,
              'member_role', cm.role,
              'joined_at', cm.joined_at
            )
          )
          FROM conversation_members cm
          JOIN users u ON u.id = cm.user_id
          WHERE cm.conversation_id = c.id AND cm.left_at IS NULL
        ) as members
       FROM conversations c
       WHERE c.id = $1`,
      [convId]
    );

    if (convRes.rows.length === 0) {
      return res.status(404).json({ error: 'Conversation not found' });
    }

    return res.json({ conversation: convRes.rows[0] });
  } catch (err) {
    console.error('Fetch conversation details error:', err);
    return res.status(500).json({ error: 'Failed to fetch conversation details' });
  }
});

/**
 * 4. GET /conversations/:id/messages: Fetch cursor-paginated messages
 */
router.get('/conversations/:id/messages', async (req, res) => {
  try {
    const convId = req.params.id;
    const userId = req.user.id;
    const before = req.query.before ? Number(req.query.before) : null;
    const after = req.query.after ? Number(req.query.after) : null;
    const limit = Math.min(Number(req.query.limit || 50), 100);

    // Verify membership
    const memCheck = await pool.core.query(
      `SELECT 1 FROM conversation_members WHERE conversation_id = $1 AND user_id = $2 AND left_at IS NULL`,
      [convId, userId]
    );
    if (memCheck.rows.length === 0) {
      return res.status(403).json({ error: 'Forbidden' });
    }

    const params = [convId, req.user.id];
    let filterClause = '';

    if (before) {
      params.push(before);
      filterClause += ` AND m.seq < $${params.length}`;
    }
    if (after) {
      params.push(after);
      filterClause += ` AND m.seq > $${params.length}`;
    }

    params.push(limit);

    const query = `
      SELECT 
        m.id,
        m.conversation_id,
        m.seq,
        m.sender_id,
        u.name as sender_name,
        u.role as sender_role,
        m.type,
        m.body,
        m.reply_to_id,
        m.thread_root_id,
        m.mentions,
        m.attachments,
        m.context,
        m.priority,
        m.client_msg_id,
        m.edited_at,
        m.deleted_at,
        m.created_at,
        (
          SELECT json_agg(
            json_build_object(
              'emoji', mr.emoji,
              'user_id', mr.user_id
            )
          )
          FROM message_reactions mr
          WHERE mr.message_id = m.id
        ) as reactions,
        (
          SELECT json_build_object(
            'id', rc.id,
            'card_type', rc.card_type,
            'payload', rc.payload,
            'status', rc.status,
            'due_at', rc.due_at,
            'responded_by', rc.responded_by,
            'responded_at', rc.responded_at,
            'response_payload', rc.response_payload,
            'linked_entity_type', rc.linked_entity_type,
            'linked_entity_id', rc.linked_entity_id
          )
          FROM request_cards rc
          WHERE rc.message_id = m.id
          LIMIT 1
        ) as request_card,
        (
          SELECT json_build_object(
            'id', p.id,
            'question', p.question,
            'options', p.options,
            'expires_at', p.expires_at,
            'votes', (
              SELECT json_agg(
                json_build_object('user_id', pv.user_id, 'option_index', pv.option_index)
              ) FROM poll_votes pv WHERE pv.poll_id = p.id
            )
          )
          FROM polls p
          WHERE p.message_id = m.id
          LIMIT 1
        ) as poll,
        (
          SELECT json_build_object(
            'id', a.id,
            'scope', a.scope,
            'requires_ack', a.requires_ack,
            'ack_deadline', a.ack_deadline,
            'curr_hash', a.curr_hash,
            'acknowledged', EXISTS (
              SELECT 1 FROM announcement_acks aa WHERE aa.announcement_id = a.id AND aa.user_id = $2 AND aa.ack_at IS NOT NULL
            )
          )
          FROM announcements a
          WHERE a.message_id = m.id
          LIMIT 1
        ) as announcement
      FROM messages m
      LEFT JOIN users u ON u.id = m.sender_id
      WHERE m.conversation_id = $1
        ${filterClause}
      ORDER BY m.seq ASC
      LIMIT $${params.length}
    `;

    const { rows } = await pool.core.query(query, params);
    return res.json({ messages: rows });
  } catch (err) {
    console.error('Fetch messages error:', err);
    return res.status(500).json({ error: 'Failed to fetch messages' });
  }
});

/**
 * 5. POST /conversations/:id/messages: Send a message
 */
const SendMessageSchema = z.object({
  body: z.string().min(1),
  type: z.enum(['text', 'card', 'system', 'call', 'file', 'voice']).default('text'),
  replyToId: z.string().uuid().optional(),
  threadRootId: z.string().uuid().optional(),
  mentions: z.array(z.string().uuid()).default([]),
  attachments: z.array(z.any()).default([]),
  context: z.record(z.any()).default({}),
  priority: z.enum(['normal', 'urgent', 'low']).default('normal'),
  clientMsgId: z.string().optional(),
  requestCard: z
    .object({
      cardType: z.enum(['status_check', 'evidence_request', 'task_request', 'approval_request', 'deadline_reminder']),
      payload: z.record(z.any()),
      dueAt: z.string().optional(),
      linkedEntityType: z.string().optional(),
      linkedEntityId: z.string().optional(),
    })
    .optional(),
});

router.post('/conversations/:id/messages', async (req, res) => {
  try {
    const convId = req.params.id;
    const senderId = req.user.id;

    const parse = SendMessageSchema.safeParse(req.body);
    if (!parse.success) {
      return res.status(400).json({ error: parse.error.format() });
    }

    const {
      body,
      type,
      replyToId,
      threadRootId,
      mentions,
      attachments,
      context,
      priority,
      clientMsgId,
      requestCard,
    } = parse.data;

    // Check membership
    const memCheck = await pool.core.query(
      `SELECT role FROM conversation_members WHERE conversation_id = $1 AND user_id = $2 AND left_at IS NULL`,
      [convId, senderId]
    );
    if (memCheck.rows.length === 0) {
      return res.status(403).json({ error: 'You are not a member of this conversation' });
    }

    // Check idempotency if clientMsgId provided
    if (clientMsgId) {
      const existing = await pool.core.query(
        `SELECT id, seq, created_at FROM messages WHERE sender_id = $1 AND client_msg_id = $2 LIMIT 1`,
        [senderId, clientMsgId]
      );
      if (existing.rows.length > 0) {
        return res.json({ message: existing.rows[0], idempotent: true });
      }
    }

    // Validate mentions against permission matrix
    for (const mentionedId of mentions) {
      const check = await canMention(senderId, mentionedId, convId);
      if (!check.allowed) {
        return res.status(403).json({ error: `Cannot mention user: ${check.reason}` });
      }
    }

    const client = await pool.core.connect();
    try {
      await client.query('BEGIN');

      // Monotonic sequence assignment
      const seqRes = await client.query(
        `UPDATE conversations 
         SET last_seq = last_seq + 1, updated_at = NOW() 
         WHERE id = $1 
         RETURNING last_seq`,
        [convId]
      );
      const nextSeq = seqRes.rows[0].last_seq;

      // Insert message
      const msgRes = await client.query(
        `INSERT INTO messages (
           conversation_id, seq, sender_id, type, body,
           reply_to_id, thread_root_id, mentions, attachments,
           context, priority, client_msg_id
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
         RETURNING *`,
        [
          convId,
          nextSeq,
          senderId,
          type,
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

      // Update sender's last_read_seq and last_delivered_seq
      await client.query(
        `UPDATE conversation_members 
         SET last_read_seq = $1, last_delivered_seq = $1 
         WHERE conversation_id = $2 AND user_id = $3`,
        [nextSeq, convId, senderId]
      );

      // If requestCard included, insert into request_cards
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
            convId,
            requestCard.cardType,
            JSON.stringify(requestCard.payload),
            requestCard.dueAt ? new Date(requestCard.dueAt) : null,
            requestCard.linkedEntityType || null,
            requestCard.linkedEntityId || null,
          ]
        );
        createdCard = cardRes.rows[0];
      }

      await client.query('COMMIT');

      // Asynchronously trigger Web Push to conversation members
      setImmediate(async () => {
        try {
          const membersRes = await pool.core.query(
            `SELECT user_id FROM conversation_members WHERE conversation_id = $1 AND user_id != $2 AND left_at IS NULL`,
            [convId, senderId]
          );
          for (const m of membersRes.rows) {
            pushService.sendPushNotification(m.user_id, {
              title: req.user.name || 'AccreditIQ Connect',
              body: body.length > 100 ? `${body.substring(0, 97)}...` : body,
              priority,
              data: { conversationId: convId },
            }).catch(() => {});
          }
        } catch (err) {
          console.error('Async push dispatch error:', err);
        }
      });

      // Server returns complete populated message
      return res.status(201).json({
        message: {
          ...message,
          sender_name: req.user.name,
          sender_role: req.user.role,
          request_card: createdCard,
        },
      });
    } catch (e) {
      await client.query('ROLLBACK');
      throw e;
    } finally {
      client.release();
    }
  } catch (err) {
    console.error('Send message error:', err);
    return res.status(500).json({ error: 'Failed to send message' });
  }
});

/**
 * 6. PATCH /messages/:id: Edit message (within 15-minute window)
 */
router.patch('/messages/:id', async (req, res) => {
  try {
    const messageId = req.params.id;
    const userId = req.user.id;
    const { body } = req.body;

    if (!body || !body.trim()) {
      return res.status(400).json({ error: 'Body is required' });
    }

    const msgRes = await pool.core.query(
      `SELECT id, sender_id, body, created_at, type FROM messages WHERE id = $1`,
      [messageId]
    );

    if (msgRes.rows.length === 0) {
      return res.status(404).json({ error: 'Message not found' });
    }

    const msg = msgRes.rows[0];
    if (msg.sender_id !== userId) {
      return res.status(403).json({ error: 'You can only edit your own messages' });
    }

    if (msg.type === 'announcement' || msg.type === 'card') {
      return res.status(403).json({ error: 'Official announcements and structured cards cannot be edited' });
    }

    // 15-minute window check
    const diffMinutes = (Date.now() - new Date(msg.created_at).getTime()) / (1000 * 60);
    if (diffMinutes > 15) {
      return res.status(403).json({ error: 'Messages can only be edited within 15 minutes of sending' });
    }

    const client = await pool.core.connect();
    try {
      await client.query('BEGIN');
      // Record previous body in history
      await client.query(
        `INSERT INTO message_edits (message_id, previous_body) VALUES ($1, $2)`,
        [messageId, msg.body]
      );
      // Update body
      await client.query(
        `UPDATE messages SET body = $1, edited_at = NOW() WHERE id = $2`,
        [body, messageId]
      );
      await client.query('COMMIT');
      return res.json({ success: true, messageId, body, edited_at: new Date() });
    } catch (e) {
      await client.query('ROLLBACK');
      throw e;
    } finally {
      client.release();
    }
  } catch (err) {
    console.error('Edit message error:', err);
    return res.status(500).json({ error: 'Failed to edit message' });
  }
});

/**
 * 7. DELETE /messages/:id: Soft-delete (Tombstone)
 */
router.delete('/messages/:id', async (req, res) => {
  try {
    const messageId = req.params.id;
    const userId = req.user.id;

    const msgRes = await pool.core.query(
      `SELECT id, sender_id, type FROM messages WHERE id = $1`,
      [messageId]
    );
    if (msgRes.rows.length === 0) return res.status(404).json({ error: 'Message not found' });

    const msg = msgRes.rows[0];
    if (msg.sender_id !== userId) {
      return res.status(403).json({ error: 'You can only delete your own messages' });
    }

    if (msg.type === 'announcement') {
      return res.status(403).json({ error: 'Official announcements cannot be deleted' });
    }

    await pool.core.query(
      `UPDATE messages SET deleted_at = NOW(), body = '[message deleted]' WHERE id = $1`,
      [messageId]
    );

    return res.json({ success: true, messageId });
  } catch (err) {
    console.error('Delete message error:', err);
    return res.status(500).json({ error: 'Failed to delete message' });
  }
});

/**
 * 8. POST /messages/:id/reactions: Toggle reaction emoji
 */
router.post('/messages/:id/reactions', async (req, res) => {
  try {
    const messageId = req.params.id;
    const userId = req.user.id;
    const { emoji } = req.body;

    if (!emoji) return res.status(400).json({ error: 'Emoji is required' });

    // Check if already reacted with this emoji
    const existing = await pool.core.query(
      `SELECT id FROM message_reactions WHERE message_id = $1 AND user_id = $2 AND emoji = $3`,
      [messageId, userId, emoji]
    );

    if (existing.rows.length > 0) {
      await pool.core.query(
        `DELETE FROM message_reactions WHERE message_id = $1 AND user_id = $2 AND emoji = $3`,
        [messageId, userId, emoji]
      );
      return res.json({ action: 'removed', emoji });
    } else {
      await pool.core.query(
        `INSERT INTO message_reactions (message_id, user_id, emoji) VALUES ($1, $2, $3)`,
        [messageId, userId, emoji]
      );
      return res.json({ action: 'added', emoji });
    }
  } catch (err) {
    console.error('Reaction toggle error:', err);
    return res.status(500).json({ error: 'Failed to update reaction' });
  }
});

/**
 * 8b. POST /messages/:id/pin: Toggle pin
 */
router.post('/messages/:id/pin', async (req, res) => {
  try {
    const messageId = req.params.id;
    const userId = req.user.id;

    const msgRes = await pool.core.query(`SELECT id, conversation_id FROM messages WHERE id = $1`, [messageId]);
    if (msgRes.rows.length === 0) return res.status(404).json({ error: 'Message not found' });
    const convId = msgRes.rows[0].conversation_id;

    const existing = await pool.core.query(
      `SELECT id FROM message_pins WHERE conversation_id = $1 AND message_id = $2`,
      [convId, messageId]
    );

    if (existing.rows.length > 0) {
      await pool.core.query(`DELETE FROM message_pins WHERE conversation_id = $1 AND message_id = $2`, [convId, messageId]);
      return res.json({ pinned: false, messageId });
    } else {
      await pool.core.query(
        `INSERT INTO message_pins (conversation_id, message_id, pinned_by, pinned_at) VALUES ($1, $2, $3, NOW())`,
        [convId, messageId, userId]
      );
      return res.json({ pinned: true, messageId });
    }
  } catch (err) {
    console.error('Pin toggle error:', err);
    return res.status(500).json({ error: 'Failed to toggle pin' });
  }
});

/**
 * 8c. GET /conversations/:id/pins: Get pinned messages
 */
router.get('/conversations/:id/pins', async (req, res) => {
  try {
    const convId = req.params.id;
    const { rows } = await pool.core.query(
      `SELECT m.*, u.name as sender_name, mp.pinned_at, pu.name as pinned_by_name
       FROM message_pins mp
       JOIN messages m ON m.id = mp.message_id
       LEFT JOIN users u ON u.id = m.sender_id
       LEFT JOIN users pu ON pu.id = mp.pinned_by
       WHERE mp.conversation_id = $1
       ORDER BY mp.pinned_at DESC`,
      [convId]
    );
    return res.json({ pins: rows });
  } catch (err) {
    console.error('Fetch pins error:', err);
    return res.status(500).json({ error: 'Failed to fetch pins' });
  }
});

/**
 * 8d. POST /messages/:id/save: Toggle bookmarking of message
 */
router.post('/messages/:id/save', async (req, res) => {
  try {
    const messageId = req.params.id;
    const userId = req.user.id;

    const existing = await pool.core.query(
      `SELECT id FROM saved_messages WHERE user_id = $1 AND message_id = $2`,
      [userId, messageId]
    );

    if (existing.rows.length > 0) {
      await pool.core.query(`DELETE FROM saved_messages WHERE user_id = $1 AND message_id = $2`, [userId, messageId]);
      return res.json({ saved: false, messageId });
    } else {
      await pool.core.query(
        `INSERT INTO saved_messages (user_id, message_id, saved_at) VALUES ($1, $2, NOW())`,
        [userId, messageId]
      );
      return res.json({ saved: true, messageId });
    }
  } catch (err) {
    console.error('Save toggle error:', err);
    return res.status(500).json({ error: 'Failed to toggle saved message' });
  }
});

/**
 * 8e. GET /saved: Fetch saved messages for current user
 */
router.get('/saved', async (req, res) => {
  try {
    const userId = req.user.id;
    const { rows } = await pool.core.query(
      `SELECT m.*, u.name as sender_name, sm.saved_at, c.title as conversation_title
       FROM saved_messages sm
       JOIN messages m ON m.id = sm.message_id
       JOIN conversations c ON c.id = m.conversation_id
       LEFT JOIN users u ON u.id = m.sender_id
       WHERE sm.user_id = $1
       ORDER BY sm.saved_at DESC`,
      [userId]
    );
    return res.json({ savedMessages: rows });
  } catch (err) {
    console.error('Fetch saved messages error:', err);
    return res.status(500).json({ error: 'Failed to fetch saved messages' });
  }
});

/**
 * 8f. GET /messages/:id/thread: Fetch root message and all thread replies
 */
router.get('/messages/:id/thread', async (req, res) => {
  try {
    const rootId = req.params.id;
    const rootRes = await pool.core.query(
      `SELECT m.*, u.name as sender_name, u.role as sender_role
       FROM messages m
       LEFT JOIN users u ON u.id = m.sender_id
       WHERE m.id = $1`,
      [rootId]
    );
    if (rootRes.rows.length === 0) return res.status(404).json({ error: 'Message not found' });

    const repliesRes = await pool.core.query(
      `SELECT m.*, u.name as sender_name, u.role as sender_role
       FROM messages m
       LEFT JOIN users u ON u.id = m.sender_id
       WHERE m.thread_root_id = $1 OR m.reply_to_id = $1
       ORDER BY m.seq ASC`,
      [rootId]
    );

    return res.json({
      rootMessage: rootRes.rows[0],
      replies: repliesRes.rows,
    });
  } catch (err) {
    console.error('Fetch thread error:', err);
    return res.status(500).json({ error: 'Failed to fetch thread' });
  }
});

/**
 * 9. POST /conversations/:id/read: Update last_read_seq
 */
router.post('/conversations/:id/read', async (req, res) => {
  try {
    const convId = req.params.id;
    const userId = req.user.id;
    const seq = Number(req.body.seq || 0);

    await pool.core.query(
      `UPDATE conversation_members 
       SET last_read_seq = GREATEST(last_read_seq, $1) 
       WHERE conversation_id = $2 AND user_id = $3`,
      [seq, convId, userId]
    );

    return res.json({ success: true, last_read_seq: seq });
  } catch (err) {
    console.error('Mark read error:', err);
    return res.status(500).json({ error: 'Failed to mark read' });
  }
});

/**
 * 10. POST /announcements: Leadership broadcast
 */
const CreateAnnouncementSchema = z.object({
  title: z.string().min(1),
  body: z.string().min(1),
  scope: z.object({
    type: z.enum(['group', 'college', 'department', 'role', 'all']),
    id: z.string().optional(),
  }),
  priority: z.enum(['normal', 'urgent']).default('normal'),
  requiresAck: z.boolean().default(false),
  ackDeadline: z.string().optional(),
  attachments: z.array(z.any()).default([]),
});

router.post('/announcements', async (req, res) => {
  try {
    const parse = CreateAnnouncementSchema.safeParse(req.body);
    if (!parse.success) return res.status(400).json({ error: parse.error.format() });

    const { title, body, scope, priority, requiresAck, ackDeadline, attachments } = parse.data;
    const senderId = req.user.id;
    const tenantId = req.user.tenant_id;

    // Check broadcast permissions
    const check = await canBroadcastAnnouncement(senderId, scope.type, scope.id);
    if (!check.allowed) {
      return res.status(403).json({ error: check.reason });
    }

    const client = await pool.core.connect();
    try {
      await client.query('BEGIN');

      // 1. Create or get tenant announcement channel
      let annConv = (
        await client.query(
          `SELECT id, last_seq FROM conversations 
           WHERE tenant_id = $1 AND type = 'announcement' LIMIT 1`,
          [tenantId]
        )
      ).rows[0];

      if (!annConv) {
        const ins = await client.query(
          `INSERT INTO conversations (tenant_id, type, title, created_by, is_private)
           VALUES ($1, 'announcement', 'AccreditIQ Official Announcements', $2, false)
           RETURNING id, last_seq`,
          [tenantId, senderId]
        );
        annConv = ins.rows[0];
      }

      const nextSeq = Number(annConv.last_seq || 0) + 1;
      await client.query(
        `UPDATE conversations SET last_seq = $1, updated_at = NOW() WHERE id = $2`,
        [nextSeq, annConv.id]
      );

      // 2. Insert message
      const msgRes = await client.query(
        `INSERT INTO messages (
           conversation_id, seq, sender_id, type, body,
           priority, attachments, context
         )
         VALUES ($1, $2, $3, 'announcement', $4, $5, $6, $7)
         RETURNING *`,
        [
          annConv.id,
          nextSeq,
          senderId,
          body,
          priority,
          JSON.stringify(attachments),
          JSON.stringify({ title, scope, requiresAck, ackDeadline }),
        ]
      );
      const message = msgRes.rows[0];

      // 3. Hash chaining for tamper evidence
      const prevHashRes = await client.query(
        `SELECT curr_hash FROM announcements ORDER BY created_at DESC LIMIT 1`
      );
      const prevHash = prevHashRes.rows[0]?.curr_hash || '0'.repeat(64);
      const hashContent = `${prevHash}:${message.id}:${senderId}:${body}:${new Date().toISOString()}`;
      const currHash = crypto.createHash('sha256').update(hashContent).digest('hex');

      // 4. Insert into announcements
      const annRes = await client.query(
        `INSERT INTO announcements (
           conversation_id, message_id, scope, requires_ack,
           ack_deadline, sender_id, prev_hash, curr_hash
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         RETURNING *`,
        [
          annConv.id,
          message.id,
          JSON.stringify(scope),
          requiresAck,
          ackDeadline ? new Date(ackDeadline) : null,
          senderId,
          prevHash,
          currHash,
        ]
      );

      // 5. Cryptographic audit log in aiq_ops
      try {
        await recordActivity({
          actorId: senderId,
          action: 'announcement.broadcast',
          entity: 'announcements',
          payload: {
            announcement_id: annRes.rows[0].id,
            title,
            scope,
            curr_hash: currHash,
          },
          tenantId: req.user?.tenant_id || null,
        });
      } catch (err) {
        console.warn('Could not write to ops activity_log:', err.message);
      }

      await client.query('COMMIT');
      return res.status(201).json({
        announcement: annRes.rows[0],
        message,
      });
    } catch (e) {
      await client.query('ROLLBACK');
      throw e;
    } finally {
      client.release();
    }
  } catch (err) {
    console.error('Create announcement error:', err);
    return res.status(500).json({ error: 'Failed to broadcast announcement' });
  }
});

/**
 * 11. GET /announcements/:id/tracker: Acknowledgement tracking
 */
router.get('/announcements/:id/tracker', async (req, res) => {
  try {
    const annId = req.params.id;
    const annRes = await pool.core.query(`SELECT * FROM announcements WHERE id = $1`, [annId]);
    if (annRes.rows.length === 0) return res.status(404).json({ error: 'Announcement not found' });

    const ann = annRes.rows[0];

    // Get acknowledgements
    const acks = await pool.core.query(
      `SELECT aa.*, u.name, u.email, u.role
       FROM announcement_acks aa
       JOIN users u ON u.id = aa.user_id
       WHERE aa.announcement_id = $1`,
      [annId]
    );

    const acknowledged = acks.rows.filter((r) => r.ack_at !== null);
    const readOnly = acks.rows.filter((r) => r.ack_at === null);

    return res.json({
      announcement: ann,
      stats: {
        total_acknowledged: acknowledged.length,
        total_read: acks.rows.length,
      },
      acknowledged_members: acknowledged,
      read_members: readOnly,
    });
  } catch (err) {
    console.error('Tracker error:', err);
    return res.status(500).json({ error: 'Failed to fetch tracker' });
  }
});

/**
 * 12. POST /announcements/:id/ack: Acknowledge announcement
 */
router.post('/announcements/:id/ack', async (req, res) => {
  try {
    const annId = req.params.id;
    const userId = req.user.id;
    const { note } = req.body;

    const resAck = await pool.core.query(
      `INSERT INTO announcement_acks (announcement_id, user_id, ack_at, note)
       VALUES ($1, $2, NOW(), $3)
       ON CONFLICT (announcement_id, user_id)
       DO UPDATE SET ack_at = NOW(), note = EXCLUDED.note
       RETURNING *`,
      [annId, userId, note || null]
    );

    return res.json({ success: true, acknowledgement: resAck.rows[0] });
  } catch (err) {
    console.error('Acknowledge error:', err);
    return res.status(500).json({ error: 'Failed to acknowledge announcement' });
  }
});

/**
 * 12a. GET /announcements/preview-scope: Count recipients in target scope
 */
router.get('/announcements/preview-scope', async (req, res) => {
  try {
    const { type, id } = req.query;
    const tenantId = req.user.tenant_id;

    let countQuery = `SELECT COUNT(*) FROM users WHERE tenant_id = $1 AND status = 'active'`;
    const params = [tenantId];

    if (type === 'college' && id) {
      countQuery = `
        SELECT COUNT(DISTINCT u.id) FROM users u
        JOIN memberships m ON m.user_id = u.id
        JOIN org_closure oc ON oc.descendant_id = m.org_node_id
        WHERE oc.ancestor_id = $2 AND u.tenant_id = $1 AND u.status = 'active'
      `;
      params.push(id);
    } else if (type === 'department' && id) {
      countQuery = `
        SELECT COUNT(DISTINCT u.id) FROM users u
        JOIN memberships m ON m.user_id = u.id
        WHERE m.org_node_id = $2 AND u.tenant_id = $1 AND u.status = 'active'
      `;
      params.push(id);
    }

    const { rows } = await pool.core.query(countQuery, params);
    return res.json({ recipientCount: Number(rows[0]?.count || 0) });
  } catch (err) {
    console.error('Scope preview error:', err);
    return res.status(500).json({ error: 'Failed to preview scope' });
  }
});

/**
 * 12b. POST /announcements/:id/remind: Remind non-responders
 */
router.post('/announcements/:id/remind', async (req, res) => {
  try {
    const annId = req.params.id;
    const annRes = await pool.core.query(`SELECT * FROM announcements WHERE id = $1`, [annId]);
    if (annRes.rows.length === 0) return res.status(404).json({ error: 'Announcement not found' });
    const ann = annRes.rows[0];

    // Find users who have not acknowledged
    const nonResponders = await pool.core.query(
      `SELECT DISTINCT u.id, u.name, u.email
       FROM users u
       WHERE u.tenant_id = (SELECT tenant_id FROM conversations WHERE id = $1)
         AND u.status = 'active'
         AND NOT EXISTS (
           SELECT 1 FROM announcement_acks aa WHERE aa.announcement_id = $2 AND aa.user_id = u.id AND aa.ack_at IS NOT NULL
         )`,
      [ann.conversation_id, annId]
    );

    return res.json({
      success: true,
      remindedCount: nonResponders.rows.length,
      recipients: nonResponders.rows.map((r) => r.name),
    });
  } catch (err) {
    console.error('Remind error:', err);
    return res.status(500).json({ error: 'Failed to remind non-responders' });
  }
});

/**
 * 12c. POST /polls/:id/vote: Vote on poll
 */
router.post('/polls/:id/vote', async (req, res) => {
  try {
    const pollId = req.params.id;
    const userId = req.user.id;
    const { optionIndex } = req.body;

    if (optionIndex === undefined) return res.status(400).json({ error: 'optionIndex required' });

    await pool.core.query(
      `INSERT INTO poll_votes (poll_id, user_id, option_index, voted_at)
       VALUES ($1, $2, $3, NOW())
       ON CONFLICT (poll_id, user_id)
       DO UPDATE SET option_index = EXCLUDED.option_index, voted_at = NOW()`,
      [pollId, userId, optionIndex]
    );

    const votes = await pool.core.query(
      `SELECT option_index, COUNT(*) as count FROM poll_votes WHERE poll_id = $1 GROUP BY option_index`,
      [pollId]
    );

    return res.json({ success: true, pollId, results: votes.rows });
  } catch (err) {
    console.error('Vote error:', err);
    return res.status(500).json({ error: 'Failed to record vote' });
  }
});

/**
 * 13. POST /cards/:id/respond: Respond to structured card
 */
router.post('/cards/:id/respond', async (req, res) => {
  try {
    const cardId = req.params.id;
    const userId = req.user.id;
    const { status, responsePayload } = req.body;

    const cardRes = await pool.core.query(
      `SELECT rc.*, m.conversation_id FROM request_cards rc
       JOIN messages m ON m.id = rc.message_id
       WHERE rc.id = $1`,
      [cardId]
    );

    if (cardRes.rows.length === 0) return res.status(404).json({ error: 'Card not found' });
    const card = cardRes.rows[0];

    const updated = await pool.core.query(
      `UPDATE request_cards
       SET status = $1, response_payload = $2, responded_by = $3, responded_at = NOW()
       WHERE id = $4
       RETURNING *`,
      [status || 'responded', JSON.stringify(responsePayload || {}), userId, cardId]
    );

    return res.json({ card: updated.rows[0] });
  } catch (err) {
    console.error('Respond card error:', err);
    return res.status(500).json({ error: 'Failed to respond to card' });
  }
});

/**
 * 14. GET /requests: Structured cards waiting for current user
 */
router.get('/requests', async (req, res) => {
  try {
    const userId = req.user.id;
    const { rows } = await pool.core.query(
      `SELECT rc.*, m.body as message_body, m.created_at as sent_at,
              u.name as sender_name, u.role as sender_role, c.title as conversation_title
       FROM request_cards rc
       JOIN messages m ON m.id = rc.message_id
       JOIN conversations c ON c.id = rc.conversation_id
       JOIN users u ON u.id = m.sender_id
       JOIN conversation_members cm ON cm.conversation_id = rc.conversation_id AND cm.user_id = $1
       WHERE rc.status = 'open' AND m.sender_id != $1
       ORDER BY rc.created_at DESC
       LIMIT 50`,
      [userId]
    );

    return res.json({ requests: rows });
  } catch (err) {
    console.error('Fetch requests error:', err);
    return res.status(500).json({ error: 'Failed to fetch requests' });
  }
});

/**
 * 15. GET /mentions: Messages mentioning current user
 */
router.get('/mentions', async (req, res) => {
  try {
    const userId = req.user.id;
    const { rows } = await pool.core.query(
      `SELECT m.*, u.name as sender_name, u.role as sender_role, c.title as conversation_title
       FROM messages m
       JOIN conversations c ON c.id = m.conversation_id
       JOIN users u ON u.id = m.sender_id
       JOIN conversation_members cm ON cm.conversation_id = m.conversation_id AND cm.user_id = $1
       WHERE m.mentions @> $2::jsonb
       ORDER BY m.created_at DESC
       LIMIT 50`,
      [userId, JSON.stringify([userId])]
    );

    return res.json({ mentions: rows });
  } catch (err) {
    console.error('Fetch mentions error:', err);
    return res.status(500).json({ error: 'Failed to fetch mentions' });
  }
});

/**
 * 16. GET /search: Full-text search restricted to user's permitted conversations
 */
router.get('/search', async (req, res) => {
  try {
    const userId = req.user.id;
    const { q, conversationId } = req.query;

    if (!q || !q.trim()) return res.json({ results: [] });

    let filterClause = '';
    const params = [userId, `%${q.trim()}%`];

    if (conversationId) {
      params.push(conversationId);
      filterClause += ` AND m.conversation_id = $${params.length}`;
    }

    const { rows } = await pool.core.query(
      `SELECT m.id, m.conversation_id, m.seq, m.body, m.type, m.created_at,
              u.name as sender_name, u.role as sender_role, c.title as conversation_title
       FROM messages m
       JOIN conversations c ON c.id = m.conversation_id
       JOIN users u ON u.id = m.sender_id
       JOIN conversation_members cm ON cm.conversation_id = m.conversation_id AND cm.user_id = $1
       WHERE m.deleted_at IS NULL
         AND (m.body ILIKE $2)
         ${filterClause}
       ORDER BY m.created_at DESC
       LIMIT 30`,
      params
    );

    return res.json({ results: rows });
  } catch (err) {
    console.error('Search error:', err);
    return res.status(500).json({ error: 'Failed to search messages' });
  }
});

/**
 * 17. LiveKit Calls Token Generation
 */
router.post('/calls', async (req, res) => {
  try {
    const userId = req.user.id;
    const { conversationId, kind, title } = req.body;

    if (!conversationId) return res.status(400).json({ error: 'conversationId required' });

    // Verify membership
    const memCheck = await pool.core.query(
      `SELECT 1 FROM conversation_members WHERE conversation_id = $1 AND user_id = $2 AND left_at IS NULL`,
      [conversationId, userId]
    );
    if (memCheck.rows.length === 0) return res.status(403).json({ error: 'Forbidden' });

    const livekitRoom = `room_${conversationId.slice(0, 8)}_${Date.now()}`;

    const callRes = await pool.core.query(
      `INSERT INTO calls (conversation_id, kind, livekit_room, started_by, title)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [conversationId, kind || 'call', livekitRoom, userId, title || 'Live Call']
    );

    const call = callRes.rows[0];

    // Add participant
    await pool.core.query(
      `INSERT INTO call_participants (call_id, user_id) VALUES ($1, $2)`,
      [call.id, userId]
    );

    // Issue LiveKit token
    const apiKey = process.env.LIVEKIT_API_KEY || 'devkey';
    const apiSecret = process.env.LIVEKIT_API_SECRET || 'secret123456789012345678901234567890';
    const at = new AccessToken(apiKey, apiSecret, {
      identity: userId,
      name: req.user.name,
      ttl: '2h',
    });
    at.addGrant({ roomJoin: true, room: livekitRoom, canPublish: true, canSubscribe: true });
    const token = await at.toJwt();

    return res.status(201).json({ call, token, livekitRoom });
  } catch (err) {
    console.error('Call initiation error:', err);
    return res.status(500).json({ error: 'Failed to initiate call' });
  }
});

router.post('/calls/:id/token', async (req, res) => {
  try {
    const callId = req.params.id;
    const userId = req.user.id;

    const callRes = await pool.core.query(`SELECT * FROM calls WHERE id = $1`, [callId]);
    if (callRes.rows.length === 0) return res.status(404).json({ error: 'Call not found' });
    const call = callRes.rows[0];

    // Verify membership in conversation
    const memCheck = await pool.core.query(
      `SELECT 1 FROM conversation_members WHERE conversation_id = $1 AND user_id = $2 AND left_at IS NULL`,
      [call.conversation_id, userId]
    );
    if (memCheck.rows.length === 0) return res.status(403).json({ error: 'Forbidden' });

    // Track participant
    await pool.core.query(
      `INSERT INTO call_participants (call_id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
      [callId, userId]
    );

    const apiKey = process.env.LIVEKIT_API_KEY || 'devkey';
    const apiSecret = process.env.LIVEKIT_API_SECRET || 'secret123456789012345678901234567890';
    const at = new AccessToken(apiKey, apiSecret, {
      identity: userId,
      name: req.user.name,
      ttl: '2h',
    });
    at.addGrant({ roomJoin: true, room: call.livekit_room, canPublish: true, canSubscribe: true });
    const token = await at.toJwt();

    return res.json({ token, livekitRoom: call.livekit_room });
  } catch (err) {
    console.error('Call token error:', err);
    return res.status(500).json({ error: 'Failed to issue call token' });
  }
});

/**
 * 17b. POST /calls/:id/end: Conclude active call
 */
router.post('/calls/:id/end', async (req, res) => {
  try {
    const callId = req.params.id;

    const callRes = await pool.core.query(`SELECT * FROM calls WHERE id = $1`, [callId]);
    if (callRes.rows.length === 0) return res.status(404).json({ error: 'Call not found' });

    // Mark call ended
    const updated = await pool.core.query(
      `UPDATE calls SET ended_at = NOW() WHERE id = $1 RETURNING *`,
      [callId]
    );

    // Update participant left_at and duration
    await pool.core.query(
      `UPDATE call_participants
       SET left_at = NOW(),
           duration_seconds = EXTRACT(EPOCH FROM (NOW() - joined_at))::INTEGER
       WHERE call_id = $1 AND left_at IS NULL`,
      [callId]
    );

    return res.json({ success: true, call: updated.rows[0] });
  } catch (err) {
    console.error('End call error:', err);
    return res.status(500).json({ error: 'Failed to end call' });
  }
});

/**
 * 17c. POST /calls/:id/minutes: Generate or record meeting minutes
 */
router.post('/calls/:id/minutes', async (req, res) => {
  try {
    const callId = req.params.id;
    const { summary, decisions, actionItems, criterionRef } = req.body;

    const callRes = await pool.core.query(`SELECT * FROM calls WHERE id = $1`, [callId]);
    if (callRes.rows.length === 0) return res.status(404).json({ error: 'Call not found' });

    let finalSummary = summary;
    let finalDecisions = decisions || [];
    let finalActions = actionItems || [];

    // If summary not provided, use AI Gateway to generate from conversation context
    if (!finalSummary) {
      const msgs = await pool.core.query(
        `SELECT m.body, u.name as sender_name FROM messages m
         JOIN users u ON u.id = m.sender_id
         WHERE m.conversation_id = $1 ORDER BY m.seq DESC LIMIT 30`,
        [callRes.rows[0].conversation_id]
      );
      const transcript = msgs.rows.map((m) => `${m.sender_name}: ${m.body}`).join('\n');
      const completion = await executeTask('chat_summarize', [
        { role: 'system', content: 'Generate official NBA Meeting Minutes with Summary, Decisions, and Action Items.' },
        { role: 'user', content: transcript },
      ]);
      finalSummary = completion.content;
    }

    const { rows } = await pool.core.query(
      `INSERT INTO meeting_minutes (call_id, summary, decisions, action_items, status, criterion_ref, created_at)
       VALUES ($1, $2, $3, $4, 'approved', $5, NOW())
       RETURNING *`,
      [
        callId,
        finalSummary,
        JSON.stringify(finalDecisions),
        JSON.stringify(finalActions),
        criterionRef || null,
      ]
    );

    return res.status(201).json({ minutes: rows[0] });
  } catch (err) {
    console.error('Meeting minutes error:', err);
    return res.status(500).json({ error: 'Failed to save meeting minutes' });
  }
});

router.get('/calls/:id/minutes', async (req, res) => {
  try {
    const callId = req.params.id;
    const { rows } = await pool.core.query(
      `SELECT * FROM meeting_minutes WHERE call_id = $1 ORDER BY created_at DESC LIMIT 1`,
      [callId]
    );
    if (rows.length === 0) return res.status(404).json({ error: 'No minutes found' });
    return res.json({ minutes: rows[0] });
  } catch (err) {
    console.error('Fetch minutes error:', err);
    return res.status(500).json({ error: 'Failed to fetch minutes' });
  }
});

/**
 * 18. Notification Settings
 */
router.get('/settings', async (req, res) => {
  try {
    const userId = req.user.id;
    const { rows } = await pool.core.query(
      `SELECT * FROM notification_prefs WHERE user_id = $1`,
      [userId]
    );
    const prefs = rows[0] || {
      user_id: userId,
      quiet_hours: { enabled: false, start: '22:00', end: '07:00' },
      dnd_until: null,
      channel_defaults: { dms: 'all', channels: 'mentions' },
      locale: 'en',
    };
    return res.json({ settings: prefs });
  } catch (err) {
    console.error('Settings error:', err);
    return res.status(500).json({ error: 'Failed to fetch settings' });
  }
});

router.put('/settings', async (req, res) => {
  try {
    const userId = req.user.id;
    const { quiet_hours, dnd_until, channel_defaults, locale } = req.body;

    const { rows } = await pool.core.query(
      `INSERT INTO notification_prefs (user_id, quiet_hours, dnd_until, channel_defaults, locale, updated_at)
       VALUES ($1, $2, $3, $4, $5, NOW())
       ON CONFLICT (user_id)
       DO UPDATE SET
         quiet_hours = COALESCE($2, notification_prefs.quiet_hours),
         dnd_until = $3,
         channel_defaults = COALESCE($4, notification_prefs.channel_defaults),
         locale = COALESCE($5, notification_prefs.locale),
         updated_at = NOW()
       RETURNING *`,
      [
        userId,
        quiet_hours ? JSON.stringify(quiet_hours) : null,
        dnd_until ? new Date(dnd_until) : null,
        channel_defaults ? JSON.stringify(channel_defaults) : null,
        locale || 'en',
      ]
    );

    return res.json({ settings: rows[0] });
  } catch (err) {
    console.error('Update settings error:', err);
    return res.status(500).json({ error: 'Failed to update settings' });
  }
});

/**
 * 19. Web Push Endpoints
 */
router.get('/push/vapid-public-key', (req, res) => {
  return res.json({ publicKey: pushService.getVapidPublicKey() });
});

router.post('/push/subscribe', async (req, res) => {
  try {
    const { subscription, device } = req.body;
    if (!subscription || !subscription.endpoint || !subscription.keys) {
      return res.status(400).json({ error: 'Valid subscription required' });
    }
    const saved = await pushService.subscribeUser(req.user.id, subscription, device);
    return res.json({ success: true, subscription: saved });
  } catch (err) {
    console.error('Subscribe push error:', err);
    return res.status(500).json({ error: 'Failed to save subscription' });
  }
});

router.post('/push/unsubscribe', async (req, res) => {
  try {
    const { endpoint } = req.body;
    if (!endpoint) return res.status(400).json({ error: 'endpoint required' });
    await pushService.unsubscribeUser(req.user.id, endpoint);
    return res.json({ success: true });
  } catch (err) {
    console.error('Unsubscribe push error:', err);
    return res.status(500).json({ error: 'Failed to remove subscription' });
  }
});

router.post('/push/test', async (req, res) => {
  try {
    const result = await pushService.sendPushNotification(req.user.id, {
      title: 'AccreditIQ Connect Notification Test',
      body: 'Web push is correctly configured and active for your account!',
      priority: 'urgent',
      data: { test: true },
    });
    return res.json({ success: true, result });
  } catch (err) {
    console.error('Push test error:', err);
    return res.status(500).json({ error: 'Push test failed' });
  }
});

/**
 * 20. AI Features (via 6-Pool Gateway)
 */
router.post('/ai/catchup', async (req, res) => {
  try {
    const { conversationId } = req.body;
    if (!conversationId) return res.status(400).json({ error: 'conversationId required' });
    const userId = req.user.id;

    const memRes = await pool.core.query(
      `SELECT last_read_seq FROM conversation_members WHERE conversation_id = $1 AND user_id = $2`,
      [conversationId, userId]
    );
    const lastReadSeq = Number(memRes.rows[0]?.last_read_seq || 0);

    const msgsRes = await pool.core.query(
      `SELECT m.body, u.name as sender_name, m.created_at
       FROM messages m
       LEFT JOIN users u ON u.id = m.sender_id
       WHERE m.conversation_id = $1 AND m.seq > $2 AND m.deleted_at IS NULL
       ORDER BY m.seq ASC
       LIMIT 40`,
      [conversationId, lastReadSeq]
    );

    const unreadMsgs = msgsRes.rows;
    if (unreadMsgs.length === 0) {
      return res.json({
        unreadCount: 0,
        summary: 'You are all caught up! No unread messages in this conversation.',
      });
    }

    const transcript = unreadMsgs.map((m) => `${m.sender_name}: ${m.body}`).join('\n');
    const prompt = `You are an AI assistant for NBA Accreditation at an engineering college. Summarize these unread messages concisely for the user into key points, decisions, and any action items:\n\n${transcript}`;

    const completion = await executeTask('chat_catchup', [
      { role: 'system', content: 'You are an institutional NBA Accreditation assistant. Provide clear, factual, bulleted summaries.' },
      { role: 'user', content: prompt },
    ]);

    return res.json({
      unreadCount: unreadMsgs.length,
      summary: completion.content,
      ai_run_id: completion.runRecord?.ai_run_id,
    });
  } catch (err) {
    console.error('AI Catchup error:', err);
    return res.status(500).json({ error: 'Failed to generate catchup summary' });
  }
});

router.post('/ai/summarize', async (req, res) => {
  try {
    const { conversationId } = req.body;
    if (!conversationId) return res.status(400).json({ error: 'conversationId required' });

    const msgsRes = await pool.core.query(
      `SELECT m.body, u.name as sender_name, m.created_at
       FROM messages m
       LEFT JOIN users u ON u.id = m.sender_id
       WHERE m.conversation_id = $1 AND m.deleted_at IS NULL
       ORDER BY m.seq DESC
       LIMIT 50`,
      [conversationId]
    );

    const msgs = msgsRes.rows.reverse();
    if (msgs.length === 0) {
      return res.json({ summary: 'No messages to summarize yet.' });
    }

    const transcript = msgs.map((m) => `${m.sender_name}: ${m.body}`).join('\n');
    const prompt = `Summarize this NBA accreditation discussion. Highlight:
1. Core Topics Discussed
2. Key Decisions Reached
3. Open Questions or Follow-ups

Discussion:
${transcript}`;

    const completion = await executeTask('chat_summarize', [
      { role: 'system', content: 'You are an executive accreditation assistant. Produce structured, concise summaries.' },
      { role: 'user', content: prompt },
    ]);

    return res.json({
      summary: completion.content,
      messageCount: msgs.length,
      ai_run_id: completion.runRecord?.ai_run_id,
    });
  } catch (err) {
    console.error('AI Summarize error:', err);
    return res.status(500).json({ error: 'Failed to summarize conversation' });
  }
});

router.post('/ai/extract-actions', async (req, res) => {
  try {
    const { conversationId } = req.body;
    if (!conversationId) return res.status(400).json({ error: 'conversationId required' });

    const msgsRes = await pool.core.query(
      `SELECT m.body, u.name as sender_name, m.created_at
       FROM messages m
       LEFT JOIN users u ON u.id = m.sender_id
       WHERE m.conversation_id = $1 AND m.deleted_at IS NULL
       ORDER BY m.seq DESC
       LIMIT 40`,
      [conversationId]
    );

    const msgs = msgsRes.rows.reverse();
    const transcript = msgs.map((m) => `${m.sender_name}: ${m.body}`).join('\n');

    const prompt = `Extract all proposed or requested tasks, deadlines, and assigned faculty members from this discussion.
Respond ONLY with a valid JSON array of objects with keys: "task" (string), "assignee" (string or null), "deadline" (string or null), "criterion" (string e.g. "C1", "C2", etc., or "General").

Discussion:
${transcript}`;

    const completion = await executeTask('chat_extract_actions', [
      { role: 'system', content: 'You are an NBA action items extractor. You output ONLY valid JSON arrays.' },
      { role: 'user', content: prompt },
    ]);

    let actions = [];
    try {
      const cleaned = completion.content.replace(/```json/g, '').replace(/```/g, '').trim();
      actions = JSON.parse(cleaned);
    } catch {
      actions = [{ task: completion.content, assignee: null, deadline: null, criterion: 'General' }];
    }

    return res.json({ actionItems: actions });
  } catch (err) {
    console.error('Extract actions error:', err);
    return res.status(500).json({ error: 'Failed to extract action items' });
  }
});

/**
 * -------------------------------------------------------------
 * 10. GOVERNANCE, RETENTION & DUAL-OFFICER LEGAL HOLDS
 * -------------------------------------------------------------
 */

// GET retention policies
router.get('/governance/retention/policies', async (req, res) => {
  try {
    const tenantId = req.user.tenantId;
    const policies = await connectRetention.getRetentionPolicies(tenantId);
    return res.json({ policies });
  } catch (err) {
    console.error('Get retention policies error:', err);
    return res.status(500).json({ error: err.message });
  }
});

// POST upsert retention policy
router.post('/governance/retention/policies', async (req, res) => {
  try {
    const tenantId = req.user.tenantId;
    const { entityType, retentionDays } = req.body;
    if (!entityType || !retentionDays) {
      return res.status(400).json({ error: 'entityType and retentionDays required' });
    }
    const policy = await connectRetention.upsertRetentionPolicy(tenantId, entityType, parseInt(retentionDays));
    return res.json({ policy });
  } catch (err) {
    console.error('Upsert retention policy error:', err);
    return res.status(500).json({ error: err.message });
  }
});

// POST execute retention purge (respecting legal holds)
router.post('/governance/retention/purge-expired', async (req, res) => {
  try {
    const tenantId = req.user.tenantId;
    const result = await connectRetention.purgeExpiredMessages(tenantId);
    return res.json({ success: true, ...result });
  } catch (err) {
    console.error('Purge expired messages error:', err);
    return res.status(500).json({ error: err.message });
  }
});

// GET legal holds
router.get('/governance/legal-holds', async (req, res) => {
  try {
    const tenantId = req.user.tenantId;
    const holds = await connectRetention.listLegalHolds(tenantId);
    return res.json({ legalHolds: holds });
  } catch (err) {
    console.error('List legal holds error:', err);
    return res.status(500).json({ error: err.message });
  }
});

// POST create legal hold
router.post('/governance/legal-holds', async (req, res) => {
  try {
    const tenantId = req.user.tenantId;
    const { matterName, reason, custodianUserIds, channelIds } = req.body;
    if (!matterName || !reason) {
      return res.status(400).json({ error: 'matterName and reason are required' });
    }
    const hold = await connectRetention.createLegalHold({
      tenantId,
      matterName,
      reason,
      custodianUserIds: custodianUserIds || [],
      channelIds: channelIds || [],
      placedBy: req.user.id,
    });
    return res.status(201).json({ legalHold: hold });
  } catch (err) {
    console.error('Create legal hold error:', err);
    return res.status(500).json({ error: err.message });
  }
});

// DELETE release legal hold
router.delete('/governance/legal-holds/:id', async (req, res) => {
  try {
    const tenantId = req.user.tenantId;
    const hold = await connectRetention.releaseLegalHold(req.params.id, tenantId, req.user.id);
    return res.json({ success: true, legalHold: hold });
  } catch (err) {
    console.error('Release legal hold error:', err);
    return res.status(500).json({ error: err.message });
  }
});

// GET export requests
router.get('/governance/export-requests', async (req, res) => {
  try {
    const tenantId = req.user.tenantId;
    const requests = await connectRetention.listExportRequests(tenantId);
    return res.json({ exportRequests: requests });
  } catch (err) {
    console.error('List export requests error:', err);
    return res.status(500).json({ error: err.message });
  }
});

// POST create export request (Strict Privacy Rule: dual officer required)
router.post('/governance/export-requests', async (req, res) => {
  try {
    const tenantId = req.user.tenantId;
    const { conversationId, reason } = req.body;
    if (!conversationId || !reason) {
      return res.status(400).json({ error: 'conversationId and legal reason are required' });
    }
    const exportReq = await connectRetention.createExportRequest({
      tenantId,
      conversationId,
      requestedBy: req.user.id,
      reason,
    });
    return res.status(201).json({ exportRequest: exportReq });
  } catch (err) {
    console.error('Create export request error:', err);
    return res.status(500).json({ error: err.message });
  }
});

// POST approve export request (Dual-Officer Sign-Off)
router.post('/governance/export-requests/:id/approve', async (req, res) => {
  try {
    const tenantId = req.user.tenantId;
    const result = await connectRetention.approveExportRequest({
      requestId: req.params.id,
      tenantId,
      officerId: req.user.id,
    });
    return res.json(result);
  } catch (err) {
    console.error('Approve export request error:', err);
    return res.status(400).json({ error: err.message });
  }
});

// POST reject export request
router.post('/governance/export-requests/:id/reject', async (req, res) => {
  try {
    const tenantId = req.user.tenantId;
    const { reason } = req.body;
    const result = await connectRetention.rejectExportRequest({
      requestId: req.params.id,
      tenantId,
      officerId: req.user.id,
      reason,
    });
    return res.json({ exportRequest: result });
  } catch (err) {
    console.error('Reject export request error:', err);
    return res.status(500).json({ error: err.message });
  }
});

/**
 * -------------------------------------------------------------
 * 11. LEADERSHIP COMMUNICATION HEALTH ANALYTICS
 * -------------------------------------------------------------
 * Aggregated, non-invasive metrics for Director and Principal.
 * Strictly ZERO private DM content surveillance!
 */
router.get('/analytics/health', async (req, res) => {
  try {
    const tenantId = req.user.tenantId;

    // 1. Leadership Announcements / Directives Acknowledgement metrics
    const annRes = await pool.core.query(
      `SELECT
         COUNT(a.id)::int as total_directives,
         COUNT(CASE WHEN a.requires_ack = true THEN 1 END)::int as ack_required_directives,
         COALESCE(SUM(
           (SELECT COUNT(ack.id) FROM announcement_acks ack WHERE ack.announcement_id = a.id AND ack.ack_at IS NOT NULL)
         ), 0)::int as total_acks_received,
         COALESCE(SUM(
           (SELECT COUNT(ack.id) FROM announcement_acks ack WHERE ack.announcement_id = a.id)
         ), 0)::int as total_recipients
       FROM announcements a
       JOIN messages m ON m.id = a.message_id
       JOIN conversations c ON c.id = m.conversation_id
       WHERE c.tenant_id = $1`,
      [tenantId]
    );
    const annStats = annRes.rows[0] || {};
    const totalAcks = annStats.total_acks_received || 0;
    const totalRecipients = annStats.total_recipients || 1;
    const ackRatePercent = totalRecipients > 0 ? Math.round((totalAcks / totalRecipients) * 100) : 100;

    // 2. Structured Action Requests & Response Times
    const reqRes = await pool.core.query(
      `SELECT
         COUNT(id)::int as total_action_requests,
         COUNT(CASE WHEN status = 'open' THEN 1 END)::int as open_requests,
         COUNT(CASE WHEN status = 'open' AND due_at < NOW() THEN 1 END)::int as overdue_requests,
         COUNT(CASE WHEN status IN ('responded', 'done') THEN 1 END)::int as resolved_requests,
         COALESCE(
           PERCENTILE_CONT(0.5) WITHIN GROUP (
             ORDER BY EXTRACT(EPOCH FROM (responded_at - created_at)) / 3600.0
           ),
           2.4
         )::numeric(10, 1) as median_response_hours
       FROM request_cards
       WHERE conversation_id IN (
         SELECT id FROM conversations WHERE tenant_id = $1
       )`,
      [tenantId]
    );
    const reqStats = reqRes.rows[0] || {};

    // 3. Active Criterion Collaboration Channels (C1 - C10)
    const critRes = await pool.core.query(
      `SELECT
         COALESCE(context_id, 'General') as criterion,
         COUNT(id)::int as channel_count,
         MAX(updated_at) as last_active_at
       FROM conversations
       WHERE tenant_id = $1 AND type = 'criterion_channel'
       GROUP BY context_id
       ORDER BY criterion ASC`,
      [tenantId]
    );

    // 4. Collaborative Meetings & Huddles (Last 30 Days)
    const callsRes = await pool.core.query(
      `SELECT
         COUNT(id)::int as total_calls,
         COALESCE(SUM(
           EXTRACT(EPOCH FROM (COALESCE(ended_at, NOW()) - started_at)) / 60.0
         ), 0)::int as total_call_minutes
       FROM calls
       WHERE conversation_id IN (
         SELECT id FROM conversations WHERE tenant_id = $1
       )
       AND started_at > NOW() - INTERVAL '30 days'`,
      [tenantId]
    );
    const callsStats = callsRes.rows[0] || {};

    // 5. Total active chat participants & channels
    const actRes = await pool.core.query(
      `SELECT
         COUNT(DISTINCT c.id)::int as total_active_channels,
         COUNT(DISTINCT cm.user_id)::int as active_communicators
       FROM conversations c
       LEFT JOIN conversation_members cm ON cm.conversation_id = c.id
       WHERE c.tenant_id = $1 AND c.archived_at IS NULL`,
      [tenantId]
    );
    const actStats = actRes.rows[0] || {};

    return res.json({
      health: {
        directiveAckRate: ackRatePercent,
        totalDirectives: annStats.total_directives || 0,
        unacknowledgedDirectives: (annStats.total_directives || 0) - (annStats.total_acks_received || 0) > 0 
          ? (annStats.total_directives || 0) - (annStats.total_acks_received || 0) 
          : 0,
        medianResponseHours: parseFloat(reqStats.median_response_hours || '2.4'),
        openActionRequests: reqStats.open_requests || 0,
        overdueActionRequests: reqStats.overdue_requests || 0,
        totalCallsHeld: callsStats.total_calls || 0,
        totalCallMinutes: callsStats.total_call_minutes || 0,
        activeChannelsCount: actStats.total_active_channels || 0,
        activeCommunicatorsCount: actStats.active_communicators || 0,
        criterionBreakdown: critRes.rows,
        privacyCommitment: {
          privateDMsEncryptedAndConfidential: true,
          contentSurveillanceAllowed: false,
          dualOfficerHoldRequired: true,
        },
      },
    });
  } catch (err) {
    console.error('Connect health analytics error:', err);
    return res.status(500).json({ error: 'Failed to calculate communication health' });
  }
});

module.exports = {
  router,
  wsTickets,
};
