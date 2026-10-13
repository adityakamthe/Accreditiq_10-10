/**
 * AccreditIQ Connect — Active Conversation View
 * 
 * Renders:
 * - Header with member presence, audio/video call buttons
 * - Accreditation Context Bar with deep links (Criterion, Task, Event)
 * - Message stream with replies, reactions, and structured cards
 * - Message Composer
 */

import React, { useState, useEffect, useRef } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { RootState } from '@/store';
import { setActiveConversationId, setActiveCall } from '@/store/connectSlice';
import { connectSocket } from '@/services/connectSocket';
import MessageComposer from './MessageComposer';
import RequestCardView from './RequestCardView';
import PollCardView from './PollCardView';
import AckTrackerModal from './AckTrackerModal';
import ThreadDrawer from './ThreadDrawer';
import ActionItemsReviewModal from './ActionItemsReviewModal';
import {
  ArrowLeft,
  Phone,
  Video,
  Info,
  MoreVertical,
  Check,
  CheckCheck,
  FileText,
  ExternalLink,
  Smile,
  Reply,
  Volume2,
  Megaphone,
  CheckCircle2,
  Pin,
  Bookmark,
  Edit2,
  Trash2,
  MessageSquare,
  Sparkles,
  X,
} from 'lucide-react';

interface Props {
  conversationId: string;
  onBack?: () => void;
  isFullPage?: boolean;
}

export default function ConversationView({ conversationId, onBack, isFullPage }: Props) {
  const dispatch = useDispatch();
  const currentUser = useSelector((state: RootState) => state.auth.currentUser);
  const typingUsers = useSelector((state: RootState) => state.connect.typingUsers[conversationId] || []);
  const onlineUsers = useSelector((state: RootState) => state.connect.onlineUsers);

  const [conversation, setConversation] = useState<any>(null);
  const [messages, setMessages] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [replyTo, setReplyTo] = useState<any | null>(null);
  const [selectedAckAnnouncementId, setSelectedAckAnnouncementId] = useState<string | null>(null);
  const [pins, setPins] = useState<any[]>([]);
  const [activeThreadRoot, setActiveThreadRoot] = useState<any | null>(null);
  const [editingMessageId, setEditingMessageId] = useState<string | null>(null);
  const [editText, setEditText] = useState('');
  const [showAiMenu, setShowAiMenu] = useState(false);
  const [aiSummary, setAiSummary] = useState<string | null>(null);
  const [aiSummaryTitle, setAiSummaryTitle] = useState<string>('');
  const [extractedActions, setExtractedActions] = useState<any[] | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const streamBottomRef = useRef<HTMLDivElement>(null);

  const handleAiCatchup = async () => {
    setShowAiMenu(false);
    setAiLoading(true);
    try {
      const token = localStorage.getItem('token') || localStorage.getItem('accessToken');
      const res = await fetch('/api/connect/ai/catchup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ conversationId }),
      });
      if (res.ok) {
        const data = await res.json();
        setAiSummaryTitle('AI Catch-Up Summary');
        setAiSummary(data.summary);
      }
    } catch (err) {
      console.error('Catchup error:', err);
    } finally {
      setAiLoading(false);
    }
  };

  const handleAiSummarize = async () => {
    setShowAiMenu(false);
    setAiLoading(true);
    try {
      const token = localStorage.getItem('token') || localStorage.getItem('accessToken');
      const res = await fetch('/api/connect/ai/summarize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ conversationId }),
      });
      if (res.ok) {
        const data = await res.json();
        setAiSummaryTitle('Executive Discussion Summary');
        setAiSummary(data.summary);
      }
    } catch (err) {
      console.error('Summarize error:', err);
    } finally {
      setAiLoading(false);
    }
  };

  const handleAiExtractActions = async () => {
    setShowAiMenu(false);
    setAiLoading(true);
    try {
      const token = localStorage.getItem('token') || localStorage.getItem('accessToken');
      const res = await fetch('/api/connect/ai/extract-actions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ conversationId }),
      });
      if (res.ok) {
        const data = await res.json();
        setExtractedActions(data.actionItems || []);
      }
    } catch (err) {
      console.error('Extract actions error:', err);
    } finally {
      setAiLoading(false);
    }
  };

  const handleAcknowledge = async (announcementId: string) => {
    try {
      const token = localStorage.getItem('token') || localStorage.getItem('accessToken');
      const res = await fetch(`/api/connect/announcements/${announcementId}/ack`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        setMessages((prev) =>
          prev.map((m) => {
            if (m.announcement?.id === announcementId) {
              return {
                ...m,
                announcement: { ...m.announcement, acknowledged: true },
              };
            }
            return m;
          })
        );
      }
    } catch (err) {
      console.error('Failed to acknowledge announcement:', err);
    }
  };

  const handleTogglePin = async (messageId: string) => {
    try {
      const token = localStorage.getItem('token') || localStorage.getItem('accessToken');
      const res = await fetch(`/api/connect/messages/${messageId}/pin`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const pRes = await fetch(`/api/connect/conversations/${conversationId}/pins`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (pRes.ok) {
          const pData = await pRes.json();
          setPins(pData.pins || []);
        }
      }
    } catch (err) {
      console.error('Toggle pin error:', err);
    }
  };

  const handleToggleSave = async (messageId: string) => {
    try {
      const token = localStorage.getItem('token') || localStorage.getItem('accessToken');
      await fetch(`/api/connect/messages/${messageId}/save`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
    } catch (err) {
      console.error('Save message error:', err);
    }
  };

  const handleSaveEdit = async (messageId: string) => {
    if (!editText.trim()) return;
    try {
      const token = localStorage.getItem('token') || localStorage.getItem('accessToken');
      const res = await fetch(`/api/connect/messages/${messageId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ body: editText.trim() }),
      });
      if (res.ok) {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === messageId ? { ...m, body: editText.trim(), edited_at: new Date() } : m
          )
        );
        setEditingMessageId(null);
        setEditText('');
      } else {
        const err = await res.json();
        alert(err.error || 'Failed to edit message');
      }
    } catch (err) {
      console.error('Edit error:', err);
    }
  };

  const handleDeleteMessage = async (messageId: string) => {
    if (!confirm('Are you sure you want to delete this message?')) return;
    try {
      const token = localStorage.getItem('token') || localStorage.getItem('accessToken');
      const res = await fetch(`/api/connect/messages/${messageId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === messageId ? { ...m, body: '[message deleted]', deleted_at: new Date() } : m
          )
        );
      }
    } catch (err) {
      console.error('Delete error:', err);
    }
  };

  // Load conversation details & initial messages
  useEffect(() => {
    let isMounted = true;
    setLoading(true);

    const loadData = async () => {
      try {
        const token = localStorage.getItem('token') || localStorage.getItem('accessToken');
        const [convRes, msgsRes, pinsRes] = await Promise.all([
          fetch(`/api/connect/conversations/${conversationId}`, {
            headers: { Authorization: `Bearer ${token}` },
          }),
          fetch(`/api/connect/conversations/${conversationId}/messages?limit=50`, {
            headers: { Authorization: `Bearer ${token}` },
          }),
          fetch(`/api/connect/conversations/${conversationId}/pins`, {
            headers: { Authorization: `Bearer ${token}` },
          }),
        ]);

        if (convRes.ok && msgsRes.ok) {
          const convData = await convRes.json();
          const msgsData = await msgsRes.json();
          if (isMounted) {
            setConversation(convData.conversation);
            setMessages(msgsData.messages);
            setLoading(false);

            // Mark read up to latest message seq
            if (msgsData.messages.length > 0) {
              const lastSeq = msgsData.messages[msgsData.messages.length - 1].seq;
              connectSocket.sendRead(conversationId, lastSeq);
            }
          }
        }
        if (pinsRes.ok && isMounted) {
          const pinsData = await pinsRes.json();
          setPins(pinsData.pins || []);
        }
      } catch (err) {
        console.error('Failed to load conversation:', err);
        if (isMounted) setLoading(false);
      }
    };

    loadData();

    // Subscribe to live WebSocket events
    const unsubscribe = connectSocket.subscribe((event) => {
      if (event.conversationId === conversationId) {
        if (event.type === 'message.new') {
          setMessages((prev) => {
            if (prev.some((m) => m.id === event.message.id)) return prev;
            return [...prev, event.message];
          });
          // Mark read
          if (event.message?.seq) {
            connectSocket.sendRead(conversationId, event.message.seq);
          }
        } else if (event.type === 'receipt') {
          // Update delivered/read ticks
          setMessages((prev) =>
            prev.map((m) =>
              m.seq <= event.readSeq ? { ...m, isRead: true } : m
            )
          );
        }
      }
    });

    return () => {
      isMounted = false;
      unsubscribe();
    };
  }, [conversationId]);

  // Scroll to bottom on new messages
  useEffect(() => {
    streamBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, typingUsers]);

  // Start Call (Audio or Video)
  const handleStartCall = async (kind: 'call' | 'huddle' | 'meeting') => {
    try {
      const token = localStorage.getItem('token') || localStorage.getItem('accessToken');
      const res = await fetch('/api/connect/calls', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          conversationId,
          kind,
          title: conversation?.title || 'AccreditIQ Call',
        }),
      });

      if (res.ok) {
        const data = await res.json();
        dispatch(
          setActiveCall({
            callId: data.call.id,
            conversationId,
            kind,
            livekitRoom: data.livekitRoom,
            token: data.token,
            title: data.call.title,
          })
        );
      }
    } catch (err) {
      console.error('Start call error:', err);
    }
  };

  // Toggle reaction emoji
  const handleReaction = async (messageId: string, emoji: string) => {
    try {
      const token = localStorage.getItem('token') || localStorage.getItem('accessToken');
      await fetch(`/api/connect/messages/${messageId}/reactions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ emoji }),
      });
      // Optimistic update
      setMessages((prev) =>
        prev.map((m) => {
          if (m.id !== messageId) return m;
          const reactions = m.reactions || [];
          const exists = reactions.some((r: any) => r.emoji === emoji && r.user_id === currentUser?.id);
          const updated = exists
            ? reactions.filter((r: any) => !(r.emoji === emoji && r.user_id === currentUser?.id))
            : [...reactions, { emoji, user_id: currentUser?.id }];
          return { ...m, reactions: updated };
        })
      );
    } catch (err) {
      console.error('Reaction error:', err);
    }
  };

  return (
    <div className="flex flex-col h-full bg-slate-50 dark:bg-slate-950 overflow-hidden">
      {/* ── Conversation Header ── */}
      <div className="h-14 px-3.5 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-between shrink-0 shadow-xs">
        <div className="flex items-center gap-2.5 min-w-0">
          {onBack && (
            <button
              onClick={onBack}
              className="p-1 rounded-lg text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <ArrowLeft size={18} />
            </button>
          )}

          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h3 className="font-semibold text-sm text-slate-900 dark:text-slate-100 truncate">
                {conversation?.title || 'Conversation'}
              </h3>
              {/* Presence Dot for DM */}
              {conversation?.type === 'dm' && (
                <span
                  className="w-2 h-2 rounded-full shrink-0 bg-emerald-500"
                  title="Online"
                />
              )}
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              {typingUsers.length > 0
                ? `${typingUsers.join(', ')} typing...`
                : conversation?.type === 'criterion_channel'
                ? `Criterion Workspace Channel`
                : `${conversation?.members?.length || 2} participants`}
            </p>
          </div>
        </div>

        {/* Action Buttons: AI Assistant, Audio Call & Video Call */}
        <div className="flex items-center gap-1 relative">
          <button
            onClick={() => setShowAiMenu((prev) => !prev)}
            title="AI Assistant (Catch-Up, Summary, Extract Actions)"
            className={`p-2 rounded-lg transition-colors ${
              showAiMenu
                ? 'bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-300'
                : 'text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/40'
            }`}
          >
            <Sparkles size={16} />
          </button>

          {showAiMenu && (
            <div className="absolute right-0 top-full mt-1 w-52 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl shadow-xl p-1.5 z-30 text-xs">
              <button
                onClick={handleAiCatchup}
                className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 flex items-center justify-between"
              >
                <span>⚡ Catch Me Up</span>
                <span className="text-[10px] text-slate-400">Pool G2</span>
              </button>
              <button
                onClick={handleAiSummarize}
                className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 flex items-center justify-between"
              >
                <span>📝 Summarize Discussion</span>
                <span className="text-[10px] text-slate-400">Pool G2</span>
              </button>
              <button
                onClick={handleAiExtractActions}
                className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 flex items-center justify-between"
              >
                <span>📋 Extract Action Items</span>
                <span className="text-[10px] text-slate-400">Pool G3</span>
              </button>
            </div>
          )}

          <button
            onClick={() => handleStartCall('call')}
            title="Start Audio Call"
            className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <Phone size={16} />
          </button>
          <button
            onClick={() => handleStartCall('call')}
            title="Start Video Meeting"
            className="p-2 rounded-lg text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 rounded-lg transition-colors"
          >
            <Video size={17} />
          </button>
        </div>
      </div>

      {/* ── Context Linking Banner (NBA Anchor) ── */}
      {conversation?.context_type && (
        <div className="bg-amber-50 dark:bg-amber-950/40 border-b border-amber-200/80 dark:border-amber-900/40 px-3.5 py-1.5 flex items-center justify-between text-xs text-amber-900 dark:text-amber-200 shrink-0">
          <div className="flex items-center gap-2 truncate">
            <FileText size={14} className="text-amber-600 shrink-0" />
            <span className="font-semibold uppercase tracking-wider text-[10px] bg-amber-200 dark:bg-amber-800/80 px-1.5 py-0.5 rounded">
              {conversation.context_type}
            </span>
            <span className="truncate font-medium">
              Linked to {conversation.context_id || 'NBA Item'}
            </span>
          </div>
          <button
            onClick={() => {
              if (conversation.context_type === 'criterion') {
                window.location.href = `/criteria/${conversation.context_id}`;
              }
            }}
            className="flex items-center gap-1 text-[11px] font-semibold text-amber-700 dark:text-amber-300 hover:underline shrink-0"
          >
            <span>Open</span>
            <ExternalLink size={12} />
          </button>
        </div>
      )}

      {/* ── AI Summary Banner ── */}
      {aiSummary && (
        <div className="bg-gradient-to-r from-amber-50 to-orange-50 dark:from-slate-800 dark:to-slate-800/80 border-b border-amber-200 dark:border-slate-700 p-3 text-xs shrink-0 animate-in fade-in duration-150">
          <div className="flex items-center justify-between font-bold text-amber-900 dark:text-amber-200 mb-1.5">
            <div className="flex items-center gap-1.5">
              <Sparkles size={14} className="text-amber-500" />
              <span>{aiSummaryTitle}</span>
            </div>
            <button
              onClick={() => setAiSummary(null)}
              className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            >
              <X size={14} />
            </button>
          </div>
          <div className="text-slate-800 dark:text-slate-200 whitespace-pre-wrap leading-relaxed">
            {aiSummary}
          </div>
        </div>
      )}

      {/* ── Pinned Messages Banner ── */}
      {pins.length > 0 && (
        <div className="bg-indigo-50/90 dark:bg-slate-800/80 border-b border-indigo-100 dark:border-slate-700/80 px-3.5 py-1.5 flex items-center justify-between text-xs text-indigo-950 dark:text-indigo-200 shrink-0">
          <div className="flex items-center gap-1.5 truncate">
            <Pin size={13} className="text-indigo-600 shrink-0 rotate-45" />
            <span className="font-bold text-[11px]">Pinned:</span>
            <span className="truncate text-slate-700 dark:text-slate-300">
              {pins[0].body}
            </span>
            <span className="text-[10px] text-slate-400 shrink-0">
              ({pins.length} pinned)
            </span>
          </div>
          <button
            onClick={() => handleTogglePin(pins[0].id)}
            className="text-[10px] text-slate-400 hover:text-red-500 font-semibold shrink-0 ml-2"
          >
            Unpin
          </button>
        </div>
      )}

      {/* ── Message Stream ── */}
      <div className="flex-1 overflow-y-auto p-3.5 space-y-3.5 scrollbar-thin">
        {loading ? (
          <div className="flex items-center justify-center h-full text-slate-400 text-xs">
            Loading messages...
          </div>
        ) : messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-center text-slate-400 text-xs px-4">
            <p className="font-medium text-slate-600 dark:text-slate-300 mb-1">No messages yet</p>
            <p>Send a message below or assign a task card to begin collaborating.</p>
          </div>
        ) : (
          messages.map((msg) => {
            const isMe = msg.sender_id === currentUser?.id;
            return (
              <div
                key={msg.id}
                className={`flex flex-col ${isMe ? 'items-end' : 'items-start'} group`}
              >
                {/* Sender Name & Role */}
                {!isMe && (
                  <div className="flex items-center gap-1.5 mb-1 px-1 text-[11px] text-slate-500">
                    <span className="font-semibold text-slate-700 dark:text-slate-300">
                      {msg.sender_name || 'Member'}
                    </span>
                    <span className="uppercase text-[9px] font-bold bg-slate-200 dark:bg-slate-700 px-1 rounded text-slate-600 dark:text-slate-400">
                      {msg.sender_role || 'faculty'}
                    </span>
                  </div>
                )}

                {/* Message Bubble */}
                <div
                  className={`relative max-w-[85%] rounded-2xl p-2.5 shadow-xs text-sm ${
                    isMe
                      ? 'bg-indigo-600 text-white rounded-br-xs'
                      : 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200/80 dark:border-slate-700/80 rounded-bl-xs'
                  } ${
                    msg.priority === 'urgent'
                      ? 'ring-2 ring-rose-500/80'
                      : ''
                  }`}
                >
                  {/* Urgent Marker */}
                  {msg.priority === 'urgent' && (
                    <div className="text-[10px] font-bold uppercase tracking-wider text-rose-300 mb-1 flex items-center gap-1">
                      <span>🚨 Urgent Priority</span>
                    </div>
                  )}

                  {/* Body Text / Inline Edit */}
                  {editingMessageId === msg.id ? (
                    <div className="space-y-1.5 my-1">
                      <input
                        type="text"
                        value={editText}
                        onChange={(e) => setEditText(e.target.value)}
                        className="w-full p-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-600 rounded-lg text-slate-900 dark:text-slate-100"
                      />
                      <div className="flex items-center gap-1.5 justify-end">
                        <button
                          onClick={() => setEditingMessageId(null)}
                          className="px-2 py-0.5 text-[10px] rounded hover:bg-slate-200 text-slate-600 dark:text-slate-300"
                        >
                          Cancel
                        </button>
                        <button
                          onClick={() => handleSaveEdit(msg.id)}
                          className="px-2 py-0.5 text-[10px] bg-indigo-600 text-white rounded font-bold"
                        >
                          Save
                        </button>
                      </div>
                    </div>
                  ) : (
                    <p className={`whitespace-pre-wrap leading-relaxed break-words ${msg.deleted_at ? 'italic opacity-60' : ''}`}>
                      {msg.body}
                    </p>
                  )}

                  {/* Structured Request Card */}
                  {msg.request_card && (
                    <RequestCardView card={msg.request_card} />
                  )}

                  {/* Interactive Poll Card */}
                  {msg.poll && (
                    <PollCardView poll={msg.poll} />
                  )}

                  {/* Official Announcement Card */}
                  {msg.announcement && (
                    <div className="bg-slate-900/10 dark:bg-white/10 border border-slate-300 dark:border-white/20 rounded-xl p-3 my-2 text-xs">
                      <div className="flex items-center justify-between mb-1.5 font-bold">
                        <div className="flex items-center gap-1.5">
                          <Megaphone size={14} className="text-amber-500 dark:text-amber-300" />
                          <span>{msg.context?.title || 'Official Notice Directive'}</span>
                        </div>
                        {msg.announcement.ack_deadline && (
                          <span className="text-[10px] opacity-75">
                            Due: {new Date(msg.announcement.ack_deadline).toLocaleDateString()}
                          </span>
                        )}
                      </div>

                      {msg.announcement.curr_hash && (
                        <div className="text-[9px] opacity-60 font-mono mb-2">
                          SHA-256: {msg.announcement.curr_hash.substring(0, 16)}... (Tamper Sealed)
                        </div>
                      )}

                      <div className="flex items-center gap-2 mt-2 pt-2 border-t border-slate-200 dark:border-white/10">
                        {msg.announcement.requires_ack && (
                          msg.announcement.acknowledged ? (
                            <span className="flex items-center gap-1 text-[11px] font-bold text-emerald-600 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 px-2 py-1 rounded-lg">
                              <CheckCircle2 size={13} />
                              Acknowledged
                            </span>
                          ) : (
                            <button
                              onClick={() => handleAcknowledge(msg.announcement.id)}
                              className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-bold text-xs shadow-xs"
                            >
                              Acknowledge Receipt
                            </button>
                          )
                        )}

                        {(msg.sender_id === currentUser?.id || ['director', 'principal', 'hod', 'iqac_coordinator'].includes(currentUser?.role?.toLowerCase() || '')) && (
                          <button
                            onClick={() => setSelectedAckAnnouncementId(msg.announcement.id)}
                            className="px-2 py-1 bg-slate-200 dark:bg-white/20 hover:bg-slate-300 dark:hover:bg-white/30 text-slate-800 dark:text-white rounded-lg font-medium text-xs ml-auto"
                          >
                            Track Responses
                          </button>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Audio Voice Note Player */}
                  {msg.attachments?.some((a: any) => a.type?.includes('audio')) && (
                    <div className="flex items-center gap-2 mt-2 bg-black/10 p-2 rounded-lg">
                      <Volume2 size={16} />
                      <span className="text-xs font-medium">Voice Note</span>
                      <audio
                        controls
                        src={msg.attachments.find((a: any) => a.type?.includes('audio')).data}
                        className="h-7 w-48"
                      />
                    </div>
                  )}

                  {/* Bubble Footer: Timestamp & Receipt Tick */}
                  <div
                    className={`flex items-center justify-end gap-1 mt-1 text-[10px] ${
                      isMe ? 'text-indigo-200' : 'text-slate-400'
                    }`}
                  >
                    <span>
                      {new Date(msg.created_at).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                    {isMe && (
                      <span title={msg.isRead ? 'Read' : 'Delivered'}>
                        {msg.isRead ? <CheckCheck size={12} /> : <Check size={12} />}
                      </span>
                    )}
                  </div>
                </div>

                {/* Reactions list */}
                {msg.reactions && msg.reactions.length > 0 && (
                  <div className="flex items-center gap-1 mt-1 px-1">
                    {msg.reactions.map((r: any, idx: number) => (
                      <span
                        key={idx}
                        className="text-xs bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-1.5 py-0.5 rounded-full"
                      >
                        {r.emoji}
                      </span>
                    ))}
                  </div>
                )}

                {/* Quick Action buttons on hover */}
                <div className="opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1 mt-0.5 px-1 flex-wrap">
                  <button
                    onClick={() => handleReaction(msg.id, '👍')}
                    className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700 text-xs"
                  >
                    👍
                  </button>
                  <button
                    onClick={() => handleReaction(msg.id, '❤️')}
                    className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700 text-xs"
                  >
                    ❤️
                  </button>
                  <button
                    onClick={() => setActiveThreadRoot(msg)}
                    title="Reply in Thread"
                    className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-500 text-xs flex items-center gap-0.5"
                  >
                    <MessageSquare size={12} />
                  </button>
                  <button
                    onClick={() => handleTogglePin(msg.id)}
                    title="Pin Message"
                    className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-500 text-xs flex items-center gap-0.5"
                  >
                    <Pin size={12} />
                  </button>
                  <button
                    onClick={() => handleToggleSave(msg.id)}
                    title="Bookmark Message"
                    className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-500 text-xs flex items-center gap-0.5"
                  >
                    <Bookmark size={12} />
                  </button>
                  {isMe && !msg.deleted_at && (
                    <>
                      <button
                        onClick={() => {
                          setEditingMessageId(msg.id);
                          setEditText(msg.body);
                        }}
                        title="Edit Message"
                        className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-500 text-xs flex items-center gap-0.5"
                      >
                        <Edit2 size={12} />
                      </button>
                      <button
                        onClick={() => handleDeleteMessage(msg.id)}
                        title="Delete Message"
                        className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700 text-rose-500 text-xs flex items-center gap-0.5"
                      >
                        <Trash2 size={12} />
                      </button>
                    </>
                  )}
                  <button
                    onClick={() => setReplyTo(msg)}
                    title="Quote Reply"
                    className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-500 text-xs flex items-center gap-0.5"
                  >
                    <Reply size={12} />
                  </button>
                </div>
              </div>
            );
          })
        )}
        <div ref={streamBottomRef} />
      </div>

      {/* ── Composer ── */}
      <MessageComposer
        conversationId={conversationId}
        replyTo={replyTo}
        onCancelReply={() => setReplyTo(null)}
      />

      {/* ── Acknowledgement Tracker Modal ── */}
      {selectedAckAnnouncementId && (
        <AckTrackerModal
          announcementId={selectedAckAnnouncementId}
          isOpen={!!selectedAckAnnouncementId}
          onClose={() => setSelectedAckAnnouncementId(null)}
        />
      )}

      {/* ── Inline Reply Thread Drawer ── */}
      {activeThreadRoot && (
        <ThreadDrawer
          rootMessage={activeThreadRoot}
          conversationId={conversationId}
          isOpen={!!activeThreadRoot}
          onClose={() => setActiveThreadRoot(null)}
        />
      )}

      {/* ── AI Action Items Review Modal ── */}
      {extractedActions && (
        <ActionItemsReviewModal
          conversationId={conversationId}
          items={extractedActions}
          isOpen={!!extractedActions}
          onClose={() => setExtractedActions(null)}
        />
      )}
    </div>
  );
}
