/**
 * AccreditIQ Connect — Unified Launcher Dock
 * 
 * Houses both AccreditIQ Connect Messenger and the AI Assistant side-by-side
 * in the bottom-right corner without overlapping.
 * 
 * Includes:
 * - Unread notification badge:
 *   - Red for @mentions and urgent priority notices
 *   - Blue for normal unread messages
 *   - Subtle pulse animation when an unread urgent item is waiting
 * - Keyboard listeners:
 *   - Ctrl/Cmd+Shift+M: Toggle Connect Messenger
 *   - Ctrl/Cmd+K: Open Quick Switcher
 *   - Esc: Close compact panel
 */

import React, { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { RootState } from '@/store';
import {
  togglePanel,
  setPanelOpen,
  setQuickSwitcherOpen,
  setUnreadCounts,
} from '@/store/connectSlice';
import { connectSocket } from '@/services/connectSocket';
import ConnectCompactPanel from './ConnectCompactPanel';
import QuickSwitcher from './QuickSwitcher';
import { MessageSquare, Bot, Sparkles, AlertCircle } from 'lucide-react';

export default function ConnectDock() {
  const dispatch = useDispatch();
  const panelOpen = useSelector((state: RootState) => state.connect.panelOpen);
  const unreadCounts = useSelector((state: RootState) => state.connect.unreadCounts);
  const isAuthenticated = useSelector((state: RootState) => !!state.auth.currentUser);

  // Initialize WebSocket connection when authenticated
  useEffect(() => {
    if (isAuthenticated) {
      connectSocket.connect();
    }
    return () => {
      // Keep socket alive across navigation
    };
  }, [isAuthenticated]);

  // Global Keyboard Shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ctrl+Shift+M or Cmd+Shift+M: Toggle Connect Messenger
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && (e.key === 'M' || e.key === 'm')) {
        e.preventDefault();
        dispatch(togglePanel());
      }

      // Ctrl+K or Cmd+K: Open Quick Switcher
      if ((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K')) {
        e.preventDefault();
        dispatch(setQuickSwitcherOpen(true));
      }

      // Esc: Close Compact Panel
      if (e.key === 'Escape') {
        if (panelOpen) dispatch(setPanelOpen(false));
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [panelOpen, dispatch]);

  if (!isAuthenticated) return null;

  const hasUrgent = unreadCounts.urgent > 0 || unreadCounts.mentions > 0;
  const totalUnread = unreadCounts.total;

  return (
    <>
      {/* ── Compact Chat Pop-up ── */}
      <ConnectCompactPanel />

      {/* ── Quick Switcher (Ctrl+K) ── */}
      <QuickSwitcher />

      {/* ── Unified Floating Dock ── */}
      <div
        className="fixed z-40 bottom-6 right-6 flex items-center gap-3 p-1.5 bg-white/90 dark:bg-slate-900/90 backdrop-blur-xl border border-slate-200/90 dark:border-slate-800 rounded-full shadow-2xl transition-all duration-300"
        style={{
          boxShadow: '0 8px 32px rgba(0,0,0,0.15), 0 2px 8px rgba(79,70,229,0.2)',
        }}
      >
        {/* Connect Messenger Button */}
        <button
          onClick={() => dispatch(togglePanel())}
          title="AccreditIQ Connect (Ctrl+Shift+M)"
          aria-label="AccreditIQ Connect"
          className={`relative flex items-center justify-center w-12 h-12 rounded-full transition-transform active:scale-95 shadow-md ${
            panelOpen
              ? 'bg-indigo-700 text-white shadow-indigo-600/40'
              : 'bg-gradient-to-tr from-indigo-600 via-indigo-500 to-blue-500 text-white hover:brightness-110 shadow-indigo-500/30'
          }`}
        >
          <MessageSquare size={22} />

          {/* Unread Badge: Red for mentions/urgent, Blue for normal */}
          {totalUnread > 0 && (
            <span
              className={`absolute -top-1 -right-1 flex items-center justify-center min-w-[20px] h-5 px-1 rounded-full text-[11px] font-bold text-white border-2 border-white dark:border-slate-900 shadow-sm ${
                hasUrgent ? 'bg-rose-600 animate-pulse' : 'bg-blue-600'
              }`}
            >
              {totalUnread > 99 ? '99+' : totalUnread}
            </span>
          )}
        </button>

        {/* AI Assistant Button (Direct Trigger to Chatbot) */}
        <button
          onClick={() => {
            // Trigger the existing AI assistant drawer
            const chatTrigger = document.querySelector('[aria-label="Text Chat"]') as HTMLButtonElement;
            if (chatTrigger) chatTrigger.click();
          }}
          title="AccreditIQ AI Assistant"
          aria-label="AccreditIQ AI Assistant"
          className="flex items-center justify-center w-12 h-12 rounded-full bg-gradient-to-tr from-emerald-500 to-teal-600 text-white hover:brightness-110 active:scale-95 transition-transform shadow-md shadow-emerald-500/25"
        >
          <Sparkles size={20} />
        </button>
      </div>
    </>
  );
}
