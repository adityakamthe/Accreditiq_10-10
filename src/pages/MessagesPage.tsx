/**
 * AccreditIQ Connect — Full-Page Three-Pane View (/messages)
 * 
 * 1. Left Pane: Filterable conversation list with search and tabs
 * 2. Center Pane: Active message stream and rich composer
 * 3. Right Pane: Details drawer (members, presence, shared files, linked NBA context, call history)
 */

import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { RootState } from '@/store';
import { setActiveConversationId } from '@/store/connectSlice';
import DashboardShell from '@/components/layout/DashboardShell';
import ConversationList from '@/components/connect/ConversationList';
import ConversationView from '@/components/connect/ConversationView';
import {
  Users,
  Paperclip,
  FileText,
  PhoneCall,
  Pin,
  ExternalLink,
  ChevronRight,
  Shield,
  Clock,
} from 'lucide-react';

export default function MessagesPage() {
  const { conversationId } = useParams<{ conversationId?: string }>();
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const activeConversationId = useSelector((state: RootState) => state.connect.activeConversationId);
  const selectedId = conversationId || activeConversationId;

  const [detailsOpen, setDetailsOpen] = useState(true);
  const [details, setDetails] = useState<any>(null);

  useEffect(() => {
    if (conversationId && conversationId !== activeConversationId) {
      dispatch(setActiveConversationId(conversationId));
    }
  }, [conversationId, activeConversationId, dispatch]);

  // Load right pane details for selected conversation
  useEffect(() => {
    if (!selectedId) return;
    const loadDetails = async () => {
      try {
        const token = localStorage.getItem('token') || localStorage.getItem('accessToken');
        const res = await fetch(`/api/connect/conversations/${selectedId}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) {
          const data = await res.json();
          setDetails(data.conversation);
        }
      } catch (err) {
        console.error('Failed to load conversation details:', err);
      }
    };
    loadDetails();
  }, [selectedId]);

  return (
    <DashboardShell>
      <div className="h-[calc(100vh-100px)] flex border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden bg-white dark:bg-slate-900 shadow-md">
        {/* ── Left Pane: Conversation List & Filters (320px) ── */}
        <div className="w-80 border-r border-slate-200 dark:border-slate-800 flex flex-col shrink-0">
          <ConversationList
            onSelectConversation={(id) => {
              navigate(`/messages/${id}`);
            }}
          />
        </div>

        {/* ── Center Pane: Conversation View & Composer ── */}
        <div className="flex-1 flex flex-col min-w-0">
          {selectedId ? (
            <ConversationView conversationId={selectedId} isFullPage={true} />
          ) : (
            <div className="flex flex-col items-center justify-center h-full text-slate-400 p-8 text-center">
              <div className="w-16 h-16 rounded-2xl bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 flex items-center justify-center mb-3">
                <Users size={32} />
              </div>
              <h3 className="font-bold text-slate-800 dark:text-slate-200 text-sm mb-1">
                Select a conversation or channel
              </h3>
              <p className="text-xs text-slate-500 max-w-sm">
                Collaborate with peers, discuss accreditation criteria, or start an audio huddle.
              </p>
            </div>
          )}
        </div>

        {/* ── Right Pane: Details, Members, NBA Context (280px) ── */}
        {selectedId && detailsOpen && (
          <div className="w-72 border-l border-slate-200 dark:border-slate-800 flex flex-col bg-slate-50/50 dark:bg-slate-900/50 shrink-0 overflow-y-auto p-4 text-xs">
            <h4 className="font-bold text-slate-800 dark:text-slate-200 mb-3 text-sm">
              Conversation Details
            </h4>

            {/* Linked Context Card */}
            {details?.context_type && (
              <div className="mb-4 p-3 bg-amber-50 dark:bg-amber-950/40 border border-amber-200/80 dark:border-amber-900/40 rounded-xl">
                <div className="flex items-center gap-1.5 font-bold text-amber-900 dark:text-amber-200 mb-1">
                  <FileText size={14} className="text-amber-600" />
                  <span className="uppercase text-[10px]">Linked {details.context_type}</span>
                </div>
                <p className="text-slate-700 dark:text-slate-300 font-medium truncate">
                  {details.context_id || 'NBA Item'}
                </p>
                <button
                  onClick={() => {
                    if (details.context_type === 'criterion') {
                      navigate(`/criteria/${details.context_id}`);
                    }
                  }}
                  className="mt-2 text-[11px] text-amber-700 dark:text-amber-300 font-semibold flex items-center gap-1 hover:underline"
                >
                  <span>Open Workspace</span>
                  <ExternalLink size={12} />
                </button>
              </div>
            )}

            {/* Members Section */}
            <div className="mb-4">
              <div className="flex items-center justify-between text-slate-500 font-bold uppercase tracking-wider text-[10px] mb-2">
                <span>Members ({details?.members?.length || 0})</span>
              </div>
              <div className="space-y-2">
                {details?.members?.map((m: any) => (
                  <div key={m.id} className="flex items-center justify-between">
                    <div className="flex items-center gap-2 truncate">
                      <div className="w-6 h-6 rounded-full bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 flex items-center justify-center font-bold text-[10px] shrink-0">
                        {m.name.charAt(0)}
                      </div>
                      <span className="truncate font-medium text-slate-800 dark:text-slate-200">
                        {m.name}
                      </span>
                    </div>
                    <span className="uppercase text-[9px] font-bold bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400 px-1 py-0.5 rounded">
                      {m.role}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Quick Actions */}
            <div className="mt-auto pt-4 border-t border-slate-200 dark:border-slate-800">
              <p className="text-[10px] text-slate-400">
                Created: {details?.created_at ? new Date(details.created_at).toLocaleDateString() : 'N/A'}
              </p>
            </div>
          </div>
        )}
      </div>
    </DashboardShell>
  );
}
