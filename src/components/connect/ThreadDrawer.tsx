/**
 * AccreditIQ Connect — Inline Reply Thread Drawer
 * 
 * Side panel rendering root message and conversational branch with:
 * - Real-time thread replies
 * - Thread-specific message composer
 * - Monotonic sequencing linked to thread root
 */

import React, { useState, useEffect } from 'react';
import { useSelector } from 'react-redux';
import { RootState } from '@/store';
import {
  X,
  MessageSquare,
  CornerDownRight,
  Send,
  User,
  Check,
  CheckCheck,
} from 'lucide-react';

interface Props {
  rootMessage: any;
  conversationId: string;
  isOpen: boolean;
  onClose: () => void;
}

export default function ThreadDrawer({
  rootMessage,
  conversationId,
  isOpen,
  onClose,
}: Props) {
  const currentUser = useSelector((state: RootState) => state.auth.currentUser);
  const [replies, setReplies] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [replyText, setReplyText] = useState('');
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (!isOpen || !rootMessage?.id) return;

    const fetchThread = async () => {
      try {
        const token = localStorage.getItem('token') || localStorage.getItem('accessToken');
        const res = await fetch(`/api/connect/messages/${rootMessage.id}/thread`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) {
          const data = await res.json();
          setReplies(data.replies || []);
        }
      } catch (err) {
        console.error('Failed to load thread:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchThread();
  }, [isOpen, rootMessage?.id]);

  if (!isOpen || !rootMessage) return null;

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!replyText.trim() || sending) return;

    setSending(true);
    try {
      const token = localStorage.getItem('token') || localStorage.getItem('accessToken');
      const res = await fetch(`/api/connect/conversations/${conversationId}/messages`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          body: replyText.trim(),
          threadRootId: rootMessage.id,
          replyToId: rootMessage.id,
          type: 'text',
        }),
      });

      if (res.ok) {
        const data = await res.json();
        setReplies((prev) => [...prev, data.message]);
        setReplyText('');
      }
    } catch (err) {
      console.error('Send thread reply error:', err);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="absolute inset-y-0 right-0 w-full sm:w-80 bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 z-40 flex flex-col shadow-2xl animate-in slide-in-from-right duration-200">
      {/* Header */}
      <div className="h-12 px-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0 bg-slate-50/50 dark:bg-slate-900/50">
        <div className="flex items-center gap-2">
          <MessageSquare size={16} className="text-indigo-600 dark:text-indigo-400" />
          <span className="font-bold text-xs text-slate-800 dark:text-slate-200">Thread</span>
        </div>
        <button
          onClick={onClose}
          className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <X size={16} />
        </button>
      </div>

      {/* Root Message Card */}
      <div className="p-3.5 bg-slate-50 dark:bg-slate-800/40 border-b border-slate-200 dark:border-slate-800 shrink-0">
        <div className="flex items-center justify-between mb-1 text-[11px]">
          <span className="font-bold text-slate-800 dark:text-slate-200">
            {rootMessage.sender_name || 'Staff Member'}
          </span>
          <span className="text-slate-400 text-[10px]">
            {new Date(rootMessage.created_at).toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
            })}
          </span>
        </div>
        <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed break-words">
          {rootMessage.body}
        </p>
      </div>

      {/* Replies Stream */}
      <div className="flex-1 overflow-y-auto p-3 space-y-3 scrollbar-thin">
        {loading ? (
          <div className="p-4 text-center text-xs text-slate-400">Loading replies...</div>
        ) : replies.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-400">
            No replies yet. Start the thread below.
          </div>
        ) : (
          replies.map((r) => {
            const isMe = r.sender_id === currentUser?.id;
            return (
              <div key={r.id} className="text-xs">
                <div className="flex items-center justify-between text-[10px] text-slate-400 mb-0.5">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">
                    {r.sender_name || (isMe ? 'You' : 'Staff')}
                  </span>
                  <span>
                    {new Date(r.created_at).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
                <div
                  className={`p-2 rounded-xl text-xs break-words ${
                    isMe
                      ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-950 dark:text-indigo-200 border border-indigo-200/60 dark:border-indigo-900/60'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200'
                  }`}
                >
                  {r.body}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Reply Input */}
      <form onSubmit={handleSendReply} className="p-2.5 border-t border-slate-200 dark:border-slate-800 shrink-0 flex items-center gap-1.5 bg-white dark:bg-slate-900">
        <input
          type="text"
          value={replyText}
          onChange={(e) => setReplyText(e.target.value)}
          placeholder="Reply in thread..."
          className="flex-1 py-1.5 px-3 bg-slate-100 dark:bg-slate-800 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-900 dark:text-slate-100"
        />
        <button
          type="submit"
          disabled={!replyText.trim() || sending}
          className="p-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl disabled:opacity-50 transition-colors"
        >
          <Send size={13} />
        </button>
      </form>
    </div>
  );
}
