import React, { useState, useEffect } from 'react';
import AccessibleModal from '@/components/ui/AccessibleModal';
import AnimatedTabs from '@/components/ui/AnimatedTabs';
import { apiFetch } from '@/utils/apiClient';
import { Printer } from 'lucide-react';

interface EmergencyPackProps {
  isOpen: boolean;
  onClose: () => void;
}

interface PhysicalFile {
  rank: number;
  name: string;
  location: string;
  responsible: string;
  status: string;
}

interface EscortPerson {
  role: string;
  name: string;
  contact: string;
}

interface LabStatus {
  labName: string;
  logbookSigned: boolean;
  safetyCert: boolean;
  status: string;
}

interface CheatSheetItem {
  criterion: string;
  headline: string;
  mustKnowMetrics: string[];
}

interface EmergencyData {
  generatedAt: string;
  readinessSummary: {
    overallReadinessPct: number;
    criticalGapsCount: number;
  };
  top10PhysicalFiles: PhysicalFile[];
  escortRoster: EscortPerson[];
  labReadiness: LabStatus[];
  facultyQuickCheatSheet: CheatSheetItem[];
}

export const SuddenAuditModal: React.FC<EmergencyPackProps> = ({ isOpen, onClose }) => {
  const [pack, setPack] = useState<EmergencyData | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'files' | 'labs' | 'escorts' | 'cheatsheet'>('files');

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    setLoading(true);
    setErrorMsg(null);

    apiFetch<{ data: EmergencyData }>('/api/simulation/emergency-pack')
      .then((res) => {
        if (!cancelled && res.success && res.data) {
          setPack(res.data);
        }
      })
      .catch((err) => {
        if (!cancelled) setErrorMsg(err.message || 'Failed to load sudden audit pack');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen]);

  return (
    <AccessibleModal
      isOpen={isOpen}
      onClose={onClose}
      title="Sudden Audit Emergency Preparation Pack"
      subtitle="1-Click 24-Hour Defense Pack for Unscheduled NBA Peer Team Visitation"
      headerClassName="bg-rose-900 text-white"
    >
      {loading ? (
        <div role="status" aria-live="polite" className="p-12 text-center text-slate-600 dark:text-slate-300">
          <span className="inline-block animate-spin rounded-full h-8 w-8 border-2 border-rose-600 border-t-transparent mb-3" aria-hidden="true" />
          <p className="text-sm font-semibold">Compiling instant 24-hour audit emergency dossiers...</p>
        </div>
      ) : errorMsg ? (
        <div role="alert" className="m-6 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 dark:bg-rose-950/40 dark:border-rose-900 dark:text-rose-200">
          {errorMsg}
        </div>
      ) : pack ? (
        <div className="flex flex-col min-w-0">
          {/* Top Readiness Banner */}
          <div className="bg-rose-50 border-b border-rose-200 p-4 flex flex-wrap items-center justify-between gap-4 dark:bg-rose-950/30 dark:border-rose-900/60">
            <div className="flex items-center gap-4">
              <div className="text-center">
                <div className="text-xs uppercase font-bold text-slate-600 dark:text-slate-400">Readiness</div>
                <div className="text-2xl font-black font-mono tabular-nums text-rose-700 dark:text-rose-400">
                  {pack.readinessSummary.overallReadinessPct}%
                </div>
              </div>
              <div className="h-8 w-px bg-rose-200 dark:bg-rose-800" aria-hidden="true" />
              <div>
                <div className="text-xs font-bold text-slate-900 dark:text-white">
                  {pack.readinessSummary.criticalGapsCount} Critical Gaps Identified
                </div>
                <div className="text-xs text-slate-600 dark:text-slate-400">
                  Pack generated: {new Date(pack.generatedAt).toLocaleString()}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 bg-rose-700 hover:bg-rose-800 text-white text-xs font-bold px-3 py-2 rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 focus-visible:ring-offset-2 active:scale-[0.98]"
            >
              <Printer className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Print Emergency Pack</span>
            </button>
          </div>

          {/* Animated Tabs */}
          <div className="p-4 border-b border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-900/70">
            <AnimatedTabs
              ariaLabel="Sudden audit pack sections"
              layoutNamespace="sudden-audit"
              activeTab={activeTab}
              onChange={setActiveTab}
              tabs={[
                { id: 'files', label: 'Top 10 Physical Files', badge: pack.top10PhysicalFiles.length },
                { id: 'labs', label: 'Lab Readiness', badge: pack.labReadiness.length },
                { id: 'escorts', label: 'Escort Roster', badge: pack.escortRoster.length },
                { id: 'cheatsheet', label: 'Faculty Cheat-Sheet' },
              ]}
            />
          </div>

          {/* Content */}
          <div className="p-6 space-y-4 min-w-0">
            {activeTab === 'files' && (
              <div className="space-y-3">
                {pack.top10PhysicalFiles.map((f) => (
                  <div
                    key={f.rank}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <span className="h-6 w-6 rounded-full bg-rose-100 text-rose-800 flex items-center justify-center text-xs font-bold font-mono shrink-0 dark:bg-rose-900/50 dark:text-rose-200">
                        {f.rank}
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-900 dark:text-white">{f.name}</p>
                        <p className="text-xs text-slate-600 dark:text-slate-400">
                          Location: {f.location} · Custodian: {f.responsible}
                        </p>
                      </div>
                    </div>
                    <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300">
                      {f.status}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {activeTab === 'labs' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {pack.labReadiness.map((lab) => (
                  <div key={lab.labName} className="rounded-xl border border-slate-200 p-4 bg-white dark:border-slate-800 dark:bg-slate-900">
                    <div className="flex items-center justify-between mb-2">
                      <h4 className="text-sm font-bold text-slate-900 dark:text-white">{lab.labName}</h4>
                      <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300">
                        {lab.status}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      Logbooks Signed: {lab.logbookSigned ? 'Yes' : 'Pending'} · Safety Cert: {lab.safetyCert ? 'Verified' : 'Missing'}
                    </p>
                  </div>
                ))}
              </div>
            )}

            {activeTab === 'escorts' && (
              <div className="space-y-3">
                {pack.escortRoster.map((e) => (
                  <div key={e.role} className="rounded-xl border border-slate-200 p-4 bg-white dark:border-slate-800 dark:bg-slate-900">
                    <span className="text-xs font-bold uppercase tracking-wider text-blue-700 dark:text-blue-400">{e.role}</span>
                    <p className="mt-1 text-sm font-bold text-slate-900 dark:text-white">{e.name}</p>
                    <p className="text-xs text-slate-600 dark:text-slate-400">Audit Focus: {e.contact}</p>
                  </div>
                ))}
              </div>
            )}

            {activeTab === 'cheatsheet' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {pack.facultyQuickCheatSheet.map((sheet) => (
                  <div key={sheet.criterion} className="rounded-xl border border-slate-200 p-4 bg-slate-50 dark:border-slate-800 dark:bg-slate-800/40">
                    <span className="text-xs font-bold uppercase tracking-wider text-rose-700 dark:text-rose-400">
                      {sheet.criterion}
                    </span>
                    <h4 className="mt-1 text-sm font-bold text-slate-900 dark:text-white">{sheet.headline}</h4>
                    <ul className="mt-2 list-disc pl-4 space-y-1 text-xs text-slate-700 dark:text-slate-300">
                      {sheet.mustKnowMetrics.map((m, idx) => <li key={idx}>{m}</li>)}
                    </ul>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : null}
    </AccessibleModal>
  );
};

export default SuddenAuditModal;
