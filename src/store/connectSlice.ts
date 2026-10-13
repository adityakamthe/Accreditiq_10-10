/**
 * AccreditIQ Connect — Redux Slice
 * 
 * Manages client state for AccreditIQ Connect:
 * - Panel open/closed state (persisted)
 * - Active tab & active conversation (persisted)
 * - Unread badges (mentions, urgent, total)
 * - User presence & typing indicators
 * - Conversation drafts (persisted per conversation)
 * - Quick message pre-attached context and recipient
 * - Call ringing & active call states
 */

import { createSlice, PayloadAction } from '@reduxjs/toolkit';

export interface NBAContextAttachment {
  type: 'criterion' | 'task' | 'evidence' | 'event' | 'faculty';
  id: string;
  title: string;
  deepLink?: string;
  metadata?: Record<string, any>;
}

export interface ActiveCallState {
  callId: string;
  conversationId: string;
  kind: 'call' | 'huddle' | 'meeting';
  livekitRoom: string;
  token?: string;
  title?: string;
}

export interface IncomingCallState {
  callId: string;
  callerId: string;
  callerName: string;
  callerRole: string;
  conversationId: string;
  kind: 'call' | 'huddle' | 'meeting';
  livekitRoom: string;
}

interface ConnectState {
  panelOpen: boolean;
  activeTab: 'chats' | 'channels' | 'mentions' | 'announcements' | 'requests';
  activeConversationId: string | null;
  quickSwitcherOpen: boolean;
  unreadCounts: {
    total: number;
    mentions: number;
    urgent: number;
    needsAck: number;
    byConversation: Record<string, number>;
  };
  onlineUsers: Record<string, { status: 'online' | 'away' | 'dnd' | 'offline'; lastActive?: number }>;
  typingUsers: Record<string, string[]>; // conversationId -> array of user names
  drafts: Record<string, string>; // conversationId -> draft text
  preAttachedContext: NBAContextAttachment | null;
  preSelectedRecipientId: string | null;
  activeCall: ActiveCallState | null;
  incomingCall: IncomingCallState | null;
  minimizedCall: boolean;
}

// Load persisted state from localStorage
const storedPanelOpen = typeof window !== 'undefined' ? localStorage.getItem('aiq_connect_open') === 'true' : false;
const storedActiveConv = typeof window !== 'undefined' ? localStorage.getItem('aiq_connect_active_conv') : null;
const storedDrafts = typeof window !== 'undefined' ? JSON.parse(localStorage.getItem('aiq_connect_drafts') || '{}') : {};

const initialState: ConnectState = {
  panelOpen: storedPanelOpen,
  activeTab: 'chats',
  activeConversationId: storedActiveConv,
  quickSwitcherOpen: false,
  unreadCounts: {
    total: 0,
    mentions: 0,
    urgent: 0,
    needsAck: 0,
    byConversation: {},
  },
  onlineUsers: {},
  typingUsers: {},
  drafts: storedDrafts,
  preAttachedContext: null,
  preSelectedRecipientId: null,
  activeCall: null,
  incomingCall: null,
  minimizedCall: false,
};

export const connectSlice = createSlice({
  name: 'connect',
  initialState,
  reducers: {
    setPanelOpen: (state, action: PayloadAction<boolean>) => {
      state.panelOpen = action.payload;
      try {
        localStorage.setItem('aiq_connect_open', String(action.payload));
      } catch {}
    },
    togglePanel: (state) => {
      state.panelOpen = !state.panelOpen;
      try {
        localStorage.setItem('aiq_connect_open', String(state.panelOpen));
      } catch {}
    },
    setActiveTab: (state, action: PayloadAction<ConnectState['activeTab']>) => {
      state.activeTab = action.payload;
    },
    setActiveConversationId: (state, action: PayloadAction<string | null>) => {
      state.activeConversationId = action.payload;
      if (action.payload) {
        try {
          localStorage.setItem('aiq_connect_active_conv', action.payload);
        } catch {}
        // Clear unread count for this conversation in local store
        if (state.unreadCounts.byConversation[action.payload]) {
          state.unreadCounts.total = Math.max(
            0,
            state.unreadCounts.total - state.unreadCounts.byConversation[action.payload]
          );
          state.unreadCounts.byConversation[action.payload] = 0;
        }
      }
    },
    setQuickSwitcherOpen: (state, action: PayloadAction<boolean>) => {
      state.quickSwitcherOpen = action.payload;
    },
    setDraft: (state, action: PayloadAction<{ conversationId: string; draft: string }>) => {
      const { conversationId, draft } = action.payload;
      state.drafts[conversationId] = draft;
      try {
        localStorage.setItem('aiq_connect_drafts', JSON.stringify(state.drafts));
      } catch {}
    },
    setPreAttachedContext: (state, action: PayloadAction<NBAContextAttachment | null>) => {
      state.preAttachedContext = action.payload;
    },
    setPreSelectedRecipientId: (state, action: PayloadAction<string | null>) => {
      state.preSelectedRecipientId = action.payload;
    },
    openQuickMessage: (
      state,
      action: PayloadAction<{ recipientId?: string; context?: NBAContextAttachment }>
    ) => {
      state.panelOpen = true;
      if (action.payload.recipientId) {
        state.preSelectedRecipientId = action.payload.recipientId;
      }
      if (action.payload.context) {
        state.preAttachedContext = action.payload.context;
      }
    },
    setUserPresence: (
      state,
      action: PayloadAction<{ userId: string; status: 'online' | 'away' | 'dnd' | 'offline' }>
    ) => {
      state.onlineUsers[action.payload.userId] = {
        status: action.payload.status,
        lastActive: Date.now(),
      };
    },
    setTyping: (
      state,
      action: PayloadAction<{ conversationId: string; userName: string; isTyping: boolean }>
    ) => {
      const { conversationId, userName, isTyping } = action.payload;
      if (!state.typingUsers[conversationId]) {
        state.typingUsers[conversationId] = [];
      }
      if (isTyping) {
        if (!state.typingUsers[conversationId].includes(userName)) {
          state.typingUsers[conversationId].push(userName);
        }
      } else {
        state.typingUsers[conversationId] = state.typingUsers[conversationId].filter((u) => u !== userName);
      }
    },
    setUnreadCounts: (
      state,
      action: PayloadAction<{
        total: number;
        mentions: number;
        urgent: number;
        needsAck?: number;
        byConversation?: Record<string, number>;
      }>
    ) => {
      state.unreadCounts = {
        total: action.payload.total,
        mentions: action.payload.mentions,
        urgent: action.payload.urgent,
        needsAck: action.payload.needsAck ?? state.unreadCounts.needsAck,
        byConversation: action.payload.byConversation ?? state.unreadCounts.byConversation,
      };
    },
    setActiveCall: (state, action: PayloadAction<ActiveCallState | null>) => {
      state.activeCall = action.payload;
      if (action.payload) {
        state.incomingCall = null;
      }
    },
    setIncomingCall: (state, action: PayloadAction<IncomingCallState | null>) => {
      state.incomingCall = action.payload;
    },
    setMinimizedCall: (state, action: PayloadAction<boolean>) => {
      state.minimizedCall = action.payload;
    },
  },
});

export const {
  setPanelOpen,
  togglePanel,
  setActiveTab,
  setActiveConversationId,
  setQuickSwitcherOpen,
  setDraft,
  setPreAttachedContext,
  setPreSelectedRecipientId,
  openQuickMessage,
  setUserPresence,
  setTyping,
  setUnreadCounts,
  setActiveCall,
  setIncomingCall,
  setMinimizedCall,
} = connectSlice.actions;

export default connectSlice.reducer;
