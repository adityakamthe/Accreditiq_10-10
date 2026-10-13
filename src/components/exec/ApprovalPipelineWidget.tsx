import React, { useState } from 'react';
import { GitPullRequest, CheckCircle2, RotateCcw, Clock, AlertTriangle, ShieldCheck } from 'lucide-react';

interface ApprovalPipelineProps {
  pipeline: Array<{ tier: string; count: number; avg_aging_days: number }> | undefined;
  decisionQueue: Array<{
    response_id: string;
    criterion_id: string;
    criterion_title: string;
    department_name: string;
    department_code: string;
    completion_pct: number;
    status: string;
    waiting_since: string;
  }> | undefined;
  isPrincipal: boolean;
  onDecision: (responseId: string, action: 'APPROVED' | 'RETURNED', comments: string) => void;
  isLoading: boolean;
}

export default function ApprovalPipelineWidget({
  pipeline = [],
  decisionQueue = [],
  isPrincipal,
  onDecision,
  isLoading,
}: ApprovalPipelineProps) {
  const [activeDecisionId, setActiveDecisionId] = useState<string | null>(null);
  const [decisionAction, setDecisionAction] = useState<'APPROVED' | 'RETURNED'>('APPROVED');
  const [commentText, setCommentText] = useState('');

  if (isLoading) {
    return (
      <div className="bg-white border border-slate-200 rounded-2xl p-6 h-80 flex items-center justify-center animate-pulse">
        <div className="text-slate-400 text-xs font-semibold">Loading approval governance pipeline...</div>
      </div>
    );
  }

  const handleConfirmDecision = () => {
    if (!activeDecisionId) return;
    onDecision(activeDecisionId, decisionAction, commentText);
    setActiveDecisionId(null);
    setCommentText('');
  };

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-5">
      {/* Header */}
      <div>
        <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
          <GitPullRequest className="w-4 h-4 text-blue-600" />
          <span>Approval Governance Pipeline</span>
        </h3>
        <p className="text-xs text-slate-500">
          Answers: What is stuck in review, how long has it been waiting, and what needs decision today?
        </p>
      </div>

      {/* Stepper Funnel */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {pipeline.map((stage, idx) => (
          <div
            key={stage.tier}
            className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/60 relative overflow-hidden space-y-1"
          >
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span className="font-bold text-slate-700">{stage.tier}</span>
              <span className="font-mono text-[11px]">Step {idx + 1}</span>
            </div>
            <div className="text-2xl font-black text-slate-900">{stage.count}</div>
            <div className="flex items-center gap-1 text-[11px] text-slate-400 font-medium">
              <Clock className="w-3 h-3 text-slate-400" />
              <span>Avg Aging: {stage.avg_aging_days}d</span>
            </div>
          </div>
        ))}
      </div>

      {/* Principal Decision Queue */}
      {isPrincipal && (
        <div className="pt-2 border-t border-slate-100 space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-bold text-slate-900 flex items-center gap-1.5 uppercase tracking-wider">
              <ShieldCheck className="w-4 h-4 text-blue-600" />
              <span>Principal Decision Queue ({decisionQueue.length} pending sign-offs)</span>
            </h4>
            <span className="text-[11px] text-slate-400">Accreditation Tier-IV Review</span>
          </div>

          {decisionQueue.length === 0 ? (
            <div className="p-4 rounded-xl bg-slate-50 text-center text-xs text-slate-400">
              No items currently pending Principal sign-off.
            </div>
          ) : (
            <div className="space-y-2">
              {decisionQueue.map((item) => (
                <div
                  key={item.response_id}
                  className="p-3.5 rounded-xl border border-slate-200 bg-white hover:border-blue-300 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-xs text-blue-700 bg-blue-50 px-2 py-0.5 rounded">
                        {item.criterion_id}
                      </span>
                      <span className="text-xs font-bold text-slate-900">{item.criterion_title}</span>
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Department: <strong>{item.department_name}</strong> • Draft Completion: <strong>{item.completion_pct}%</strong>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 flex-shrink-0">
                    <button
                      onClick={() => {
                        setActiveDecisionId(item.response_id);
                        setDecisionAction('APPROVED');
                      }}
                      className="px-3 py-1 bg-emerald-600 text-white rounded-lg text-xs font-bold hover:bg-emerald-700 transition-colors flex items-center gap-1"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Approve</span>
                    </button>
                    <button
                      onClick={() => {
                        setActiveDecisionId(item.response_id);
                        setDecisionAction('RETURNED');
                      }}
                      className="px-3 py-1 bg-red-50 text-red-700 border border-red-200 rounded-lg text-xs font-bold hover:bg-red-100 transition-colors flex items-center gap-1"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Return</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Decision Comment Modal */}
      {activeDecisionId && (
        <div className="p-4 rounded-xl bg-slate-50 border border-slate-300 space-y-3">
          <div className="flex items-center justify-between">
            <span className="font-bold text-xs text-slate-900">
              Confirm Principal {decisionAction === 'APPROVED' ? 'Approval' : 'Return'} Decision
            </span>
            <button
              onClick={() => setActiveDecisionId(null)}
              className="text-xs text-slate-400 hover:text-slate-600 font-bold"
            >
              Cancel
            </button>
          </div>
          <textarea
            value={commentText}
            onChange={(e) => setCommentText(e.target.value)}
            placeholder={
              decisionAction === 'APPROVED'
                ? 'Optional approval comments for the HOD and Coordinator...'
                : 'Required justification for returning this criterion...'
            }
            className="w-full text-xs p-2.5 rounded-lg border border-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500 bg-white"
            rows={2}
          />
          <div className="flex justify-end gap-2">
            <button
              onClick={() => setActiveDecisionId(null)}
              className="px-3 py-1 text-xs text-slate-600 font-semibold"
            >
              Cancel
            </button>
            <button
              onClick={handleConfirmDecision}
              className={`px-4 py-1 text-xs text-white font-bold rounded-lg ${
                decisionAction === 'APPROVED' ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-red-600 hover:bg-red-700'
              }`}
            >
              Confirm {decisionAction}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
