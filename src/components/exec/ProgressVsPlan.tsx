import React, { useState } from 'react';
import {
  AreaChart,
  Area,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts';
import { TrendingUp, Calendar, AlertCircle, Table } from 'lucide-react';
import type { ProgressVsPlanData } from '@/hooks/useExecData';

interface ProgressVsPlanProps {
  data: ProgressVsPlanData | undefined;
  isLoading: boolean;
}

export default function ProgressVsPlan({ data, isLoading }: ProgressVsPlanProps) {
  const [viewAsTable, setViewAsTable] = useState(false);

  if (isLoading) {
    return (
      <div className="bg-white border border-slate-200 rounded-2xl p-6 h-80 flex items-center justify-center animate-pulse">
        <div className="text-slate-400 text-xs font-semibold">Loading burn-up progress data...</div>
      </div>
    );
  }

  if (!data || !data.series || data.series.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-2xl p-6 h-80 flex flex-col items-center justify-center text-center">
        <AlertCircle className="w-8 h-8 text-slate-300 mb-2" />
        <h4 className="text-xs font-bold text-slate-700">No snapshot trajectory recorded yet</h4>
        <p className="text-[11px] text-slate-400 mt-1 max-w-xs">
          Daily progress snapshots will accumulate automatically as criteria drafts and evidence are verified.
        </p>
      </div>
    );
  }

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <span>Progress vs. Plan (Burn-Up Trajectory)</span>
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                data.is_on_track ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
              }`}
            >
              {data.is_on_track ? 'Ahead of Plan' : 'Behind Plan'}
            </span>
          </h3>
          <p className="text-xs text-slate-500">
            Answers: Are we on track for the submission deadline?
          </p>
        </div>

        <div className="flex items-center gap-3">
          {/* Projected finish badge */}
          <div className="flex items-center gap-1.5 text-xs text-slate-600 bg-slate-50 px-2.5 py-1 rounded-lg border border-slate-200">
            <Calendar className="w-3.5 h-3.5 text-blue-600" />
            <span>
              Projected Finish:{' '}
              <strong className="text-slate-900">{data.projected_finish_date}</strong>
            </span>
          </div>

          {/* Table toggle */}
          <button
            onClick={() => setViewAsTable(!viewAsTable)}
            className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 transition-colors"
            title="Toggle table view"
          >
            <Table className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Visual or Table */}
      {viewAsTable ? (
        <div className="overflow-x-auto max-h-72 border border-slate-200 rounded-xl">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200">
              <tr>
                <th className="p-2.5">Date</th>
                <th className="p-2.5">Actual (%)</th>
                <th className="p-2.5">Planned Line (%)</th>
                <th className="p-2.5">Variance</th>
                <th className="p-2.5">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.series.map((row) => (
                <tr key={row.date} className="hover:bg-slate-50">
                  <td className="p-2.5 font-mono">{row.date}</td>
                  <td className="p-2.5 font-bold text-slate-900">{row.actual}%</td>
                  <td className="p-2.5 text-slate-600">{row.planned}%</td>
                  <td className="p-2.5 font-semibold text-slate-700">
                    {row.delta >= 0 ? `+${row.delta}%` : `${row.delta}%`}
                  </td>
                  <td className="p-2.5">
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        row.status === 'ahead'
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-amber-50 text-amber-700'
                      }`}
                    >
                      {row.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data.series} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
              <defs>
                <linearGradient id="actualGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#2563EB" stopOpacity={0.25} />
                  <stop offset="95%" stopColor="#2563EB" stopOpacity={0.0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis dataKey="date" tick={{ fontSize: 10, fill: '#94a3b8' }} />
              <YAxis domain={[0, 100]} tick={{ fontSize: 10, fill: '#94a3b8' }} />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#ffffff',
                  borderRadius: '8px',
                  boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)',
                  fontSize: '12px',
                  borderColor: '#e2e8f0',
                }}
              />
              <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '8px' }} />
              <Area
                type="monotone"
                dataKey="actual"
                name="Actual Readiness (%)"
                stroke="#2563EB"
                strokeWidth={2.5}
                fillOpacity={1}
                fill="url(#actualGrad)"
              />
              <Line
                type="linear"
                dataKey="planned"
                name="Target Plan (%)"
                stroke="#D97706"
                strokeWidth={2}
                strokeDasharray="5 5"
                dot={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
