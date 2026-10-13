import React from 'react';
import { ShieldAlert, AlertTriangle, CheckCircle, Info } from 'lucide-react';
import type { RiskMatrixItem } from '@/hooks/useExecData';

interface RiskHeatmapProps {
  matrix: RiskMatrixItem[] | undefined;
  isLoading: boolean;
}

const RISK_LABELS: Record<string, string> = {
  missing_evidence: 'Missing Evidence',
  overdue_tasks: 'Overdue Tasks',
  low_attainment: 'Low Attainment',
  expiring_docs: 'Expiring Documents',
  unapproved: 'Unapproved Drafts',
};

export default function RiskHeatmapMatrix({ matrix, isLoading }: RiskHeatmapProps) {
  if (isLoading) {
    return (
      <div className="bg-white border border-slate-200 rounded-2xl p-6 h-80 flex items-center justify-center animate-pulse">
        <div className="text-slate-400 text-xs font-semibold">Loading risk matrix heatmap...</div>
      </div>
    );
  }

  if (!matrix || matrix.length === 0) return null;

  const getRiskBg = (count: number) => {
    if (count === 0) return 'bg-emerald-50 text-emerald-700 border-emerald-100';
    if (count === 1) return 'bg-blue-50 text-blue-700 border-blue-100';
    if (count <= 3) return 'bg-amber-50 text-amber-800 border-amber-200 font-bold';
    return 'bg-red-100 text-red-900 border-red-300 font-extrabold';
  };

  const riskKeys = ['missing_evidence', 'overdue_tasks', 'low_attainment', 'expiring_docs', 'unapproved'] as const;

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-amber-600" />
            <span>Criteria Risk Heatmap Matrix</span>
          </h3>
          <p className="text-xs text-slate-500">
            Answers: Where are accreditation risks concentrated across criteria and dimensions?
          </p>
        </div>

        {/* Legend */}
        <div className="flex items-center gap-3 text-[11px] text-slate-500">
          <span className="flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded bg-emerald-500" /> 0 (Clear)
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded bg-blue-500" /> 1 (Low)
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded bg-amber-500" /> 2-3 (Medium)
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded bg-red-600" /> 4+ (Critical)
          </span>
        </div>
      </div>

      {/* Matrix Table */}
      <div className="overflow-x-auto border border-slate-200 rounded-xl">
        <table className="w-full text-xs text-left">
          <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200">
            <tr>
              <th className="p-3">Criterion</th>
              {riskKeys.map((key) => (
                <th key={key} className="p-3 text-center">
                  {RISK_LABELS[key]}
                </th>
              ))}
              <th className="p-3 text-center">Risk Score</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {matrix.map((row) => (
              <tr key={row.criterion_id} className="hover:bg-slate-50/80">
                <td className="p-3 font-bold text-slate-900 flex items-center gap-1.5">
                  <span className="font-mono text-xs">{row.criterion_id}</span>
                  <span className="text-[11px] text-slate-500 font-normal truncate max-w-[120px]">
                    {row.title}
                  </span>
                </td>
                {riskKeys.map((key) => {
                  const val = row.risks[key] || 0;
                  return (
                    <td key={key} className="p-2 text-center">
                      <span
                        className={`inline-block px-2.5 py-1 rounded-md text-[11px] border ${getRiskBg(
                          val
                        )}`}
                      >
                        {val === 0 ? '✓' : val}
                      </span>
                    </td>
                  );
                })}
                <td className="p-3 text-center font-extrabold text-xs">
                  <span
                    className={`px-2 py-0.5 rounded ${
                      row.total_risk_score > 3
                        ? 'text-red-700 bg-red-50'
                        : row.total_risk_score > 0
                        ? 'text-amber-700 bg-amber-50'
                        : 'text-emerald-700 bg-emerald-50'
                    }`}
                  >
                    {row.total_risk_score}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
