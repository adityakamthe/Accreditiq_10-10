/**
 * AccreditIQ Connect — AI Action Items Review Modal
 * 
 * Strict Founder Invariant:
 * AI suggestions NEVER write or commit tasks or evidence without
 * explicit human review and confirmation.
 */

import React, { useState } from 'react';
import {
  Sparkles,
  CheckCircle2,
  Calendar,
  User,
  X,
  FileCheck,
  Check,
  Trash2,
} from 'lucide-react';

interface ActionItem {
  task: string;
  assignee: string | null;
  deadline: string | null;
  criterion: string;
}

interface Props {
  conversationId: string;
  items: ActionItem[];
  isOpen: boolean;
  onClose: () => void;
  onItemConfirmed?: (item: ActionItem) => void;
}

export default function ActionItemsReviewModal({
  conversationId,
  items,
  isOpen,
  onClose,
  onItemConfirmed,
}: Props) {
  const [actionList, setActionList] = useState<ActionItem[]>(items);
  const [confirmedMap, setConfirmedMap] = useState<Record<number, boolean>>({});
  const [creatingIdx, setCreatingIdx] = useState<number | null>(null);

  if (!isOpen) return null;

  const handleConfirmItem = async (item: ActionItem, idx: number) => {
    setCreatingIdx(idx);
    try {
      const token = localStorage.getItem('token') || localStorage.getItem('accessToken');
      // Post as a structured task_request card into the conversation
      await fetch(`/api/connect/conversations/${conversationId}/messages`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          body: `📋 Task Assigned: ${item.task}`,
          type: 'card',
          requestCard: {
            cardType: 'task_request',
            payload: {
              taskName: item.task,
              assignee: item.assignee,
              criterion: item.criterion,
            },
            dueAt: item.deadline ? new Date(item.deadline).toISOString() : undefined,
          },
        }),
      });

      setConfirmedMap((prev) => ({ ...prev, [idx]: true }));
      if (onItemConfirmed) onItemConfirmed(item);
    } catch (err) {
      console.error('Failed to create task card:', err);
    } finally {
      setCreatingIdx(null);
    }
  };

  const handleDismissItem = (idx: number) => {
    setActionList((prev) => prev.filter((_, i) => i !== idx));
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-lg bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-gradient-to-r from-indigo-900 to-indigo-950 text-white">
          <div className="flex items-center gap-2">
            <Sparkles size={18} className="text-amber-400" />
            <div>
              <h3 className="font-bold text-sm">AI Extracted Action Items</h3>
              <p className="text-[11px] text-white/70">Review and confirm before tasks are assigned</p>
            </div>
          </div>
          <button onClick={onClose} className="text-white/70 hover:text-white">
            <X size={18} />
          </button>
        </div>

        {/* List */}
        <div className="p-4 overflow-y-auto max-h-96 space-y-3 text-xs">
          {actionList.length === 0 ? (
            <div className="p-8 text-center text-slate-400">
              No pending action items remaining
            </div>
          ) : (
            actionList.map((item, idx) => {
              const isConfirmed = confirmedMap[idx];
              const isCreating = creatingIdx === idx;

              return (
                <div
                  key={idx}
                  className={`p-3.5 rounded-xl border transition-all ${
                    isConfirmed
                      ? 'bg-emerald-50/60 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-800'
                      : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <p className="font-bold text-slate-900 dark:text-slate-100 leading-snug">
                      {item.task}
                    </p>
                    <span className="text-[10px] font-bold uppercase bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 px-1.5 py-0.5 rounded shrink-0">
                      {item.criterion}
                    </span>
                  </div>

                  <div className="flex items-center gap-3 text-[11px] text-slate-500 mb-3 flex-wrap">
                    {item.assignee && (
                      <span className="flex items-center gap-1">
                        <User size={13} className="text-slate-400" />
                        <span>{item.assignee}</span>
                      </span>
                    )}
                    {item.deadline && (
                      <span className="flex items-center gap-1">
                        <Calendar size={13} className="text-slate-400" />
                        <span>{item.deadline}</span>
                      </span>
                    )}
                  </div>

                  {/* Confirmation Actions */}
                  <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-700/60">
                    {isConfirmed ? (
                      <span className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-bold text-xs">
                        <CheckCircle2 size={14} />
                        <span>Task Created</span>
                      </span>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => handleDismissItem(idx)}
                          className="px-2.5 py-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 font-medium"
                        >
                          Dismiss
                        </button>
                        <button
                          type="button"
                          disabled={isCreating}
                          onClick={() => handleConfirmItem(item, idx)}
                          className="flex items-center gap-1 px-3 py-1 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-lg shadow-xs"
                        >
                          <Check size={13} />
                          <span>{isCreating ? 'Creating...' : 'Confirm & Create Task'}</span>
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 flex items-center justify-between text-[11px] text-slate-500">
          <span>Human confirmation strictly required by policy</span>
          <button
            onClick={onClose}
            className="px-4 py-1.5 bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 text-slate-800 dark:text-slate-200 rounded-lg font-semibold"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
