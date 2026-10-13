/**
 * AccreditIQ Connect — Compact Panel (Bottom-Right Pop-Up)
 * 
 * 380 x 560 px floating window that smoothly expands into chat.
 * Contains:
 * - Header with Quick Switcher, Expand to Full-Page, and Minimize
 * - Seamless switching between ConversationList and active ConversationView
 * - "New Message" dialog scoped by server-enforced permissions
 */

import React, { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { RootState } from '@/store';
import {
  setPanelOpen,
  setActiveConversationId,
  setQuickSwitcherOpen,
} from '@/store/connectSlice';
import ConversationList from './ConversationList';
import ConversationView from './ConversationView';
import {
  Maximize2,
  Minus,
  Plus,
  Command,
  Search,
  Users,
  X,
  MessageCircle,
} from 'lucide-react';

export default function ConnectCompactPanel() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const panelOpen = useSelector((state: RootState) => state.connect.panelOpen);
  const activeConversationId = useSelector((state: RootState) => state.connect.activeConversationId);
  const preSelectedRecipientId = useSelector((state: RootState) => state.connect.preSelectedRecipientId);
  const user = useSelector((state: RootState) => state.auth.currentUser);

  const [showNewChatModal, setShowNewChatModal] = useState(false);
  const [recipientSearch, setRecipientSearch] = useState('');
  const [availableUsers, setAvailableUsers] = useState<any[]>([]);

  if (!panelOpen) return null;

  // Open full page view
  const handleExpandFullPage = () => {
    dispatch(setPanelOpen(false));
    if (activeConversationId) {
      navigate(`/messages/${activeConversationId}`);
    } else {
      navigate('/messages');
    }
  };

  // Open New DM Modal
  const openNewChat = async () => {
    setShowNewChatModal(true);
    try {
      const token = localStorage.getItem('token') || localStorage.getItem('accessToken');
      const res = await fetch('/api/admin/users', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setAvailableUsers((data.users || []).filter((u: any) => u.id !== user?.id));
      }
    } catch (err) {
      console.error('Failed to load users for new chat:', err);
    }
  };

  // Start new DM with selected recipient
  const startDM = async (recipientId: string) => {
    try {
      const token = localStorage.getItem('token') || localStorage.getItem('accessToken');
      const res = await fetch('/api/connect/conversations', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          type: 'dm',
          recipientId,
        }),
      });

      if (res.ok) {
        const data = await res.json();
        setShowNewChatModal(false);
        dispatch(setActiveConversationId(data.conversationId));
      } else {
        const errData = await res.json();
        alert(errData.error || 'Failed to start conversation');
      }
    } catch (err) {
      console.error('Start DM error:', err);
    }
  };

  return (
    <div
      className="fixed z-50 bottom-24 right-6 w-[385px] h-[570px] max-w-[calc(100vw-24px)] max-h-[calc(100vh-110px)] rounded-2xl shadow-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 flex flex-col overflow-hidden backdrop-blur-xl animate-in fade-in slide-in-from-bottom-5 duration-200"
      style={{
        boxShadow: '0 20px 60px rgba(0,0,0,0.2), 0 4px 20px rgba(79,70,229,0.15)',
      }}
    >
      {/* ── Compact Panel Header ── */}
      <div className="h-12 px-3.5 bg-gradient-to-r from-indigo-600 to-indigo-700 text-white flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded-lg bg-white/20 flex items-center justify-center font-bold text-xs">
            IQ
          </div>
          <span className="font-bold text-xs tracking-wide">AccreditIQ Connect</span>
        </div>

        <div className="flex items-center gap-1">
          {/* Quick switcher trigger */}
          <button
            onClick={() => dispatch(setQuickSwitcherOpen(true))}
            title="Quick Switcher (Ctrl+K)"
            className="p-1.5 rounded-lg text-white/80 hover:text-white hover:bg-white/10 transition-colors"
          >
            <Command size={14} />
          </button>

          {/* New message */}
          <button
            onClick={openNewChat}
            title="New Direct Message"
            className="p-1.5 rounded-lg text-white/80 hover:text-white hover:bg-white/10 transition-colors"
          >
            <Plus size={15} />
          </button>

          {/* Expand to full page */}
          <button
            onClick={handleExpandFullPage}
            title="Open Full Page View (/messages)"
            className="p-1.5 rounded-lg text-white/80 hover:text-white hover:bg-white/10 transition-colors"
          >
            <Maximize2 size={13} />
          </button>

          {/* Minimise panel */}
          <button
            onClick={() => dispatch(setPanelOpen(false))}
            title="Minimise (Ctrl+Shift+M)"
            className="p-1.5 rounded-lg text-white/80 hover:text-white hover:bg-white/10 transition-colors"
          >
            <Minus size={15} />
          </button>
        </div>
      </div>

      {/* ── Main View (Conversation or List) ── */}
      <div className="flex-1 overflow-hidden relative">
        {activeConversationId ? (
          <ConversationView
            conversationId={activeConversationId}
            onBack={() => dispatch(setActiveConversationId(null))}
          />
        ) : (
          <ConversationList
            onSelectConversation={(id) => dispatch(setActiveConversationId(id))}
          />
        )}

        {/* ── New Chat Recipient Picker Dialog ── */}
        {showNewChatModal && (
          <div className="absolute inset-0 bg-white dark:bg-slate-900 z-30 flex flex-col p-3 animate-in fade-in duration-150">
            <div className="flex items-center justify-between mb-2 pb-2 border-b border-slate-200 dark:border-slate-800">
              <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                New Direct Message
              </span>
              <button
                onClick={() => setShowNewChatModal(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X size={16} />
              </button>
            </div>

            <div className="relative mb-2">
              <Search size={14} className="absolute left-2.5 top-2.5 text-slate-400" />
              <input
                type="text"
                value={recipientSearch}
                onChange={(e) => setRecipientSearch(e.target.value)}
                placeholder="Search colleagues by name or role..."
                className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-100 dark:bg-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {availableUsers
                .filter((u) => u.name?.toLowerCase().includes(recipientSearch.toLowerCase()))
                .map((u) => (
                  <div
                    key={u.id}
                    onClick={() => startDM(u.id)}
                    className="p-2.5 flex items-center justify-between hover:bg-indigo-50 dark:hover:bg-slate-800 cursor-pointer rounded-lg transition-colors"
                  >
                    <div>
                      <p className="font-semibold text-slate-800 dark:text-slate-200">{u.name}</p>
                      <p className="text-[10px] text-slate-400">{u.email}</p>
                    </div>
                    <span className="uppercase text-[9px] font-bold bg-slate-100 dark:bg-slate-700 px-1.5 py-0.5 rounded text-slate-600 dark:text-slate-300">
                      {u.role}
                    </span>
                  </div>
                ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
