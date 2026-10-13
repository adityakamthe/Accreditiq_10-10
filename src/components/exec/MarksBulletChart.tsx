import React, { useState } from 'react';
import { Target, Table, Layers, ArrowUpRight } from 'lucide-react';
import type { MarksBulletCriterion } from '@/hooks/useExecData';

interface MarksBulletChartProps {
  criteria: MarksBulletCriterion[] | undefined;
  totals: { achieved: number; estimated: number; target: number; max: number } | undefined;
  isLoading: boolean;
  onCriterionClick: (criterionId: string) => void;
}

export default function MarksBulletChart({
  criteria,
  totals,
  isLoading,
  onCriterionClick,
}: MarksBulletChartProps) {
  const [viewAsTable, setViewAsTable] = useState(false);

  if (isLoading) {
    return (
      <div className="bg-white border border-slate-200 rounded-2xl p-6 h-80 flex items-center justify-center animate-pulse">
        <div className="text-slate-400 text-xs font-semibold">Loading marks distribution...</div>
      </div>
    );
  }

  if (!criteria || criteria.length === 0) {
    return null;
  }

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Target className="w-4 h-4 text-blue-600" />
            <span>Marks by Criterion (Achieved vs Target vs Max)</span>
          </h3>
          <p className="text-xs text-slate-500">
            Answers: How many marks are we likely to get across C1 to C9?
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="text-xs font-bold text-slate-800 bg-slate-50 px-2.5 py-1 rounded-lg border border-slate-200">
            Total Achieved: <span className="text-blue-700">{totals?.achieved}</span> / {totals?.max}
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

      {/* Legend */}
      <div className="flex items-center gap-4 text-[11px] text-slate-500 pt-1">
        <div className="flex items-center gap-1.5">
          <div className="w-3 h-2 rounded bg-blue-600" />
          <span>Achieved</span>
        </div>
        <div className="flex items-center gap-1.5">
          <div className="w-3 h-2 rounded bg-indigo-300" />
          <span>Estimated Midpoint</span>
        </div>
        <div className="flex items-center gap-1.5">
          <div className="w-2 h-3 border-r-2 border-amber-600" />
          <span>Institutional Target (85%)</span>
        </div>
        <div className="flex items-center gap-1.5">
          <div className="w-3 h-2 rounded bg-slate-100 border border-slate-300" />
          <span>Max Pack Marks</span>
        </div>
      </div>

      {viewAsTable ? (
        <div className="overflow-x-auto max-h-80 border border-slate-200 rounded-xl">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200">
              <tr>
                <th className="p-2.5">Criterion</th>
                <th className="p-2.5">Title</th>
                <th className="p-2.5 text-right">Achieved</th>
                <th className="p-2.5 text-right">Estimated</th>
                <th className="p-2.5 text-right">Target</th>
                <th className="p-2.5 text-right">Max Marks</th>
                <th className="p-2.5 text-center">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {criteria.map((c) => (
                <tr
                  key={c.criterion_id}
                  onClick={() => onCriterionClick(c.criterion_id)}
                  className="hover:bg-slate-50 cursor-pointer"
                >
                  <td className="p-2.5 font-bold text-slate-900">{c.criterion_id}</td>
                  <td className="p-2.5 text-slate-600">{c.title}</td>
                  <td className="p-2.5 text-right font-bold text-blue-700">{c.achieved}</td>
                  <td className="p-2.5 text-right text-indigo-700">{c.estimated}</td>
                  <td className="p-2.5 text-right text-amber-700">{c.target}</td>
                  <td className="p-2.5 text-right font-bold text-slate-900">{c.max_marks}</td>
                  <td className="p-2.5 text-center">
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-slate-100 text-slate-700">
                      {c.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="space-y-3 pt-1">
          {criteria.map((c) => {
            const achievedPct = (c.achieved / c.max_marks) * 100;
            const estimatedPct = (c.estimated / c.max_marks) * 100;
            const targetPct = (c.target / c.max_marks) * 100;

            return (
              <div
                key={c.criterion_id}
                onClick={() => onCriterionClick(c.criterion_id)}
                className="group cursor-pointer hover:bg-slate-50 p-2 rounded-xl transition-colors space-y-1"
              >
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <span className="font-extrabold text-slate-900">{c.criterion_id}</span>
                    <span className="text-slate-600 text-[11px] truncate max-w-xs">{c.title}</span>
                  </div>
                  <div className="flex items-center gap-2 text-right">
                    <span className="font-bold text-blue-700 text-xs">{c.achieved}</span>
                    <span className="text-[11px] text-slate-400">/ {c.max_marks}m</span>
                    <ArrowUpRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-blue-600 transition-colors" />
                  </div>
                </div>

                {/* Bullet Bar Graphic */}
                <div className="relative w-full h-4 bg-slate-100 rounded-md overflow-hidden border border-slate-200">
                  {/* Estimated Band */}
                  <div
                    className="absolute top-0 bottom-0 bg-indigo-200 rounded-md transition-all duration-700"
                    style={{ width: `${Math.min(100, estimatedPct)}%` }}
                  />
                  {/* Achieved Core Bar */}
                  <div
                    className="absolute top-1 bottom-1 left-0 bg-blue-600 rounded-sm transition-all duration-700"
                    style={{ width: `${Math.min(100, achievedPct)}%` }}
                  />
                  {/* Target Vertical Marker */}
                  <div
                    className="absolute top-0 bottom-0 w-1 bg-amber-600 z-10"
                    style={{ left: `${Math.min(100, targetPct)}%` }}
                    title={`Institutional Target: ${c.target} marks`}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
