/**
 * AccreditIQ Connect — Conversation List & Tabs
 * 
 * Supports tabs:
 * - Chats: Recent DMs and private groups
 * - Channels: Institutional channels (Dept, Criterion C1-C9, Leadership)
 * - @Mentions: Direct mention alerts
 * - Announcements: Leadership broadcasts
 * - Requests: Structured cards awaiting response
 */

import React, { useState, useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { RootState } from '@/store';
import { setActiveConversationId, setActiveTab } from '@/store/connectSlice';
import {
  MessageSquare,
  Hash,
  AtSign,
  Megaphone,
  Inbox,
  Search,
  Plus,
  Shield,
  Layers,
  CheckCircle2,
} from 'lucide-react';
import AnnouncementComposerModal from './AnnouncementComposerModal';

interface Props {
  onSelectConversation?: (id: string) => void;
}

export default function ConversationList({ onSelectConversation }: Props) {
  const dispatch = useDispatch();
  const activeTab = useSelector((state: RootState) => state.connect.activeTab);
  const activeConversationId = useSelector((state: RootState) => state.connect.activeConversationId);
  const user = useSelector((state: RootState) => state.auth.currentUser);
  const isLeader = ['director', 'principal', 'hod', 'iqac_coordinator'].includes(user?.role?.toLowerCase() || '');

  const [conversations, setConversations] = useState<any[]>([]);
  const [mentions, setMentions] = useState<any[]>([]);
  const [requests, setRequests] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [showBroadcastModal, setShowBroadcastModal] = useState(false);

  // Fetch conversations
  useEffect(() => {
    let isMounted = true;
    const loadConversations = async () => {
      try {
        const token = localStorage.getItem('token') || localStorage.getItem('accessToken');
        const [convRes, mentionsRes, reqRes] = await Promise.all([
          fetch('/api/connect/conversations', {
            headers: { Authorization: `Bearer ${token}` },
          }),
          fetch('/api/connect/mentions', {
            headers: { Authorization: `Bearer ${token}` },
          }),
          fetch('/api/connect/requests', {
            headers: { Authorization: `Bearer ${token}` },
          }),
        ]);

        if (convRes.ok && isMounted) {
          const cData = await convRes.json();
          setConversations(cData.conversations || []);
        }
        if (mentionsRes.ok && isMounted) {
          const mData = await mentionsRes.json();
          setMentions(mData.mentions || []);
        }
        if (reqRes.ok && isMounted) {
          const rData = await reqRes.json();
          setRequests(rData.requests || []);
        }
      } catch (err) {
        console.error('Failed to load conversations:', err);
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    loadConversations();
  }, [activeTab]);

  const handleSelect = (id: string) => {
    dispatch(setActiveConversationId(id));
    if (onSelectConversation) onSelectConversation(id);
  };

  // Filter conversations according to activeTab
  const filteredConversations = conversations.filter((c) => {
    if (searchQuery) {
      const matchTitle = c.title.toLowerCase().includes(searchQuery.toLowerCase());
      if (!matchTitle) return false;
    }

    if (activeTab === 'chats') {
      return c.type === 'dm' || c.type === 'private_group';
    }
    if (activeTab === 'channels') {
      return (
        c.type === 'dept_channel' ||
        c.type === 'criterion_channel' ||
        c.type === 'leadership_channel'
      );
    }
    if (activeTab === 'announcements') {
      return c.type === 'announcement';
    }
    return true;
  });

  return (
    <div className="flex flex-col h-full bg-white dark:bg-slate-900 overflow-hidden">
      {/* ── Search Bar ── */}
      <div className="p-3 border-b border-slate-200 dark:border-slate-800 shrink-0">
        <div className="relative">
          <Search size={14} className="absolute left-2.5 top-2.5 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search chats, channels, criteria..."
            className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-100 dark:bg-slate-800 border-none rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-900 dark:text-slate-100 placeholder-slate-400"
          />
        </div>
      </div>

      {/* ── Tabs Navigation ── */}
      <div className="flex items-center justify-around border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 p-1 text-[11px] font-medium shrink-0">
        <button
          onClick={() => dispatch(setActiveTab('chats'))}
          className={`flex items-center gap-1 px-2 py-1.5 rounded-lg transition-colors ${
            activeTab === 'chats'
              ? 'bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 shadow-xs font-semibold'
              : 'text-slate-500 hover:text-slate-900 dark:hover:text-slate-200'
          }`}
        >
          <MessageSquare size={13} />
          <span>Chats</span>
        </button>

        <button
          onClick={() => dispatch(setActiveTab('channels'))}
          className={`flex items-center gap-1 px-2 py-1.5 rounded-lg transition-colors ${
            activeTab === 'channels'
              ? 'bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 shadow-xs font-semibold'
              : 'text-slate-500 hover:text-slate-900 dark:hover:text-slate-200'
          }`}
        >
          <Hash size={13} />
          <span>Channels</span>
        </button>

        <button
          onClick={() => dispatch(setActiveTab('mentions'))}
          className={`flex items-center gap-1 px-2 py-1.5 rounded-lg transition-colors relative ${
            activeTab === 'mentions'
              ? 'bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 shadow-xs font-semibold'
              : 'text-slate-500 hover:text-slate-900 dark:hover:text-slate-200'
          }`}
        >
          <AtSign size={13} />
          <span>Mentions</span>
          {mentions.length > 0 && (
            <span className="w-1.5 h-1.5 rounded-full bg-rose-500 shrink-0" />
          )}
        </button>

        <button
          onClick={() => dispatch(setActiveTab('announcements'))}
          className={`flex items-center gap-1 px-2 py-1.5 rounded-lg transition-colors ${
            activeTab === 'announcements'
              ? 'bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 shadow-xs font-semibold'
              : 'text-slate-500 hover:text-slate-900 dark:hover:text-slate-200'
          }`}
        >
          <Megaphone size={13} />
          <span>Notices</span>
        </button>

        <button
          onClick={() => dispatch(setActiveTab('requests'))}
          className={`flex items-center gap-1 px-2 py-1.5 rounded-lg transition-colors relative ${
            activeTab === 'requests'
              ? 'bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 shadow-xs font-semibold'
              : 'text-slate-500 hover:text-slate-900 dark:hover:text-slate-200'
          }`}
        >
          <Inbox size={13} />
          <span>Requests</span>
          {requests.length > 0 && (
            <span className="px-1 py-0.2 bg-amber-500 text-white rounded-full text-[9px] font-bold">
              {requests.length}
            </span>
          )}
        </button>
      </div>

      {/* ── Broadcast Banner for Leadership in Announcements Tab ── */}
      {activeTab === 'announcements' && isLeader && (
        <div className="p-2.5 bg-indigo-50/70 dark:bg-indigo-950/40 border-b border-indigo-100 dark:border-indigo-900/40 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-1.5 text-xs text-indigo-900 dark:text-indigo-200">
            <Megaphone size={14} className="text-indigo-600 dark:text-indigo-400" />
            <span className="font-semibold">Official Notices</span>
          </div>
          <button
            onClick={() => setShowBroadcastModal(true)}
            className="flex items-center gap-1 px-2.5 py-1 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-semibold shadow-xs transition-colors"
          >
            <Plus size={12} />
            <span>Broadcast</span>
          </button>
        </div>
      )}

      {/* ── List Content ── */}
      <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/60 scrollbar-thin">
        {loading ? (
          <div className="p-4 text-center text-xs text-slate-400">Loading conversations...</div>
        ) : activeTab === 'requests' ? (
          requests.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-400">
              <CheckCircle2 size={24} className="mx-auto mb-2 text-emerald-500 opacity-60" />
              <span>No pending action cards waiting for you</span>
            </div>
          ) : (
            requests.map((req) => (
              <div
                key={req.id}
                onClick={() => handleSelect(req.conversation_id)}
                className="p-3 hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer transition-colors"
              >
                <div className="flex items-center justify-between text-[11px] font-medium text-slate-500 mb-1">
                  <span>{req.sender_name}</span>
                  <span className="text-[10px] uppercase font-bold text-indigo-600 bg-indigo-50 dark:bg-indigo-950/60 px-1 rounded">
                    {req.card_type.replace('_', ' ')}
                  </span>
                </div>
                <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
                  {req.message_body || 'Action required'}
                </p>
              </div>
            ))
          )
        ) : activeTab === 'mentions' ? (
          mentions.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-400">No @mentions found</div>
          ) : (
            mentions.map((m) => (
              <div
                key={m.id}
                onClick={() => handleSelect(m.conversation_id)}
                className="p-3 hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer transition-colors"
              >
                <div className="flex items-center justify-between text-[11px] text-slate-500 mb-1">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">
                    {m.sender_name}
                  </span>
                  <span className="text-[10px]">
                    {new Date(m.created_at).toLocaleDateString()}
                  </span>
                </div>
                <p className="text-xs text-slate-800 dark:text-slate-200 line-clamp-2">{m.body}</p>
              </div>
            ))
          )
        ) : filteredConversations.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-400">No conversations in this view</div>
        ) : (
          filteredConversations.map((c) => {
            const isSelected = c.id === activeConversationId;
            return (
              <div
                key={c.id}
                onClick={() => handleSelect(c.id)}
                className={`p-3 flex items-start gap-2.5 cursor-pointer transition-colors ${
                  isSelected
                    ? 'bg-indigo-50/80 dark:bg-indigo-950/30'
                    : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                }`}
              >
                {/* Icon / Avatar */}
                <div
                  className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 text-xs font-bold ${
                    c.type === 'criterion_channel'
                      ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300'
                      : c.type === 'leadership_channel'
                      ? 'bg-purple-100 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300'
                      : c.type === 'dept_channel'
                      ? 'bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300'
                      : 'bg-indigo-100 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300'
                  }`}
                >
                  {c.type === 'criterion_channel' ? (
                    'C'
                  ) : c.type === 'leadership_channel' ? (
                    <Shield size={14} />
                  ) : c.type === 'dept_channel' ? (
                    <Layers size={14} />
                  ) : (
                    c.title.charAt(0).toUpperCase()
                  )}
                </div>

                {/* Body */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-xs text-slate-900 dark:text-slate-100 truncate">
                      {c.title}
                    </span>
                    {c.last_message?.created_at && (
                      <span className="text-[10px] text-slate-400 shrink-0 ml-1">
                        {new Date(c.last_message.created_at).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    )}
                  </div>

                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                    {c.last_message ? (
                      <>
                        <span className="font-medium text-slate-600 dark:text-slate-300">
                          {c.last_message.sender_name?.split(' ')[0]}:{' '}
                        </span>
                        {c.last_message.body}
                      </>
                    ) : (
                      'No messages yet'
                    )}
                  </p>
                </div>

                {/* Unread badge */}
                {c.unread_count > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-indigo-600 text-white shrink-0 ml-1">
                    {c.unread_count}
                  </span>
                )}
              </div>
            );
          })
        )}
      </div>

      {showBroadcastModal && (
        <AnnouncementComposerModal
          isOpen={showBroadcastModal}
          onClose={() => setShowBroadcastModal(false)}
          onBroadcastSuccess={() => {
            const token = localStorage.getItem('token') || localStorage.getItem('accessToken');
            fetch('/api/connect/conversations', {
              headers: { Authorization: `Bearer ${token}` },
            })
              .then((res) => res.json())
              .then((data) => setConversations(data.conversations || []));
          }}
        />
      )}
    </div>
  );
}
