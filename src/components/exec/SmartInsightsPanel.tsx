import React from 'react';
import { Sparkles, ArrowRight, User, AlertTriangle, Info, CheckCircle2 } from 'lucide-react';

interface SmartInsightsProps {
  insights: Array<{
    id: string;
    title: string;
    severity: 'critical' | 'warning' | 'info';
    finding: string;
    numbers: Record<string, any>;
    owner: string;
    suggested_next_step: string;
    link: string;
  }> | undefined;
  isLoading: boolean;
  onActionClick: (link: string) => void;
}

export default function SmartInsightsPanel({
  insights = [],
  isLoading,
  onActionClick,
}: SmartInsightsProps) {
  if (isLoading) {
    return (
      <div className="bg-white border border-slate-200 rounded-2xl p-6 h-64 flex items-center justify-center animate-pulse">
        <div className="text-slate-400 text-xs font-semibold">Running smart insights rule engine...</div>
      </div>
    );
  }

  const getSeverityBadge = (sev: string) => {
    switch (sev) {
      case 'critical':
        return <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-red-100 text-red-800">Critical Priority</span>;
      case 'warning':
        return <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800">Review Required</span>;
      default:
        return <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-100 text-blue-800">Informational</span>;
    }
  };

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
      {/* Header */}
      <div>
        <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-blue-600" />
          <span>Executive Smart Insights</span>
        </h3>
        <p className="text-xs text-slate-500">
          Deterministic rule engine findings across database read models, framed for executive action.
        </p>
      </div>

      {/* Cards List */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 pt-1">
        {insights.map((ins) => (
          <div
            key={ins.id}
            className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 hover:border-slate-300 hover:bg-white transition-all space-y-3 flex flex-col justify-between"
          >
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-xs text-slate-900 truncate max-w-[180px]">{ins.title}</span>
                {getSeverityBadge(ins.severity)}
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">{ins.finding}</p>

              {/* Numbers Behind It */}
              <div className="p-2.5 rounded-lg bg-white border border-slate-200/80 text-[11px] font-mono text-slate-700 space-y-1">
                {Object.entries(ins.numbers).map(([k, v]) => (
                  <div key={k} className="flex items-center justify-between">
                    <span className="capitalize text-slate-500">{k.replace('_', ' ')}:</span>
                    <span className="font-bold text-slate-900">{String(v)}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="pt-2 border-t border-slate-100 space-y-2 text-xs">
              <div className="text-[11px] text-slate-500 flex items-center gap-1">
                <User className="w-3 h-3 text-slate-400" />
                <span>Primary Owner: <strong>{ins.owner}</strong></span>
              </div>
              <button
                onClick={() => onActionClick(ins.link)}
                className="w-full py-1.5 px-3 rounded-lg bg-blue-50 text-blue-700 hover:bg-blue-100 transition-colors font-semibold text-xs flex items-center justify-center gap-1.5"
              >
                <span>Take Recommended Action</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
