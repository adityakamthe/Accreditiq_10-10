import React from 'react';
import { Calendar, Flame } from 'lucide-react';

interface ActivityHeatmapProps {
  days: Array<{ date: string; count: number; intensity: number }> | undefined;
  isLoading: boolean;
}

export default function ActivityHeatmapCalendar({ days = [], isLoading }: ActivityHeatmapProps) {
  if (isLoading) {
    return (
      <div className="bg-white border border-slate-200 rounded-2xl p-6 h-64 flex items-center justify-center animate-pulse">
        <div className="text-slate-400 text-xs font-semibold">Loading 12-week activity calendar...</div>
      </div>
    );
  }

  // 12 weeks = 84 days (7 rows x 12 columns)
  const getIntensityColor = (intensity: number) => {
    switch (intensity) {
      case 0:
        return 'bg-slate-100 hover:ring-1 hover:ring-slate-300';
      case 1:
        return 'bg-blue-200 hover:ring-1 hover:ring-blue-400';
      case 2:
        return 'bg-blue-400 hover:ring-1 hover:ring-blue-600';
      case 3:
      default:
        return 'bg-blue-600 hover:ring-1 hover:ring-blue-700';
    }
  };

  const totalEvents = days.reduce((acc, d) => acc + d.count, 0);

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Flame className="w-4 h-4 text-orange-500" />
            <span>12-Week Activity Calendar Heatmap</span>
          </h3>
          <p className="text-xs text-slate-500">
            Answers: Is team momentum steady, accelerating, or stalling out?
          </p>
        </div>
        <div className="text-xs text-slate-600 font-semibold bg-slate-50 px-2.5 py-1 rounded-lg border border-slate-200">
          Total Recorded Actions: <strong className="text-slate-900">{totalEvents}</strong>
        </div>
      </div>

      {/* Heatmap Grid */}
      <div className="overflow-x-auto py-2">
        <div className="inline-grid grid-rows-7 grid-flow-col gap-1.5 p-1 bg-slate-50/50 rounded-xl border border-slate-200">
          {days.map((d) => (
            <div
              key={d.date}
              className={`w-3.5 h-3.5 rounded-sm transition-all cursor-pointer ${getIntensityColor(
                d.intensity
              )}`}
              title={`${d.date}: ${d.count} accreditation actions`}
            />
          ))}
        </div>
      </div>

      {/* Legend */}
      <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1">
        <span>12 Weeks Ago</span>
        <div className="flex items-center gap-1.5">
          <span>Less</span>
          <span className="w-3 h-3 rounded-sm bg-slate-100 border border-slate-200" />
          <span className="w-3 h-3 rounded-sm bg-blue-200" />
          <span className="w-3 h-3 rounded-sm bg-blue-400" />
          <span className="w-3 h-3 rounded-sm bg-blue-600" />
          <span>More Activity</span>
        </div>
        <span>Today</span>
      </div>
    </div>
  );
}
