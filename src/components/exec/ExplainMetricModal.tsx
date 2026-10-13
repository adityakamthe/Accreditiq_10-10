import React from 'react';
import { X, HelpCircle, BookOpen, Calculator, CheckCircle2 } from 'lucide-react';

interface ExplainModalProps {
  isOpen: boolean;
  onClose: () => void;
  metric: {
    title: string;
    value: string | number;
    impact: string;
  } | null;
}

export default function ExplainMetricModal({ isOpen, onClose, metric }: ExplainModalProps) {
  if (!isOpen || !metric) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-hidden flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm">
      <div className="w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden animate-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="p-5 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center">
              <Calculator className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">{metric.title}</h3>
              <p className="text-xs text-slate-500 font-mono">Current Recorded Value: {metric.value}</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1 rounded-md text-slate-400 hover:text-slate-600">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-4 text-xs">
          <div className="p-3.5 rounded-xl bg-blue-50/70 border border-blue-200 text-blue-900 leading-relaxed">
            <strong>Impact on NBA Marks:</strong> {metric.impact}
          </div>

          <div className="space-y-2">
            <h4 className="font-bold text-slate-800 uppercase tracking-wider text-[11px]">
              Assessor Guidelines & Benchmarks
            </h4>
            <p className="text-slate-600 leading-relaxed">
              NBA visiting teams calculate this indicator directly from official university enrollment rosters, faculty endorsement approvals, and examination result ledgers. Scores scale according to standard GAPC formulas without subjective grading.
            </p>
          </div>

          <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-1 font-mono text-[11px] text-slate-600">
            <div className="text-slate-400 uppercase text-[10px] font-bold">Source Provenance:</div>
            <div>Database: <span className="text-slate-900 font-bold">aiq_academic & aiq_core</span></div>
            <div>Verification: <span className="text-emerald-700 font-bold">Authenticated DB Record</span></div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-slate-200 bg-slate-50 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 bg-slate-900 text-white rounded-xl text-xs font-bold hover:bg-slate-800"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
