import React from 'react';
import { Zap, Trophy, AlertTriangle, ShieldCheck, ArrowRight } from 'lucide-react';

interface DailyPulseProps {
  readinessDelta: number;
  win: string;
  risk: string;
  decision: string;
  onDecisionClick: () => void;
}

export default function DailyPulseCard({
  readinessDelta,
  win,
  risk,
  decision,
  onDecisionClick,
}: DailyPulseProps) {
  return (
    <div className="bg-gradient-to-r from-blue-900 to-indigo-950 text-white rounded-2xl p-5 shadow-md">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        {/* Left Side: Title & Delta */}
        <div className="flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-blue-500/20 text-blue-300 flex items-center justify-center font-bold flex-shrink-0 border border-blue-400/30">
            <Zap className="w-5 h-5 text-amber-400" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-extrabold tracking-tight">Today's Executive Pulse</h3>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-500/30 text-blue-200 border border-blue-400/20">
                {readinessDelta >= 0 ? `+${readinessDelta}% today` : `${readinessDelta}% today`}
              </span>
            </div>
            <p className="text-xs text-blue-200/80 mt-0.5">Summary of wins, risks, and required leader decisions</p>
          </div>
        </div>

        {/* 3 Pulse Items: Win, Risk, Decision */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 flex-1 md:max-w-2xl text-xs">
          {/* Win */}
          <div className="p-2.5 rounded-xl bg-white/5 border border-white/10 space-y-1">
            <div className="flex items-center gap-1.5 text-emerald-400 font-bold text-[11px]">
              <Trophy className="w-3.5 h-3.5" />
              <span>Win of the Day</span>
            </div>
            <p className="text-slate-200 text-[11px] truncate" title={win}>{win}</p>
          </div>

          {/* Risk */}
          <div className="p-2.5 rounded-xl bg-white/5 border border-white/10 space-y-1">
            <div className="flex items-center gap-1.5 text-amber-400 font-bold text-[11px]">
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>Priority Risk</span>
            </div>
            <p className="text-slate-200 text-[11px] truncate" title={risk}>{risk}</p>
          </div>

          {/* Decision */}
          <div
            onClick={onDecisionClick}
            className="p-2.5 rounded-xl bg-white/5 border border-white/10 space-y-1 cursor-pointer hover:bg-white/10 transition-colors group"
          >
            <div className="flex items-center justify-between text-blue-300 font-bold text-[11px]">
              <span className="flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Leader Decision</span>
              </span>
              <ArrowRight className="w-3 h-3 group-hover:translate-x-0.5 transition-transform" />
            </div>
            <p className="text-slate-200 text-[11px] truncate" title={decision}>{decision}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
