import React from 'react';
import { Award, ShieldCheck, CheckCircle2, AlertTriangle, AlertOctagon } from 'lucide-react';

interface AuditReadinessProps {
  chips: Array<{ criterion_id: string; rating: 'Y' | 'C' | 'W' | 'D'; label: string; marks_pct: number }> | undefined;
  latestRunAt: string | undefined;
  isLoading: boolean;
}

export default function AuditReadinessChips({ chips = [], latestRunAt, isLoading }: AuditReadinessProps) {
  if (isLoading) {
    return (
      <div className="bg-white border border-slate-200 rounded-2xl p-6 h-64 flex items-center justify-center animate-pulse">
        <div className="text-slate-400 text-xs font-semibold">Loading simulator compliance ratings...</div>
      </div>
    );
  }

  const getChipStyle = (rating: 'Y' | 'C' | 'W' | 'D') => {
    switch (rating) {
      case 'Y':
        return 'bg-emerald-50 text-emerald-800 border-emerald-300';
      case 'C':
        return 'bg-blue-50 text-blue-800 border-blue-300';
      case 'W':
        return 'bg-amber-50 text-amber-900 border-amber-300';
      case 'D':
        return 'bg-red-50 text-red-900 border-red-300';
    }
  };

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Award className="w-4 h-4 text-purple-600" />
            <span>Audit Simulator Compliance Ratings (Y / C / W / D)</span>
          </h3>
          <p className="text-xs text-slate-500">
            Answers: How would an NBA visiting team rate our criteria compliance right now?
          </p>
        </div>
        <div className="text-[11px] text-slate-400 font-mono">
          Last simulation run: {latestRunAt ? new Date(latestRunAt).toLocaleDateString() : 'Active'}
        </div>
      </div>

      {/* Chips Grid */}
      <div className="grid grid-cols-3 sm:grid-cols-9 gap-2.5 pt-1">
        {chips.map((chip) => (
          <div
            key={chip.criterion_id}
            className={`p-3 rounded-xl border text-center space-y-1 transition-all ${getChipStyle(
              chip.rating
            )}`}
          >
            <div className="font-extrabold text-xs">{chip.criterion_id}</div>
            <div className="text-2xl font-black">{chip.rating}</div>
            <div className="text-[10px] font-bold uppercase tracking-wider">{chip.label}</div>
            <div className="text-[10px] opacity-75 font-mono">{chip.marks_pct}%</div>
          </div>
        ))}
      </div>

      {/* Subtext description of Y/C/W/D */}
      <div className="flex items-center justify-between text-[11px] text-slate-400 pt-2 border-t border-slate-100 flex-wrap gap-2">
        <span><strong>Y:</strong> Compliant (&gt;75%)</span>
        <span><strong>C:</strong> Concern (65–74%)</span>
        <span><strong>W:</strong> Weakness (50–64%)</span>
        <span><strong>D:</strong> Deficient (&lt;50%)</span>
      </div>
    </div>
  );
}
