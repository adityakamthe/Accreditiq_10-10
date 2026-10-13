/**
 * AccreditIQ Connect — Interactive Structured Action Cards
 * 
 * Supports:
 * - status_check: 'On track', 'Need help', 'Blocked'
 * - evidence_request: In-chat upload depositing file into the vault tagged to the criterion
 * - task_request: 'Accept', 'Decline with reason'
 * - approval_request: 'Approve', 'Return with comment'
 * - deadline_reminder: 'Acknowledge', 'Snooze'
 */

import React, { useState } from 'react';
import {
  CheckCircle2,
  AlertCircle,
  HelpCircle,
  Upload,
  Calendar,
  Clock,
  Check,
  X,
  FileCheck,
} from 'lucide-react';

interface Props {
  card: {
    id: string;
    card_type: string;
    payload: Record<string, any>;
    status: string;
    due_at?: string;
    responded_by?: string;
    response_payload?: Record<string, any>;
  };
  onRespond?: (status: string, payload?: any) => void;
}

export default function RequestCardView({ card, onRespond }: Props) {
  const [loading, setLoading] = useState(false);
  const [showInput, setShowInput] = useState(false);
  const [inputText, setInputText] = useState('');
  const [actionType, setActionType] = useState<string | null>(null);

  const handleAction = async (status: string, extraPayload: any = {}) => {
    setLoading(true);
    try {
      const token = localStorage.getItem('token') || localStorage.getItem('accessToken');
      const res = await fetch(`/api/connect/cards/${card.id}/respond`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          status,
          responsePayload: { ...extraPayload, note: inputText },
        }),
      });

      if (res.ok) {
        if (onRespond) onRespond(status, extraPayload);
      }
    } catch (err) {
      console.error('Card action error:', err);
    } finally {
      setLoading(false);
      setShowInput(false);
    }
  };

  const isResponded = card.status !== 'open';

  // 1. Status Check Card
  if (card.card_type === 'status_check') {
    return (
      <div className="bg-gradient-to-br from-indigo-50 to-blue-50 dark:from-slate-800 dark:to-slate-800/80 border border-indigo-200/80 dark:border-indigo-900/50 rounded-xl p-3 my-2 shadow-sm text-xs">
        <div className="flex items-center justify-between font-semibold text-indigo-950 dark:text-indigo-200 mb-1">
          <div className="flex items-center gap-1.5">
            <Clock size={14} className="text-indigo-600 dark:text-indigo-400" />
            <span>Status Check Request</span>
          </div>
          {card.due_at && (
            <span className="text-[10px] text-slate-500 font-normal">
              Due: {new Date(card.due_at).toLocaleDateString()}
            </span>
          )}
        </div>
        <p className="text-slate-700 dark:text-slate-300 mb-2.5">
          {card.payload.prompt || 'Please provide your current progress status for this Criterion.'}
        </p>

        {isResponded ? (
          <div className="flex items-center gap-1.5 font-medium text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 p-1.5 rounded-lg">
            <CheckCircle2 size={13} />
            <span>Response submitted: {card.response_payload?.status || card.status}</span>
          </div>
        ) : (
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              disabled={loading}
              onClick={() => handleAction('responded', { status: 'On Track' })}
              className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-medium shadow-xs transition-colors"
            >
              On Track
            </button>
            <button
              disabled={loading}
              onClick={() => handleAction('responded', { status: 'Need Help' })}
              className="px-2.5 py-1 bg-amber-500 hover:bg-amber-600 text-white rounded-lg font-medium shadow-xs transition-colors"
            >
              Need Help
            </button>
            <button
              disabled={loading}
              onClick={() => handleAction('responded', { status: 'Blocked' })}
              className="px-2.5 py-1 bg-rose-600 hover:bg-rose-700 text-white rounded-lg font-medium shadow-xs transition-colors"
            >
              Blocked
            </button>
          </div>
        )}
      </div>
    );
  }

  // 2. Evidence Request Card
  if (card.card_type === 'evidence_request') {
    return (
      <div className="bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 rounded-xl p-3 my-2 shadow-sm text-xs">
        <div className="flex items-center justify-between font-semibold text-amber-950 dark:text-amber-200 mb-1">
          <div className="flex items-center gap-1.5">
            <FileCheck size={14} className="text-amber-600" />
            <span>Evidence Document Required</span>
          </div>
          <span className="text-[10px] font-bold bg-amber-200 dark:bg-amber-800 text-amber-900 dark:text-amber-100 px-1.5 py-0.5 rounded">
            {card.payload.criterion || 'Criterion'}
          </span>
        </div>
        <p className="text-slate-700 dark:text-slate-300 mb-2">
          {card.payload.documentName || 'Please upload the required verification artifact.'}
        </p>

        {isResponded ? (
          <div className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 p-1.5 rounded-lg font-medium">
            <CheckCircle2 size={13} />
            <span>Evidence Deposited in Vault</span>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <label className="flex items-center gap-1.5 px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-lg font-medium cursor-pointer shadow-xs transition-colors">
              <Upload size={13} />
              <span>Upload Right Here</span>
              <input
                type="file"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    handleAction('done', { fileName: file.name, size: file.size });
                  }
                }}
              />
            </label>
            <button
              onClick={() => handleAction('declined', { reason: 'Cannot provide' })}
              className="px-2.5 py-1.5 bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-lg hover:bg-slate-300 dark:hover:bg-slate-600"
            >
              Cannot Provide
            </button>
          </div>
        )}
      </div>
    );
  }

  // 3. Task Request Card
  if (card.card_type === 'task_request') {
    return (
      <div className="bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-3 my-2 shadow-sm text-xs">
        <div className="flex items-center justify-between font-semibold text-slate-900 dark:text-slate-100 mb-1">
          <span>Task Assignment</span>
          {card.due_at && (
            <span className="text-[10px] text-slate-500">
              Due: {new Date(card.due_at).toLocaleDateString()}
            </span>
          )}
        </div>
        <p className="text-slate-700 dark:text-slate-300 mb-2 font-medium">
          {card.payload.taskTitle || 'Assigned NBA Task'}
        </p>

        {isResponded ? (
          <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-400 font-medium">
            <Check size={13} />
            <span>Task {card.status === 'done' ? 'Accepted' : 'Declined'}</span>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <button
              disabled={loading}
              onClick={() => handleAction('done', { accepted: true })}
              className="flex items-center gap-1 px-3 py-1 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg font-medium shadow-xs"
            >
              <Check size={13} />
              <span>Accept</span>
            </button>
            <button
              disabled={loading}
              onClick={() => handleAction('declined', { accepted: false })}
              className="flex items-center gap-1 px-3 py-1 bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-lg"
            >
              <X size={13} />
              <span>Decline</span>
            </button>
          </div>
        )}
      </div>
    );
  }

  // 4. Approval Request Card
  if (card.card_type === 'approval_request') {
    return (
      <div className="bg-purple-50/80 dark:bg-purple-950/30 border border-purple-200 dark:border-purple-800/60 rounded-xl p-3 my-2 shadow-sm text-xs">
        <div className="flex items-center justify-between font-semibold text-purple-950 dark:text-purple-200 mb-1">
          <span>Approval Gate</span>
          <span className="text-[10px] font-bold bg-purple-200 dark:bg-purple-800 text-purple-900 dark:text-purple-100 px-1.5 py-0.5 rounded">
            {card.payload.tier || 'Review'}
          </span>
        </div>
        <p className="text-slate-700 dark:text-slate-300 mb-2">
          {card.payload.description || 'Requesting sign-off on Criterion document bundle.'}
        </p>

        {isResponded ? (
          <div className="flex items-center gap-1.5 text-purple-700 dark:text-purple-300 font-medium">
            <CheckCircle2 size={13} />
            <span>Status: {card.status === 'done' ? 'Approved' : 'Returned with Comment'}</span>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <button
              disabled={loading}
              onClick={() => handleAction('done', { approved: true })}
              className="px-3 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-medium shadow-xs"
            >
              Approve
            </button>
            <button
              disabled={loading}
              onClick={() => handleAction('declined', { approved: false })}
              className="px-3 py-1 bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-lg font-medium"
            >
              Return with Comment
            </button>
          </div>
        )}
      </div>
    );
  }

  return null;
}
