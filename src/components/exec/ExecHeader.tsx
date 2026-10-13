import React from 'react';
import { ChevronRight, Calendar, Clock, Bell, FileText, CheckCircle2, SlidersHorizontal, Building2 } from 'lucide-react';
import type { NodeBreadcrumb } from '@/hooks/useExecData';

interface ExecHeaderProps {
  breadcrumbs: NodeBreadcrumb[];
  currentRole: string;
  activeCycle: string;
  timeRange: '7d' | '30d' | 'cycle';
  onTimeRangeChange: (range: '7d' | '30d' | 'cycle') => void;
  onNodeSelect: (nodeId: string) => void;
  daysToDeadline: number;
  eventsSinceLastVisit: number;
  lastSeenAt: string;
  onOpenBriefing: () => void;
  onScrollToChanges: () => void;
  compareMode: boolean;
  onToggleCompare: () => void;
}

export default function ExecHeader({
  breadcrumbs,
  currentRole,
  activeCycle,
  timeRange,
  onTimeRangeChange,
  onNodeSelect,
  daysToDeadline,
  eventsSinceLastVisit,
  lastSeenAt,
  onOpenBriefing,
  onScrollToChanges,
  compareMode,
  onToggleCompare,
}: ExecHeaderProps) {
  const isDirector = currentRole.toLowerCase() === 'director' || currentRole.toLowerCase() === 'platform_admin';

  return (
    <div className="bg-white border-b border-slate-200 sticky top-0 z-30 shadow-sm">
      {/* Top Strip: Scope Breadcrumb & Key Actions */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3.5">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          {/* Breadcrumb Navigation */}
          <div className="flex items-center gap-1.5 flex-wrap text-xs">
            <span className="p-1 rounded-md bg-blue-50 text-blue-700">
              <Building2 className="w-3.5 h-3.5" />
            </span>
            {breadcrumbs.map((crumb, idx) => {
              const isLast = idx === breadcrumbs.length - 1;
              return (
                <React.Fragment key={crumb.id}>
                  {idx > 0 && <ChevronRight className="w-3.5 h-3.5 text-slate-400" />}
                  <button
                    onClick={() => onNodeSelect(crumb.id)}
                    className={`font-semibold transition-colors truncate max-w-[200px] ${
                      isLast
                        ? 'text-slate-900 bg-slate-100 px-2.5 py-1 rounded-md font-bold'
                        : 'text-slate-500 hover:text-blue-600'
                    }`}
                    title={crumb.name}
                  >
                    {crumb.name}
                  </button>
                </React.Fragment>
              );
            })}
            <span className="ml-1 text-[11px] font-semibold uppercase px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200">
              {currentRole} Scope
            </span>
          </div>

          {/* Right Controls: Days to Deadline, Since Last Visit, Briefing */}
          <div className="flex items-center gap-2.5 flex-wrap">
            {/* Days to Deadline Pill */}
            <div
              className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border ${
                daysToDeadline < 30
                  ? 'bg-red-50 text-red-700 border-red-200 animate-pulse'
                  : 'bg-emerald-50 text-emerald-700 border-emerald-200'
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              <span>{daysToDeadline} days to submission</span>
            </div>

            {/* "Since your last visit" badge */}
            <button
              onClick={onScrollToChanges}
              className="flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100 transition-colors"
              title={`Last visit: ${new Date(lastSeenAt).toLocaleString()}`}
            >
              <Bell className="w-3.5 h-3.5 text-amber-600" />
              <span>{eventsSinceLastVisit} new changes</span>
            </button>

            {/* Executive Briefing Button */}
            <button
              onClick={onOpenBriefing}
              className="flex items-center gap-1.5 px-3 py-1 bg-blue-600 text-white rounded-lg text-xs font-bold hover:bg-blue-700 shadow-sm transition-all"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Executive Brief</span>
            </button>
          </div>
        </div>

        {/* Sub-strip: Cycle Selector, Time Range & Compare Toggle */}
        <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between flex-wrap gap-2 text-xs">
          <div className="flex items-center gap-3">
            {/* Cycle Selector */}
            <div className="flex items-center gap-1.5 text-slate-600">
              <Calendar className="w-3.5 h-3.5 text-slate-400" />
              <span className="font-medium text-slate-500">SAR Cycle:</span>
              <span className="font-bold text-slate-900 bg-slate-50 px-2 py-0.5 rounded border border-slate-200">
                AY {activeCycle}
              </span>
            </div>

            {/* Time Range Pills */}
            <div className="flex items-center bg-slate-100 p-0.5 rounded-lg border border-slate-200">
              <button
                onClick={() => onTimeRangeChange('7d')}
                className={`px-2.5 py-0.5 rounded-md text-[11px] font-semibold transition-all ${
                  timeRange === '7d' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                7 Days
              </button>
              <button
                onClick={() => onTimeRangeChange('30d')}
                className={`px-2.5 py-0.5 rounded-md text-[11px] font-semibold transition-all ${
                  timeRange === '30d' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                30 Days
              </button>
              <button
                onClick={() => onTimeRangeChange('cycle')}
                className={`px-2.5 py-0.5 rounded-md text-[11px] font-semibold transition-all ${
                  timeRange === 'cycle' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Full Cycle
              </button>
            </div>
          </div>

          {/* Director Comparison Mode Toggle */}
          {isDirector && (
            <button
              onClick={onToggleCompare}
              className={`flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold border transition-all ${
                compareMode
                  ? 'bg-blue-50 text-blue-700 border-blue-300 font-bold'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>{compareMode ? 'Exit Portfolio Comparison' : 'Compare Colleges & Depts'}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
