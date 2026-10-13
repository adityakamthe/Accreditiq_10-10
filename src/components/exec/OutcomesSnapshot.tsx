import React from 'react';
import { Target, CheckCircle2, AlertTriangle, ArrowRight } from 'lucide-react';

interface OutcomesSnapshotProps {
  outcomes: Array<{ code: string; title: string; target: number; achieved: number; status: string }> | undefined;
  actionsTaken: Array<{ id: string; title: string; status: string; measured_improvement: string }> | undefined;
  threshold: number;
  isLoading: boolean;
}

export default function OutcomesSnapshot({
  outcomes = [],
  actionsTaken = [],
  threshold = 70.0,
  isLoading,
}: OutcomesSnapshotProps) {
  if (isLoading) {
    return (
      <div className="bg-white border border-slate-200 rounded-2xl p-6 h-80 flex items-center justify-center animate-pulse">
        <div className="text-slate-400 text-xs font-semibold">Loading outcome attainment and ATRs...</div>
      </div>
    );
  }

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-5">
      {/* Header */}
      <div>
        <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
          <Target className="w-4 h-4 text-blue-600" />
          <span>Program Outcomes (PO / PSO) Attainment & Action Taken</span>
        </h3>
        <p className="text-xs text-slate-500">
          Answers: Are students meeting graduate outcomes, and are we closing the loop with ATRs?
        </p>
      </div>

      {/* PO Attainment Grid */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs text-slate-500 font-semibold">
          <span>Attainment vs Institutional Target ({threshold}%)</span>
          <span className="text-[11px] text-slate-400">Direct Course Assessment</span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
          {outcomes.map((po) => {
            const isMet = po.achieved >= threshold;
            return (
              <div
                key={po.code}
                className={`p-2.5 rounded-xl border transition-colors ${
                  isMet
                    ? 'border-emerald-200 bg-emerald-50/50'
                    : 'border-red-200 bg-red-50/50'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-extrabold text-xs text-slate-900">{po.code}</span>
                  <span
                    className={`text-[10px] font-bold ${
                      isMet ? 'text-emerald-700' : 'text-red-700'
                    }`}
                  >
                    {isMet ? 'MET' : 'GAP'}
                  </span>
                </div>
                <div className="text-lg font-black text-slate-900 mt-1">{po.achieved}%</div>
                <div className="text-[10px] text-slate-500 truncate" title={po.title}>
                  {po.title}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Action Taken Reports (ATRs) */}
      <div className="pt-2 border-t border-slate-100 space-y-2.5">
        <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
          Action Taken Reports (Closing the Loop)
        </h4>
        <div className="space-y-2">
          {actionsTaken.map((atr) => (
            <div
              key={atr.id}
              className="p-3 rounded-xl border border-slate-200 bg-slate-50/60 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
            >
              <div className="space-y-0.5">
                <span className="font-bold text-slate-900">{atr.title}</span>
                <div className="text-[11px] text-slate-500">
                  Status: <strong className="capitalize">{atr.status.replace('_', ' ')}</strong>
                </div>
              </div>
              <div className="flex items-center gap-1.5 text-emerald-700 font-bold bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200 text-[11px]">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>{atr.measured_improvement}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
