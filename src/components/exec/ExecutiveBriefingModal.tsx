import React, { useRef } from 'react';
import { X, Printer, Download, FileText, CheckCircle2, AlertTriangle, ShieldCheck } from 'lucide-react';
import type { ExecOverviewData } from '@/hooks/useExecData';

interface BriefingModalProps {
  isOpen: boolean;
  onClose: () => void;
  data: ExecOverviewData | null;
}

export default function ExecutiveBriefingModal({ isOpen, onClose, data }: BriefingModalProps) {
  if (!isOpen || !data) return null;

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 overflow-hidden flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
      <div className="w-full max-w-3xl bg-white rounded-2xl shadow-2xl border border-slate-200 flex flex-col max-h-[90vh] overflow-hidden animate-in zoom-in-95 duration-150">
        {/* Modal Header */}
        <div className="p-5 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-blue-600 text-white flex items-center justify-center">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">Executive Accreditation Briefing</h3>
              <p className="text-xs text-slate-500">Board Pack & Trust Oversight Weekly Memorandum</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handlePrint}
              className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 flex items-center gap-1.5 text-xs font-semibold"
            >
              <Printer className="w-4 h-4" />
              <span>Print / PDF</span>
            </button>
            <button onClick={onClose} className="p-1 rounded-md text-slate-400 hover:text-slate-600">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Printable Memorandum Content */}
        <div className="flex-1 overflow-y-auto p-8 space-y-6 text-xs text-slate-700 leading-relaxed font-sans">
          {/* Header Memo Box */}
          <div className="border-b-2 border-slate-900 pb-4 space-y-1">
            <div className="text-[10px] uppercase font-bold tracking-widest text-slate-400">Institutional Accreditation Governance</div>
            <h1 className="text-xl font-extrabold text-slate-900">{data.node.name}</h1>
            <div className="flex items-center gap-4 text-slate-500 text-xs pt-1 flex-wrap">
              <span>SAR Cycle: <strong>AY {data.header.cycle_academic_year}</strong></span>
              <span>Submission Deadline: <strong>{data.header.days_to_deadline} Days Remaining</strong></span>
              <span>Date Generated: <strong>{new Date().toLocaleDateString()}</strong></span>
            </div>
          </div>

          {/* Section 1: Executive Summary */}
          <div className="space-y-2">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-900 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-blue-600" />
              <span>1. Executive Summary & Standing</span>
            </h2>
            <p>
              As of this reporting period, overall accreditation readiness stands at{' '}
              <strong className="text-slate-900 font-extrabold text-sm">{data.hero.readiness}%</strong>{' '}
              ({data.hero.vs_last_week >= 0 ? '+' : ''}{data.hero.vs_last_week}% variance vs prior week). Based on verified course files and submitted narrative chapters, the internal estimated score band is evaluated at{' '}
              <strong className="text-blue-700 font-bold">{data.hero.est_marks_low} – {data.hero.est_marks_high} out of {data.hero.max_marks} marks</strong>{' '}
              (<span className="underline font-semibold">{data.hero.disclaimer}</span>).
            </p>
          </div>

          {/* Section 2: Key Accreditation Metrics Table */}
          <div className="space-y-2">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-900">
              2. Key Institutional Performance Indicators
            </h2>
            <div className="border border-slate-200 rounded-lg overflow-hidden">
              <table className="w-full text-left divide-y divide-slate-200">
                <thead className="bg-slate-50 font-bold text-slate-700">
                  <tr>
                    <th className="p-2.5">Indicator</th>
                    <th className="p-2.5">Current Value</th>
                    <th className="p-2.5">Target Norm</th>
                    <th className="p-2.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono">
                  <tr>
                    <td className="p-2.5 font-sans font-semibold">Evidence Health Completeness</td>
                    <td className="p-2.5 font-bold">{data.kpis.evidence_completeness.value}%</td>
                    <td className="p-2.5">100% Verified</td>
                    <td className="p-2.5 font-sans text-emerald-700 font-bold">On Track</td>
                  </tr>
                  <tr>
                    <td className="p-2.5 font-sans font-semibold">Criteria Fully Approved</td>
                    <td className="p-2.5 font-bold">{data.kpis.criteria_approved.value} {data.kpis.criteria_approved.unit}</td>
                    <td className="p-2.5">9 / 9 Required</td>
                    <td className="p-2.5 font-sans text-blue-700 font-bold">In Review</td>
                  </tr>
                  <tr>
                    <td className="p-2.5 font-sans font-semibold">Overdue Tasks</td>
                    <td className="p-2.5 font-bold text-red-600">{data.kpis.overdue_tasks.value} Tasks</td>
                    <td className="p-2.5">0 Deficits</td>
                    <td className="p-2.5 font-sans text-red-600 font-bold">Requires Action</td>
                  </tr>
                  <tr>
                    <td className="p-2.5 font-sans font-semibold">Active Faculty Contributors</td>
                    <td className="p-2.5 font-bold">{data.kpis.faculty_active_week.value} Members</td>
                    <td className="p-2.5">100% Engaged</td>
                    <td className="p-2.5 font-sans text-emerald-700 font-bold">Steady</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* Section 3: Priority Intervention Drivers */}
          <div className="space-y-2">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-900 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600" />
              <span>3. Top Mark Gap Drivers (Attention Required)</span>
            </h2>
            <div className="space-y-1.5">
              {data.hero.top_drivers.map((d) => (
                <div key={d.criterion_id} className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between">
                  <div>
                    <strong>{d.criterion_id}: {d.title}</strong>
                    <div className="text-[11px] text-slate-500">Draft progress at {d.completion_pct}% of {d.max_marks} total pack marks.</div>
                  </div>
                  <span className="font-bold text-red-600 text-xs">-{d.gap_marks} marks variance</span>
                </div>
              ))}
            </div>
          </div>

          {/* Signatures Footer */}
          <div className="pt-8 border-t border-slate-300 grid grid-cols-3 gap-4 text-center font-serif text-[11px] text-slate-600">
            <div>
              <div className="h-10 border-b border-slate-300 mb-1" />
              <span>NBA Coordinator</span>
            </div>
            <div>
              <div className="h-10 border-b border-slate-300 mb-1" />
              <span>Head of Department</span>
            </div>
            <div>
              <div className="h-10 border-b border-slate-300 mb-1" />
              <span>Principal / Director</span>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-slate-200 bg-slate-50 flex justify-end gap-2">
          <button
            onClick={onClose}
            className="px-4 py-2 bg-slate-900 text-white rounded-xl text-xs font-bold hover:bg-slate-800"
          >
            Close Memorandum
          </button>
        </div>
      </div>
    </div>
  );
}
