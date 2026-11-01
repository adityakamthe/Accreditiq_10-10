import React, { useState, useEffect } from 'react';
import { API_BASE } from '@/config/api';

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
  const [activeTab, setActiveTab] = useState<'files' | 'labs' | 'escorts' | 'cheatsheet'>('files');

  useEffect(() => {
    if (!isOpen) return;
    setLoading(true);

    const token = localStorage.getItem('token') || localStorage.getItem('accessToken');
    fetch(`${API_BASE}/api/simulation/emergency-pack`, {
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {})
      }
    })
      .then((res) => res.json())
      .then((data) => {
        if (data.success && data.data) {
          setPack(data.data);
        }
      })
      .catch((err) => console.error('Failed to load emergency pack:', err))
      .finally(() => setLoading(false));
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
      <div className="bg-white rounded-xl shadow-2xl max-w-4xl w-full max-h-[90vh] flex flex-col overflow-hidden border border-slate-200">
        {/* Header */}
        <div className="bg-rose-900 text-white p-5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="text-2xl">🚨</span>
            <div>
              <h2 className="text-lg font-extrabold tracking-wide uppercase">
                Sudden Audit Emergency Preparation Pack
              </h2>
              <p className="text-xs text-rose-200">
                1-Click 24-Hour Defense Pack for Surprise NBA Peer Team Visitation
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-white/80 hover:text-white bg-rose-800 hover:bg-rose-700 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors"
          >
            ✕ Close
          </button>
        </div>

        {loading ? (
          <div className="p-12 text-center text-slate-500">
            <div className="inline-block animate-spin rounded-full h-8 w-8 border-3 border-rose-600 border-t-transparent mb-3"></div>
            <p className="text-sm font-semibold">Compiling instant 24-hour audit emergency dossiers...</p>
          </div>
        ) : pack ? (
          <div className="flex-1 overflow-y-auto flex flex-col">
            {/* Top Readiness Banner */}
            <div className="bg-rose-50 border-b border-rose-200 p-4 flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className="text-center">
                  <div className="text-[10px] uppercase font-bold text-slate-500">Readiness</div>
                  <div className="text-2xl font-black text-rose-700">
                    {pack.readinessSummary.overallReadinessPct}%
                  </div>
                </div>
                <div className="h-8 w-px bg-rose-200"></div>
                <div>
                  <div className="text-xs font-bold text-slate-900">
                    {pack.readinessSummary.criticalGapsCount} Critical Gaps Identified
                  </div>
                  <div className="text-[11px] text-slate-600">
                    Pack generated: {new Date(pack.generatedAt).toLocaleString()}
                  </div>
                </div>
              </div>

              <button
                onClick={() => window.print()}
                className="bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold px-3 py-2 rounded-lg transition-colors shadow-xs"
              >
                🖨️ Print Emergency Pack
              </button>
            </div>

            {/* Navigation Tabs */}
            <div className="flex border-b border-slate-200 bg-slate-50 px-4">
              {[
                { id: 'files', label: 'Top 10 Physical Files' },
                { id: 'labs', label: 'Lab Readiness' },
                { id: 'escorts', label: 'Escort Roster' },
                { id: 'cheatsheet', label: 'Faculty Cheat-Sheet' }
              ].map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id as any)}
                  className={`py-3 px-4 text-xs font-bold border-b-2 transition-colors ${
                    activeTab === tab.id
                      ? 'border-rose-600 text-rose-700 bg-white'
                      : 'border-transparent text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Tab Contents */}
            <div className="p-5 flex-1">
              {activeTab === 'files' && (
                <div className="space-y-3">
                  <p className="text-xs text-slate-600">
                    These 10 physical files must be placed on the evaluator table immediately upon arrival:
                  </p>
                  <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg overflow-hidden">
                    {pack.top10PhysicalFiles.map((file) => (
                      <div key={file.rank} className="p-3 bg-white flex items-center justify-between text-xs hover:bg-slate-50">
                        <div className="flex items-center gap-3">
                          <span className="w-6 h-6 rounded-full bg-slate-800 text-white font-mono font-bold flex items-center justify-center text-[10px]">
                            {file.rank}
                          </span>
                          <div>
                            <div className="font-bold text-slate-900">{file.name}</div>
                            <div className="text-[11px] text-slate-500">Location: {file.location} • In-Charge: {file.responsible}</div>
                          </div>
                        </div>
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          file.status === 'VERIFIED' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                        }`}>
                          {file.status}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {activeTab === 'labs' && (
                <div className="space-y-3">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {pack.labReadiness.map((lab, i) => (
                      <div key={i} className="p-3 bg-white border border-slate-200 rounded-lg shadow-xs text-xs">
                        <div className="font-bold text-slate-900 mb-1">{lab.labName}</div>
                        <div className="space-y-1 text-slate-600 text-[11px]">
                          <div>Logbook signed: {lab.logbookSigned ? '✅ Yes' : '❌ Missing'}</div>
                          <div>Safety & calibration: {lab.safetyCert ? '✅ Verified' : '⚠️ Pending'}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {activeTab === 'escorts' && (
                <div className="space-y-3">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {pack.escortRoster.map((p, i) => (
                      <div key={i} className="p-3 bg-white border border-slate-200 rounded-lg shadow-xs text-xs flex justify-between items-center">
                        <div>
                          <div className="text-[10px] uppercase font-bold text-blue-600">{p.role}</div>
                          <div className="font-bold text-slate-900 text-sm">{p.name}</div>
                        </div>
                        <span className="font-mono text-slate-600 bg-slate-100 px-2 py-1 rounded text-xs">{p.contact}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {activeTab === 'cheatsheet' && (
                <div className="space-y-3">
                  <div className="space-y-3">
                    {pack.facultyQuickCheatSheet.map((item, i) => (
                      <div key={i} className="p-3 bg-white border border-slate-200 rounded-lg shadow-xs text-xs">
                        <div className="flex items-center gap-2 mb-1.5">
                          <span className="bg-slate-800 text-white font-mono px-2 py-0.5 rounded text-[10px] font-bold">
                            {item.criterion}
                          </span>
                          <span className="font-bold text-slate-900">{item.headline}</span>
                        </div>
                        <ul className="list-disc list-inside space-y-0.5 text-slate-600 text-[11px]">
                          {item.mustKnowMetrics.map((m, j) => (
                            <li key={j}>{m}</li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="p-8 text-center text-slate-500 text-sm">No emergency pack data available.</div>
        )}
      </div>
    </div>
  );
};

export default SuddenAuditModal;

