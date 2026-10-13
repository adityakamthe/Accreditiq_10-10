/**
 * AccreditIQ Connect — Quick Switcher (Ctrl+K Command Palette)
 * 
 * Rapid keyboard navigation across:
 * - Colleagues & Faculty members
 * - Department & Criterion channels
 * - Leadership channels
 * - Messages & search terms
 */

import React, { useState, useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { RootState } from '@/store';
import {
  setQuickSwitcherOpen,
  setActiveConversationId,
  setPanelOpen,
} from '@/store/connectSlice';
import { Search, User, Hash, FileText, ArrowRight, X } from 'lucide-react';

export default function QuickSwitcher() {
  const dispatch = useDispatch();
  const isOpen = useSelector((state: RootState) => state.connect.quickSwitcherOpen);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<any[]>([]);
  const [selectedIndex, setSelectedIndex] = useState(0);

  useEffect(() => {
    if (!isOpen) {
      setQuery('');
      setResults([]);
      return;
    }

    // Load channels and people matching query
    const loadResults = async () => {
      try {
        const token = localStorage.getItem('token') || localStorage.getItem('accessToken');
        const [convsRes, usersRes] = await Promise.all([
          fetch('/api/connect/conversations', {
            headers: { Authorization: `Bearer ${token}` },
          }),
          fetch('/api/admin/users', {
            headers: { Authorization: `Bearer ${token}` },
          }),
        ]);

        const combined: any[] = [];

        if (convsRes.ok) {
          const cData = await convsRes.json();
          (cData.conversations || []).forEach((c: any) => {
            combined.push({
              id: c.id,
              type: 'channel',
              title: c.title,
              sub: c.type.replace('_', ' '),
              conversationId: c.id,
            });
          });
        }

        if (usersRes.ok) {
          const uData = await usersRes.json();
          (uData.users || []).forEach((u: any) => {
            combined.push({
              id: u.id,
              type: 'user',
              title: u.name,
              sub: `${u.role} · ${u.email}`,
              userId: u.id,
            });
          });
        }

        const filtered = combined.filter((item) =>
          item.title?.toLowerCase().includes(query.toLowerCase())
        );

        setResults(filtered.slice(0, 15));
        setSelectedIndex(0);
      } catch (err) {
        console.error('QuickSwitcher error:', err);
      }
    };

    loadResults();
  }, [isOpen, query]);

  if (!isOpen) return null;

  const handleSelect = async (item: any) => {
    dispatch(setQuickSwitcherOpen(false));
    dispatch(setPanelOpen(true));

    if (item.conversationId) {
      dispatch(setActiveConversationId(item.conversationId));
    } else if (item.userId) {
      // Start or open DM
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
            recipientId: item.userId,
          }),
        });
        if (res.ok) {
          const data = await res.json();
          dispatch(setActiveConversationId(data.conversationId));
        }
      } catch (err) {
        console.error('Failed to open DM:', err);
      }
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev + 1) % Math.max(1, results.length));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev - 1 + results.length) % Math.max(1, results.length));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (results[selectedIndex]) {
        handleSelect(results[selectedIndex]);
      }
    } else if (e.key === 'Escape') {
      dispatch(setQuickSwitcherOpen(false));
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-start justify-center pt-20 p-4"
      onClick={() => dispatch(setQuickSwitcherOpen(false))}
    >
      <div
        className="w-full max-w-lg bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden animate-in fade-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Input */}
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-slate-200 dark:border-slate-800">
          <Search size={18} className="text-slate-400" />
          <input
            autoFocus
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Type a person, channel, or criterion..."
            className="flex-1 bg-transparent text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none"
          />
          <kbd className="text-[10px] bg-slate-100 dark:bg-slate-800 text-slate-500 px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700">
            ESC
          </kbd>
        </div>

        {/* Results List */}
        <div className="max-h-80 overflow-y-auto p-2 divide-y divide-slate-100 dark:divide-slate-800/40 text-xs">
          {results.length === 0 ? (
            <div className="p-6 text-center text-slate-400">
              No matching people or channels found
            </div>
          ) : (
            results.map((item, idx) => {
              const isSelected = idx === selectedIndex;
              return (
                <div
                  key={item.id}
                  onClick={() => handleSelect(item)}
                  className={`flex items-center justify-between p-2.5 rounded-xl cursor-pointer transition-colors ${
                    isSelected
                      ? 'bg-indigo-50 dark:bg-indigo-950/50 text-indigo-900 dark:text-indigo-200'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-800/50 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <div className="flex items-center gap-2.5 truncate">
                    <div
                      className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                        item.type === 'channel'
                          ? 'bg-blue-100 dark:bg-blue-950 text-blue-600 dark:text-blue-400'
                          : 'bg-emerald-100 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400'
                      }`}
                    >
                      {item.type === 'channel' ? <Hash size={14} /> : <User size={14} />}
                    </div>
                    <div className="truncate">
                      <p className="font-semibold truncate">{item.title}</p>
                      <p className="text-[10px] text-slate-400 truncate">{item.sub}</p>
                    </div>
                  </div>
                  <ArrowRight size={13} className="text-slate-400 shrink-0 ml-2" />
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
