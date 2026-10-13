import React from 'react';
import { TrendingUp, TrendingDown, HelpCircle, AlertCircle, ArrowUpRight, Award, ShieldAlert } from 'lucide-react';
import type { ExecOverviewData } from '@/hooks/useExecData';

interface ReadinessHeroProps {
  hero: ExecOverviewData['hero'];
  nodeName: string;
  onOpenCalculationDrawer: () => void;
}

export default function ReadinessHero({ hero, nodeName, onOpenCalculationDrawer }: ReadinessHeroProps) {
  const readiness = hero.readiness;
  const vsLastWeek = hero.vs_last_week;
  const isPositive = vsLastWeek >= 0;

  // Radial gauge parameters
  const radius = 80;
  const strokeWidth = 14;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (readiness / 100) * circumference;

  // Determine dynamic ring color
  const ringColor = readiness >= 75 ? '#15803D' : readiness >= 50 ? '#D97706' : '#DC2626';

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm hover:shadow-md transition-shadow">
      <div className="flex flex-col lg:flex-row items-center justify-between gap-8">
        {/* Left Side: Circular Gauge */}
        <div className="flex items-center gap-6 flex-shrink-0">
          <div className="relative w-48 h-48 flex items-center justify-center">
            {/* SVG Radial Gauge */}
            <svg className="w-full h-full -rotate-90 transform" viewBox="0 0 200 200">
              {/* Background Track */}
              <circle
                cx="100"
                cy="100"
                r={radius}
                className="text-slate-100"
                strokeWidth={strokeWidth}
                stroke="currentColor"
                fill="transparent"
              />
              {/* Progress Track */}
              <circle
                cx="100"
                cy="100"
                r={radius}
                stroke={ringColor}
                strokeWidth={strokeWidth}
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffset}
                strokeLinecap="round"
                fill="transparent"
                className="transition-all duration-1000 ease-out"
              />
            </svg>

            {/* Inner Content */}
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="text-3xl font-extrabold text-slate-900 tracking-tight">
                {readiness}%
              </span>
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 mt-0.5">
                Overall Readiness
              </span>
              <div
                className={`mt-1.5 flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[11px] font-bold ${
                  isPositive ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'
                }`}
              >
                {isPositive ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                <span>
                  {isPositive ? '+' : ''}
                  {vsLastWeek}% vs last wk
                </span>
              </div>
            </div>
          </div>

          {/* Quick Explanation */}
          <div className="space-y-2 hidden sm:block">
            <h3 className="text-sm font-bold text-slate-900">Accreditation Readiness Index</h3>
            <p className="text-xs text-slate-500 max-w-xs leading-relaxed">
              Weighted compilation of narrative drafts and verified evidence across criteria C1 to C9 for{' '}
              <span className="font-semibold text-slate-700">{nodeName}</span>.
            </p>
            <button
              onClick={onOpenCalculationDrawer}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:text-blue-700 hover:underline transition-colors"
            >
              <HelpCircle className="w-3.5 h-3.5" />
              <span>How is readiness computed?</span>
            </button>
          </div>
        </div>

        {/* Right Side: Estimated Score Range & Top Drivers */}
        <div className="flex-1 w-full space-y-4">
          {/* Estimated Score Range Bar */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Award className="w-4 h-4 text-blue-600" />
                <span className="text-xs font-bold uppercase tracking-wider text-slate-700">
                  Estimated Score Range
                </span>
              </div>
              <div className="flex items-center gap-1.5 px-2 py-0.5 rounded bg-amber-100 text-amber-900 text-[10px] font-bold">
                <AlertCircle className="w-3 h-3 text-amber-700" />
                <span className="uppercase">{hero.disclaimer}</span>
              </div>
            </div>

            {/* Range Bar Graphic */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs font-bold">
                <span className="text-slate-600">
                  Low Band: <span className="text-slate-900">{hero.est_marks_low}</span>
                </span>
                <span className="text-blue-700 font-extrabold text-sm">
                  {hero.est_marks_low} – {hero.est_marks_high} Marks
                </span>
                <span className="text-slate-600">
                  High Band: <span className="text-slate-900">{hero.est_marks_high}</span> / {hero.max_marks}
                </span>
              </div>

              {/* Range bar background */}
              <div className="relative w-full h-3 bg-slate-200 rounded-full overflow-hidden">
                <div
                  className="absolute top-0 bottom-0 bg-gradient-to-r from-blue-500 to-indigo-600 rounded-full transition-all duration-1000"
                  style={{
                    left: `${(hero.est_marks_low / hero.max_marks) * 100}%`,
                    width: `${((hero.est_marks_high - hero.est_marks_low) / hero.max_marks) * 100}%`,
                  }}
                />
              </div>
              <div className="flex justify-between text-[10px] text-slate-400 font-mono">
                <span>0 marks</span>
                <span>Tier-II Benchmark: 650 (Accredited 3 Yrs)</span>
                <span>750+ (Accredited 6 Yrs)</span>
                <span>1,000 marks</span>
              </div>
            </div>
          </div>

          {/* Top Score Drivers */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-slate-500 font-semibold">
              <span>Top Attention Drivers (Largest Mark Gaps)</span>
              <span className="text-[11px] text-blue-600 hover:underline cursor-pointer" onClick={onOpenCalculationDrawer}>
                View all criteria
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {hero.top_drivers.map((d) => (
                <div
                  key={d.criterion_id}
                  className="p-2.5 rounded-lg border border-slate-200 bg-white hover:border-slate-300 transition-colors flex items-center justify-between text-xs"
                >
                  <div className="space-y-0.5 truncate pr-2">
                    <span className="font-bold text-slate-900">{d.criterion_id}</span>
                    <span className="text-slate-500 block truncate text-[11px]">{d.title}</span>
                  </div>
                  <span className="font-bold text-red-600 flex-shrink-0 text-[11px]">
                    -{d.gap_marks}m gap
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
