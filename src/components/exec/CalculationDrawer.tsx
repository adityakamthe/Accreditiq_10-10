import React from 'react';
import { X, HelpCircle, ArrowRight, ShieldCheck, Database } from 'lucide-react';
import type { ExecOverviewData } from '@/hooks/useExecData';

interface CalculationDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  data: ExecOverviewData | null;
}

export default function CalculationDrawer({ isOpen, onClose, data }: CalculationDrawerProps) {
  if (!isOpen || !data) return null;

  const { hero, node } = data;
  const topDrivers = hero.top_drivers || [];

  return (
    <div className="fixed inset-0 z-50 overflow-hidden flex justify-end bg-slate-900/40 backdrop-blur-sm transition-opacity">
      <div className="w-full max-w-xl bg-white shadow-2xl flex flex-col h-full transform transition-transform animate-in slide-in-from-right duration-200">
        {/* Header */}
        <div className="p-5 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center font-bold">
              <Database className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">Readiness Calculation Drawer</h2>
              <p className="text-xs text-slate-500">Mathematical derivation & database source records</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-200 transition-colors"
            aria-label="Close calculation drawer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Formula Card */}
          <div className="p-4 rounded-xl bg-slate-900 text-white space-y-3">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span className="font-semibold uppercase tracking-wider">Accreditation Mathematical Read Model</span>
              <span className="px-2 py-0.5 rounded bg-blue-500/20 text-blue-300 font-mono text-[11px]">GAPC V4.0</span>
            </div>
            <div className="p-3 rounded-lg bg-slate-800/80 font-mono text-xs text-blue-200 border border-slate-700/60 overflow-x-auto">
              Readiness % = ∑ (Criterion_Completion_% × Max_Marks) ÷ 1,000
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              Readiness is a deterministic weighted index of evidence completeness and narrative progress across all 9 SAR criteria, weighted directly by their official NBA Framework Pack marks.
            </p>
          </div>

          {/* Range Band Explanation */}
          <div className="p-4 rounded-xl border border-amber-200 bg-amber-50/70 space-y-2">
            <div className="flex items-center gap-2 text-amber-900 font-bold text-xs uppercase tracking-wider">
              <ShieldCheck className="w-4 h-4 text-amber-600" />
              <span>Score Range ({hero.est_marks_low} – {hero.est_marks_high} / {hero.max_marks})</span>
            </div>
            <p className="text-xs text-amber-800 leading-relaxed">
              <strong>Mandatory Compliance Standard:</strong> This score range is an internal readiness heuristic, <span className="underline font-semibold">{hero.disclaimer}</span>. NBA Peer Team evaluation depends on physical committee verification, laboratory inspection, and assessor discretion during the on-site visit.
            </p>
          </div>

          {/* Top Score Drivers */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
              Top Impact Drivers (Marks Potential vs Gaps)
            </h3>
            <div className="space-y-2.5">
              {topDrivers.map((d) => (
                <div key={d.criterion_id} className="p-3 rounded-xl border border-slate-200 hover:border-slate-300 transition-colors bg-white flex items-center justify-between">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-xs text-slate-900">{d.criterion_id}</span>
                      <span className="text-xs text-slate-600 truncate max-w-[220px]">{d.title}</span>
                    </div>
                    <div className="text-[11px] text-slate-400">
                      Pack Weight: <span className="font-semibold text-slate-700">{d.max_marks} marks</span>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-xs font-bold text-slate-900">{d.completion_pct}%</div>
                    <div className="text-[10px] text-red-600 font-semibold">-{d.gap_marks} marks gap</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Data Lineage & Database Tables */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
            <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
              <HelpCircle className="w-3.5 h-3.5 text-slate-500" />
              Database Tables & Provenance
            </h4>
            <ul className="text-xs text-slate-600 space-y-2">
              <li className="flex items-start gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-blue-600 mt-1.5 flex-shrink-0" />
                <span><strong className="text-slate-800">criterion_responses:</strong> Stores real-time completion percentage, word count, and draft statuses for {node.name}.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-blue-600 mt-1.5 flex-shrink-0" />
                <span><strong className="text-slate-800">readiness_snapshots:</strong> Stores daily computed readiness values in <code className="font-mono text-[11px] bg-slate-200 px-1 rounded">aiq_core</code> to power sparklines and historical velocity.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-blue-600 mt-1.5 flex-shrink-0" />
                <span><strong className="text-slate-800">criteria:</strong> GAPC V4.0 authoritative criterion weights (C1: 60, C2: 120, C3: 120, C4: 150, C5: 200, C6: 80, C7: 50, C8: 50, C9: 50).</span>
              </li>
            </ul>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-slate-200 bg-slate-50 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 bg-slate-900 text-white rounded-xl text-xs font-bold hover:bg-slate-800 transition-colors"
          >
            Close Drawer
          </button>
        </div>
      </div>
    </div>
  );
}
