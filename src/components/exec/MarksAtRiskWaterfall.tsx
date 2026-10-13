import React, { useState } from 'react';
import { AlertCircle, ArrowDownRight, User, Wrench, Table } from 'lucide-react';
import type { MarksAtRiskGap } from '@/hooks/useExecData';

interface MarksAtRiskProps {
  currentMarks: number | undefined;
  maxMarks: number | undefined;
  gaps: MarksAtRiskGap[] | undefined;
  isLoading: boolean;
}

export default function MarksAtRiskWaterfall({
  currentMarks = 700,
  maxMarks = 1000,
  gaps = [],
  isLoading,
}: MarksAtRiskProps) {
  const [selectedGap, setSelectedGap] = useState<MarksAtRiskGap | null>(null);
  const [viewAsTable, setViewAsTable] = useState(false);

  if (isLoading) {
    return (
      <div className="bg-white border border-slate-200 rounded-2xl p-6 h-80 flex items-center justify-center animate-pulse">
        <div className="text-slate-400 text-xs font-semibold">Loading marks at risk waterfall...</div>
      </div>
    );
  }

  const totalGapDeductions = gaps.reduce((acc, g) => acc + Math.abs(g.marks_impact), 0);

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-red-600" />
            <span>Marks at Risk (Waterfall Gaps)</span>
          </h3>
          <p className="text-xs text-slate-500">
            Answers: What is costing us marks, who owns the gap, and what is the fix?
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="text-xs font-bold text-red-700 bg-red-50 px-2.5 py-1 rounded-lg border border-red-200">
            Total Identified Gap: -{totalGapDeductions} Marks
          </div>
          <button
            onClick={() => setViewAsTable(!viewAsTable)}
            className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 transition-colors"
            title="Toggle table view"
          >
            <Table className="w-4 h-4" />
          </button>
        </div>
      </div>

      {viewAsTable ? (
        <div className="overflow-x-auto max-h-72 border border-slate-200 rounded-xl">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200">
              <tr>
                <th className="p-2.5">Criterion</th>
                <th className="p-2.5">Identified Gap</th>
                <th className="p-2.5 text-right">Marks Impact</th>
                <th className="p-2.5">Owner</th>
                <th className="p-2.5">Recommended Fix</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {gaps.map((g) => (
                <tr key={g.id} className="hover:bg-slate-50">
                  <td className="p-2.5 font-bold text-slate-900">{g.criterion_id}</td>
                  <td className="p-2.5 text-slate-800 font-semibold">{g.name}</td>
                  <td className="p-2.5 text-right font-bold text-red-600">{g.marks_impact}m</td>
                  <td className="p-2.5 text-slate-600">{g.owner}</td>
                  <td className="p-2.5 text-slate-500 text-[11px]">{g.fix}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="space-y-2.5 pt-1">
          {gaps.map((gap) => (
            <div
              key={gap.id}
              onClick={() => setSelectedGap(gap)}
              className="p-3 rounded-xl border border-slate-200 hover:border-red-300 hover:bg-red-50/30 transition-all cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-3 group"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="font-extrabold text-xs px-2 py-0.5 rounded bg-slate-100 text-slate-800">
                    {gap.criterion_id}
                  </span>
                  <span className="text-xs font-bold text-slate-900 group-hover:text-red-700 transition-colors">
                    {gap.name}
                  </span>
                  <span
                    className={`text-[10px] font-bold px-1.5 py-0.2 rounded uppercase ${
                      gap.priority === 'High'
                        ? 'bg-red-100 text-red-800'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {gap.priority}
                  </span>
                </div>
                <div className="flex items-center gap-4 text-[11px] text-slate-500 flex-wrap">
                  <span className="flex items-center gap-1">
                    <User className="w-3 h-3 text-slate-400" />
                    <span>Owner: <strong>{gap.owner}</strong></span>
                  </span>
                  <span className="flex items-center gap-1 text-slate-600">
                    <Wrench className="w-3 h-3 text-slate-400" />
                    <span className="truncate max-w-sm">{gap.fix}</span>
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-1 text-red-600 font-black text-sm flex-shrink-0">
                <ArrowDownRight className="w-4 h-4" />
                <span>{gap.marks_impact} marks</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Selected Gap Detail Modal */}
      {selectedGap && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-xs space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-bold text-red-900">
              Gap Action Plan: {selectedGap.criterion_id} — {selectedGap.name}
            </span>
            <button
              onClick={() => setSelectedGap(null)}
              className="text-red-500 hover:text-red-700 font-bold"
            >
              Dismiss
            </button>
          </div>
          <p className="text-red-800 leading-relaxed">
            <strong>Mandatory Resolution:</strong> {selectedGap.fix}
          </p>
          <div className="text-[11px] text-red-700 flex items-center justify-between pt-1">
            <span>Primary Assignee: <strong>{selectedGap.owner}</strong></span>
            <span>Accreditation Penalty: <strong>{selectedGap.marks_impact} marks</strong></span>
          </div>
        </div>
      )}
    </div>
  );
}
