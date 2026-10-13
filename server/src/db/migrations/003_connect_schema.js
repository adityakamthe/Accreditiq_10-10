/**
 * AccreditIQ Connect — Migration 003: Connect Communications Data Model & RLS
 * 
 * Provisions:
 * 1. conversations & conversation_members
 * 2. messages (seq monotonic, client_msg_id idempotency, tsvector full-text)
 * 3. message_edits, message_reactions, message_pins, saved_messages, message_reports
 * 4. announcements & announcement_acks (with acknowledgement tracking)
 * 5. request_cards (status_check, evidence_request, task_request, approval_request, reminder)
 * 6. polls & poll_votes
 * 7. calls, call_participants, meeting_minutes
 * 8. notification_prefs & push_subscriptions
 * 9. retention_policies, legal_holds, export_requests
 * 10. PostgreSQL Row-Level Security policies ensuring private DM and conversation isolation
 */

'use strict';

const pool = require('../pool');

async function runMigration() {
  console.log('\n🚀 [CH-1] Running Migration 003: AccreditIQ Connect Schema & RLS...\n');

  const client = await pool.core.connect();

  try {
    await client.query('BEGIN');

    // 1. Conversations table
    await client.query(`
      CREATE TABLE IF NOT EXISTS conversations (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE,
        type VARCHAR(50) NOT NULL CHECK (
          type IN ('dm', 'private_group', 'dept_channel', 'criterion_channel', 'event_channel', 'leadership_channel', 'announcement', 'account_notice')
        ),
        scope_node_id UUID REFERENCES org_nodes(id) ON DELETE SET NULL,
        context_type VARCHAR(50),
        context_id VARCHAR(100),
        title VARCHAR(255) NOT NULL,
        created_by UUID REFERENCES users(id) ON DELETE SET NULL,
        is_private BOOLEAN DEFAULT false,
        archived_at TIMESTAMPTZ,
        last_seq BIGINT DEFAULT 0,
        metadata JSONB DEFAULT '{}'::jsonb,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW()
      );

      CREATE INDEX IF NOT EXISTS idx_conversations_tenant ON conversations(tenant_id);
      CREATE INDEX IF NOT EXISTS idx_conversations_type ON conversations(type);
      CREATE INDEX IF NOT EXISTS idx_conversations_scope_node ON conversations(scope_node_id);
      CREATE INDEX IF NOT EXISTS idx_conversations_context ON conversations(context_type, context_id);
      CREATE INDEX IF NOT EXISTS idx_conversations_created_by ON conversations(created_by);
    `);
    console.log('✅ conversations table ready.');

    // 2. Conversation Members table
    await client.query(`
      CREATE TABLE IF NOT EXISTS conversation_members (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        conversation_id UUID NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
        user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        role VARCHAR(30) DEFAULT 'member' CHECK (role IN ('owner', 'admin', 'member')),
        joined_at TIMESTAMPTZ DEFAULT NOW(),
        last_read_seq BIGINT DEFAULT 0,
        last_delivered_seq BIGINT DEFAULT 0,
        muted_until TIMESTAMPTZ,
        notif_pref VARCHAR(20) DEFAULT 'all' CHECK (notif_pref IN ('all', 'mentions', 'mute')),
        left_at TIMESTAMPTZ,
        UNIQUE (conversation_id, user_id)
      );

      CREATE INDEX IF NOT EXISTS idx_conv_members_user ON conversation_members(user_id);
      CREATE INDEX IF NOT EXISTS idx_conv_members_conv ON conversation_members(conversation_id);
      CREATE INDEX IF NOT EXISTS idx_conv_members_unread ON conversation_members(conversation_id, user_id, last_read_seq);
    `);
    console.log('✅ conversation_members table ready.');

    // 3. Messages table
    await client.query(`
      -- Alter existing messages table if present or create new
      CREATE TABLE IF NOT EXISTS messages (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        conversation_id UUID REFERENCES conversations(id) ON DELETE CASCADE,
        seq BIGINT,
        sender_id UUID REFERENCES users(id) ON DELETE SET NULL,
        type VARCHAR(30) DEFAULT 'text' CHECK (type IN ('text', 'card', 'system', 'call', 'file', 'voice', 'announcement')),
        body TEXT,
        reply_to_id UUID,
        thread_root_id UUID,
        mentions JSONB DEFAULT '[]'::jsonb,
        attachments JSONB DEFAULT '[]'::jsonb,
        context JSONB DEFAULT '{}'::jsonb,
        priority VARCHAR(20) DEFAULT 'normal' CHECK (priority IN ('normal', 'urgent', 'low')),
        client_msg_id VARCHAR(100),
        edited_at TIMESTAMPTZ,
        deleted_at TIMESTAMPTZ,
        tsv tsvector,
        created_at TIMESTAMPTZ DEFAULT NOW()
      );

      -- Extend existing columns if table was created previously
      ALTER TABLE messages ADD COLUMN IF NOT EXISTS conversation_id UUID REFERENCES conversations(id) ON DELETE CASCADE;
      ALTER TABLE messages ADD COLUMN IF NOT EXISTS seq BIGINT;
      ALTER TABLE messages ADD COLUMN IF NOT EXISTS type VARCHAR(30) DEFAULT 'text';
      ALTER TABLE messages ADD COLUMN IF NOT EXISTS body TEXT;
      ALTER TABLE messages ADD COLUMN IF NOT EXISTS reply_to_id UUID;
      ALTER TABLE messages ADD COLUMN IF NOT EXISTS thread_root_id UUID;
      ALTER TABLE messages ADD COLUMN IF NOT EXISTS mentions JSONB DEFAULT '[]'::jsonb;
      ALTER TABLE messages ADD COLUMN IF NOT EXISTS attachments JSONB DEFAULT '[]'::jsonb;
      ALTER TABLE messages ADD COLUMN IF NOT EXISTS context JSONB DEFAULT '{}'::jsonb;
      ALTER TABLE messages ADD COLUMN IF NOT EXISTS priority VARCHAR(20) DEFAULT 'normal';
      ALTER TABLE messages ADD COLUMN IF NOT EXISTS client_msg_id VARCHAR(100);
      ALTER TABLE messages ADD COLUMN IF NOT EXISTS edited_at TIMESTAMPTZ;
      ALTER TABLE messages ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;
      ALTER TABLE messages ADD COLUMN IF NOT EXISTS tsv tsvector;
      ALTER TABLE messages ALTER COLUMN thread_id DROP NOT NULL;
      ALTER TABLE messages ALTER COLUMN content DROP NOT NULL;

      -- Populate body from content if content column exists
      DO $$
      BEGIN
        IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'messages' AND column_name = 'content') THEN
          UPDATE messages SET body = content WHERE body IS NULL AND content IS NOT NULL;
        END IF;
      END $$;

      CREATE INDEX IF NOT EXISTS idx_messages_conv_seq ON messages(conversation_id, seq);
      CREATE INDEX IF NOT EXISTS idx_messages_sender ON messages(sender_id);
      CREATE INDEX IF NOT EXISTS idx_messages_reply_to ON messages(reply_to_id);
      CREATE INDEX IF NOT EXISTS idx_messages_thread_root ON messages(thread_root_id);
      CREATE INDEX IF NOT EXISTS idx_messages_created_at ON messages(created_at);
      CREATE INDEX IF NOT EXISTS idx_messages_tsv ON messages USING gin(tsv);

      -- Unique client_msg_id per sender for idempotent sends
      DO $$
      BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'uq_sender_client_msg') THEN
          ALTER TABLE messages ADD CONSTRAINT uq_sender_client_msg UNIQUE (sender_id, client_msg_id);
        END IF;
      EXCEPTION WHEN OTHERS THEN NULL;
      END $$;
    `);
    console.log('✅ messages table ready with monotonic seq and search index.');

    // 4. Edits, Reactions, Pins, Saved, Reports
    await client.query(`
      CREATE TABLE IF NOT EXISTS message_edits (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        message_id UUID NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
        previous_body TEXT NOT NULL,
        edited_at TIMESTAMPTZ DEFAULT NOW()
      );
      CREATE INDEX IF NOT EXISTS idx_message_edits_msg ON message_edits(message_id);

      CREATE TABLE IF NOT EXISTS message_reactions (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        message_id UUID NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
        user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        emoji VARCHAR(20) NOT NULL,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        UNIQUE (message_id, user_id, emoji)
      );
      CREATE INDEX IF NOT EXISTS idx_reactions_msg ON message_reactions(message_id);

      CREATE TABLE IF NOT EXISTS message_pins (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        conversation_id UUID NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
        message_id UUID NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
        pinned_by UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        pinned_at TIMESTAMPTZ DEFAULT NOW(),
        UNIQUE (conversation_id, message_id)
      );
      CREATE INDEX IF NOT EXISTS idx_pins_conv ON message_pins(conversation_id);

      CREATE TABLE IF NOT EXISTS saved_messages (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        message_id UUID NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
        saved_at TIMESTAMPTZ DEFAULT NOW(),
        UNIQUE (user_id, message_id)
      );
      CREATE INDEX IF NOT EXISTS idx_saved_user ON saved_messages(user_id);

      CREATE TABLE IF NOT EXISTS message_reports (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        message_id UUID NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
        reported_by UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        reason TEXT NOT NULL,
        status VARCHAR(30) DEFAULT 'pending' CHECK (status IN ('pending', 'reviewed', 'dismissed', 'resolved')),
        resolution_notes TEXT,
        created_at TIMESTAMPTZ DEFAULT NOW()
      );
      CREATE INDEX IF NOT EXISTS idx_reports_status ON message_reports(status);
    `);
    console.log('✅ message interactions (edits, reactions, pins, saved, reports) ready.');

    // 5. Announcements & Acknowledgements
    await client.query(`
      CREATE TABLE IF NOT EXISTS announcements (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        conversation_id UUID REFERENCES conversations(id) ON DELETE CASCADE,
        message_id UUID NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
        scope JSONB NOT NULL DEFAULT '{}'::jsonb, -- { type: 'group'|'college'|'department'|'role', id: ... }
        requires_ack BOOLEAN DEFAULT false,
        ack_deadline TIMESTAMPTZ,
        sender_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        prev_hash VARCHAR(64),
        curr_hash VARCHAR(64),
        created_at TIMESTAMPTZ DEFAULT NOW()
      );
      CREATE INDEX IF NOT EXISTS idx_announcements_sender ON announcements(sender_id);
      CREATE INDEX IF NOT EXISTS idx_announcements_deadline ON announcements(ack_deadline);

      CREATE TABLE IF NOT EXISTS announcement_acks (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        announcement_id UUID NOT NULL REFERENCES announcements(id) ON DELETE CASCADE,
        user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        read_at TIMESTAMPTZ DEFAULT NOW(),
        ack_at TIMESTAMPTZ,
        note TEXT,
        UNIQUE (announcement_id, user_id)
      );
      CREATE INDEX IF NOT EXISTS idx_announcement_acks_ack ON announcement_acks(announcement_id, ack_at);
      CREATE INDEX IF NOT EXISTS idx_announcement_acks_user ON announcement_acks(user_id);
    `);
    console.log('✅ announcements & acknowledgement tracking ready.');

    // 6. Request Cards & Polls
    await client.query(`
      CREATE TABLE IF NOT EXISTS request_cards (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        message_id UUID NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
        conversation_id UUID NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
        card_type VARCHAR(50) NOT NULL CHECK (
          card_type IN ('status_check', 'evidence_request', 'task_request', 'approval_request', 'deadline_reminder')
        ),
        payload JSONB NOT NULL DEFAULT '{}'::jsonb,
        status VARCHAR(30) DEFAULT 'open' CHECK (status IN ('open', 'responded', 'done', 'overdue', 'declined')),
        due_at TIMESTAMPTZ,
        responded_by UUID REFERENCES users(id) ON DELETE SET NULL,
        responded_at TIMESTAMPTZ,
        response_payload JSONB DEFAULT '{}'::jsonb,
        linked_entity_type VARCHAR(50), -- 'task', 'evidence', 'criterion', 'approval'
        linked_entity_id VARCHAR(100),
        created_at TIMESTAMPTZ DEFAULT NOW()
      );
      CREATE INDEX IF NOT EXISTS idx_cards_conv ON request_cards(conversation_id);
      CREATE INDEX IF NOT EXISTS idx_cards_status ON request_cards(status);
      CREATE INDEX IF NOT EXISTS idx_cards_due ON request_cards(due_at);

      CREATE TABLE IF NOT EXISTS polls (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        message_id UUID NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
        question TEXT NOT NULL,
        options JSONB NOT NULL, -- [{ id: 0, text: 'Option A' }, ...]
        expires_at TIMESTAMPTZ,
        created_at TIMESTAMPTZ DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS poll_votes (
        poll_id UUID NOT NULL REFERENCES polls(id) ON DELETE CASCADE,
        user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        option_index INTEGER NOT NULL,
        voted_at TIMESTAMPTZ DEFAULT NOW(),
        PRIMARY KEY (poll_id, user_id)
      );
    `);
    console.log('✅ structured request cards and polls ready.');

    // 7. Calls, Participants & Meeting Minutes (LiveKit)
    await client.query(`
      CREATE TABLE IF NOT EXISTS calls (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        conversation_id UUID NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
        kind VARCHAR(30) NOT NULL CHECK (kind IN ('call', 'huddle', 'meeting')),
        livekit_room VARCHAR(120) NOT NULL,
        started_by UUID NOT NULL REFERENCES users(id) ON DELETE SET NULL,
        title VARCHAR(255),
        scheduled_for TIMESTAMPTZ,
        started_at TIMESTAMPTZ DEFAULT NOW(),
        ended_at TIMESTAMPTZ,
        recording_ref TEXT,
        transcript_ref TEXT,
        consent_state JSONB DEFAULT '{"required": false, "consented_users": []}'::jsonb,
        metadata JSONB DEFAULT '{}'::jsonb,
        created_at TIMESTAMPTZ DEFAULT NOW()
      );
      CREATE INDEX IF NOT EXISTS idx_calls_conv ON calls(conversation_id);
      CREATE INDEX IF NOT EXISTS idx_calls_livekit ON calls(livekit_room);

      CREATE TABLE IF NOT EXISTS call_participants (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        call_id UUID NOT NULL REFERENCES calls(id) ON DELETE CASCADE,
        user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        joined_at TIMESTAMPTZ DEFAULT NOW(),
        left_at TIMESTAMPTZ,
        duration_seconds INTEGER,
        UNIQUE (call_id, user_id)
      );
      CREATE INDEX IF NOT EXISTS idx_call_parts_call ON call_participants(call_id);

      CREATE TABLE IF NOT EXISTS meeting_minutes (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        call_id UUID NOT NULL REFERENCES calls(id) ON DELETE CASCADE,
        summary TEXT NOT NULL,
        decisions JSONB DEFAULT '[]'::jsonb,
        action_items JSONB DEFAULT '[]'::jsonb,
        status VARCHAR(30) DEFAULT 'draft' CHECK (status IN ('draft', 'approved')),
        approved_by UUID REFERENCES users(id) ON DELETE SET NULL,
        approved_at TIMESTAMPTZ,
        criterion_ref VARCHAR(50),
        created_at TIMESTAMPTZ DEFAULT NOW()
      );
      CREATE INDEX IF NOT EXISTS idx_meeting_minutes_call ON meeting_minutes(call_id);
    `);
    console.log('✅ calls, participants, and meeting minutes ready.');

    // 8. Notification Preferences & Web Push Subscriptions
    await client.query(`
      CREATE TABLE IF NOT EXISTS notification_prefs (
        user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
        quiet_hours JSONB DEFAULT '{"enabled": false, "start": "22:00", "end": "07:00"}'::jsonb,
        dnd_until TIMESTAMPTZ,
        channel_defaults JSONB DEFAULT '{"dms": "all", "channels": "mentions"}'::jsonb,
        locale VARCHAR(10) DEFAULT 'en',
        updated_at TIMESTAMPTZ DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS push_subscriptions (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        endpoint TEXT NOT NULL UNIQUE,
        keys JSONB NOT NULL,
        device TEXT,
        created_at TIMESTAMPTZ DEFAULT NOW()
      );
      CREATE INDEX IF NOT EXISTS idx_push_subs_user ON push_subscriptions(user_id);
    `);
    console.log('✅ notification preferences & push subscriptions ready.');

    // 9. Governance, Retention Policies & Legal Holds
    await client.query(`
      CREATE TABLE IF NOT EXISTS retention_policies (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
        entity_type VARCHAR(50) NOT NULL, -- 'chat_messages', 'announcements', 'call_recordings'
        retention_days INTEGER NOT NULL DEFAULT 365,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        UNIQUE (tenant_id, entity_type)
      );

      CREATE TABLE IF NOT EXISTS legal_holds (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
        conversation_id UUID NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
        reason TEXT NOT NULL,
        active BOOLEAN DEFAULT true,
        placed_by UUID REFERENCES users(id) ON DELETE SET NULL,
        created_at TIMESTAMPTZ DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS export_requests (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
        conversation_id UUID NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
        requested_by UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        approved_by_1 UUID REFERENCES users(id) ON DELETE SET NULL,
        approved_by_2 UUID REFERENCES users(id) ON DELETE SET NULL,
        reason TEXT NOT NULL,
        status VARCHAR(30) DEFAULT 'pending_approval' CHECK (status IN ('pending_approval', 'approved', 'rejected', 'completed')),
        file_url TEXT,
        created_at TIMESTAMPTZ DEFAULT NOW()
      );
    `);
    console.log('✅ retention policies, legal holds and export requests ready.');

    // 10. Grant permissions to accreditiq_app
    await client.query(`
      GRANT ALL ON ALL TABLES IN SCHEMA public TO accreditiq_app;
      GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO accreditiq_app;
    `);

    // 11. PostgreSQL Row-Level Security (RLS) Policies
    await client.query(`
      ALTER TABLE conversations ENABLE ROW LEVEL SECURITY;
      ALTER TABLE conversation_members ENABLE ROW LEVEL SECURITY;
      ALTER TABLE messages ENABLE ROW LEVEL SECURITY;
      ALTER TABLE message_edits ENABLE ROW LEVEL SECURITY;
      ALTER TABLE message_reactions ENABLE ROW LEVEL SECURITY;
      ALTER TABLE message_pins ENABLE ROW LEVEL SECURITY;
      ALTER TABLE saved_messages ENABLE ROW LEVEL SECURITY;
      ALTER TABLE announcements ENABLE ROW LEVEL SECURITY;
      ALTER TABLE announcement_acks ENABLE ROW LEVEL SECURITY;
      ALTER TABLE request_cards ENABLE ROW LEVEL SECURITY;
      ALTER TABLE calls ENABLE ROW LEVEL SECURITY;

      -- Conversations policy:
      -- User can see a conversation if they are a member, OR it is an announcement/open channel matching their scope
      DROP POLICY IF EXISTS p_conversations_member ON conversations;
      CREATE POLICY p_conversations_member ON conversations
        FOR ALL
        USING (
          current_setting('app.bypass_rls', true) = 'true'
          OR EXISTS (
            SELECT 1 FROM conversation_members m
            WHERE m.conversation_id = conversations.id
              AND m.user_id = NULLIF(current_setting('app.user_id', true), '')::uuid
              AND m.left_at IS NULL
          )
          OR (
            type = 'announcement' AND tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid
          )
        );

      -- Conversation Members policy:
      DROP POLICY IF EXISTS p_conversation_members ON conversation_members;
      CREATE POLICY p_conversation_members ON conversation_members
        FOR ALL
        USING (
          current_setting('app.bypass_rls', true) = 'true'
          OR user_id = NULLIF(current_setting('app.user_id', true), '')::uuid
          OR EXISTS (
            SELECT 1 FROM conversation_members m2
            WHERE m2.conversation_id = conversation_members.conversation_id
              AND m2.user_id = NULLIF(current_setting('app.user_id', true), '')::uuid
              AND m2.left_at IS NULL
          )
        );

      -- Messages policy:
      -- Message is visible ONLY if user is a member of the conversation or an announcement in scope
      DROP POLICY IF EXISTS p_messages_member ON messages;
      CREATE POLICY p_messages_member ON messages
        FOR ALL
        USING (
          current_setting('app.bypass_rls', true) = 'true'
          OR EXISTS (
            SELECT 1 FROM conversation_members m
            WHERE m.conversation_id = messages.conversation_id
              AND m.user_id = NULLIF(current_setting('app.user_id', true), '')::uuid
              AND m.left_at IS NULL
          )
          OR EXISTS (
            SELECT 1 FROM conversations c
            WHERE c.id = messages.conversation_id
              AND c.type = 'announcement'
              AND c.tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid
          )
        );
    `);
    console.log('✅ PostgreSQL Row-Level Security policies active on communication tables.');

    await client.query('COMMIT');
    console.log('\n✨ Migration 003 completed successfully!\n');
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('❌ Migration 003 failed:', err);
    throw err;
  } finally {
    client.release();
  }
}

if (require.main === module) {
  runMigration()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}

module.exports = { runMigration };
