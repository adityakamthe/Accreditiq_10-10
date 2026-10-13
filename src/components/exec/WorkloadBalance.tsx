import React from 'react';
import { Scale, AlertTriangle, CheckCircle } from 'lucide-react';

interface WorkloadBalanceProps {
  workload: Array<{
    user_id: string;
    name: string;
    open_tasks: number;
    assigned_criteria_count: number;
    total_load: number;
    capacity: number;
    utilization_pct: number;
    is_overloaded: boolean;
  }> | undefined;
  isLoading: boolean;
}

export default function WorkloadBalance({ workload = [], isLoading }: WorkloadBalanceProps) {
  if (isLoading) {
    return (
      <div className="bg-white border border-slate-200 rounded-2xl p-6 h-64 flex items-center justify-center animate-pulse">
        <div className="text-slate-400 text-xs font-semibold">Loading workload distribution...</div>
      </div>
    );
  }

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Scale className="w-4 h-4 text-indigo-600" />
            <span>Workload Balance vs. Capacity</span>
          </h3>
          <p className="text-xs text-slate-500">
            Answers: Who is overloaded and needs reassignment? (Zero public ranking)
          </p>
        </div>
      </div>

      {/* Capacity Bars */}
      <div className="space-y-3 pt-1">
        {workload.map((w) => (
          <div key={w.user_id} className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-slate-900">{w.name}</span>
              <div className="flex items-center gap-2">
                <span className="text-[11px] text-slate-500">
                  {w.total_load} / {w.capacity} capacity units
                </span>
                <span
                  className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                    w.is_overloaded
                      ? 'bg-red-100 text-red-800'
                      : w.utilization_pct >= 80
                      ? 'bg-amber-100 text-amber-800'
                      : 'bg-emerald-100 text-emerald-800'
                  }`}
                >
                  {w.utilization_pct}%
                </span>
              </div>
            </div>

            {/* Horizontal Bar */}
            <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden border border-slate-200">
              <div
                className={`h-full rounded-full transition-all duration-700 ${
                  w.is_overloaded
                    ? 'bg-red-600'
                    : w.utilization_pct >= 80
                    ? 'bg-amber-500'
                    : 'bg-blue-600'
                }`}
                style={{ width: `${Math.min(100, w.utilization_pct)}%` }}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
