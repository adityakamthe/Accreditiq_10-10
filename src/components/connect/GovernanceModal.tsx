import React, { useState, useEffect } from 'react';
import {
  X,
  ShieldAlert,
  Clock,
  FileCheck2,
  Lock,
  Download,
  AlertTriangle,
  CheckCircle2,
  UserCheck,
  RefreshCw,
  Plus,
} from 'lucide-react';

interface Policy {
  id: string | null;
  entity_type: string;
  retention_days: number;
}

interface LegalHold {
  id: string;
  matter_name: string;
  reason: string;
  custodian_user_ids: string[];
  channel_ids: string[];
  active: boolean;
  placed_by_name: string;
  created_at: string;
}

interface ExportRequest {
  id: string;
  conversation_id: string;
  conversation_title: string;
  conversation_type: string;
  requested_by_name: string;
  approved_by_1_name: string | null;
  approved_by_2_name: string | null;
  reason: string;
  status: 'pending_approval' | 'approved' | 'rejected' | 'completed';
  file_url: string | null;
  created_at: string;
}

interface GovernanceModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function GovernanceModal({ isOpen, onClose }: GovernanceModalProps) {
  const [activeTab, setActiveTab] = useState<'retention' | 'holds' | 'exports'>('retention');
  const [policies, setPolicies] = useState<Policy[]>([]);
  const [holds, setHolds] = useState<LegalHold[]>([]);
  const [exportRequests, setExportRequests] = useState<ExportRequest[]>([]);
  const [loading, setLoading] = useState(false);
  const [actionMsg, setActionMsg] = useState<{ text: string; isError?: boolean } | null>(null);

  // New Hold Form State
  const [showNewHoldForm, setShowNewHoldForm] = useState(false);
  const [newMatter, setNewMatter] = useState('');
  const [newReason, setNewReason] = useState('');

  const token = localStorage.getItem('token') || '';

  const fetchAll = async () => {
    setLoading(true);
    setActionMsg(null);
    try {
      // 1. Policies
      const polRes = await fetch('/api/connect/governance/retention/policies', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (polRes.ok) {
        const d = await polRes.json();
        setPolicies(d.policies || []);
      }

      // 2. Holds
      const holdRes = await fetch('/api/connect/governance/legal-holds', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (holdRes.ok) {
        const d = await holdRes.json();
        setHolds(d.legalHolds || []);
      }

      // 3. Export Requests
      const expRes = await fetch('/api/connect/governance/export-requests', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (expRes.ok) {
        const d = await expRes.json();
        setExportRequests(d.exportRequests || []);
      }
    } catch (err: any) {
      setActionMsg({ text: 'Failed to load governance data: ' + err.message, isError: true });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchAll();
    }
  }, [isOpen]);

  const handleCreateHold = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMatter || !newReason) return;
    try {
      const res = await fetch('/api/connect/governance/legal-holds', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          matterName: newMatter,
          reason: newReason,
        }),
      });
      if (!res.ok) throw new Error((await res.json()).error || 'Failed to place legal hold');
      setNewMatter('');
      setNewReason('');
      setShowNewHoldForm(false);
      setActionMsg({ text: 'Legal hold active. Data preservation locked for specified scope.' });
      fetchAll();
    } catch (err: any) {
      setActionMsg({ text: err.message, isError: true });
    }
  };

  const handleReleaseHold = async (id: string) => {
    if (!confirm('Are you sure you want to release this legal hold?')) return;
    try {
      const res = await fetch(`/api/connect/governance/legal-holds/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error('Failed to release hold');
      setActionMsg({ text: 'Legal hold released successfully.' });
      fetchAll();
    } catch (err: any) {
      setActionMsg({ text: err.message, isError: true });
    }
  };

  const handleApproveExport = async (id: string) => {
    try {
      const res = await fetch(`/api/connect/governance/export-requests/${id}/approve`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Approval failed');
      setActionMsg({
        text: data.status === 'completed'
          ? 'Dual-officer approval complete! Tamper-evident export package generated.'
          : data.message || 'Officer sign-off recorded.',
      });
      fetchAll();
    } catch (err: any) {
      setActionMsg({ text: err.message, isError: true });
    }
  };

  const handlePurge = async () => {
    if (!confirm('Run retention purge? Expired messages outside active legal holds will be purged.')) return;
    try {
      const res = await fetch('/api/connect/governance/retention/purge-expired', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Purge failed');
      setActionMsg({ text: `Retention purge executed: ${data.purgedCount} messages purged, ${data.protectedCustodiansCount} custodians protected by holds.` });
    } catch (err: any) {
      setActionMsg({ text: err.message, isError: true });
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl w-full max-w-4xl shadow-2xl flex flex-col max-h-[90vh] overflow-hidden">
        {/* Header */}
        <div className="px-6 py-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-900/60">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-indigo-500/10 dark:bg-indigo-500/20 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                Data Retention & Dual-Officer Governance
                <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800">
                  Statutory Grade
                </span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Institutional lifecycle policies, audit preservation holds, and dual-signoff export oversight
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="flex items-center px-6 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 gap-6">
          <button
            onClick={() => setActiveTab('retention')}
            className={`py-3 text-xs font-bold border-b-2 flex items-center gap-2 transition-all ${
              activeTab === 'retention'
                ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-300'
            }`}
          >
            <Clock className="w-4 h-4" />
            Retention Policies
          </button>
          <button
            onClick={() => setActiveTab('holds')}
            className={`py-3 text-xs font-bold border-b-2 flex items-center gap-2 transition-all ${
              activeTab === 'holds'
                ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-300'
            }`}
          >
            <Lock className="w-4 h-4" />
            Legal Holds ({holds.filter((h) => h.active).length} Active)
          </button>
          <button
            onClick={() => setActiveTab('exports')}
            className={`py-3 text-xs font-bold border-b-2 flex items-center gap-2 transition-all ${
              activeTab === 'exports'
                ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-300'
            }`}
          >
            <FileCheck2 className="w-4 h-4" />
            Dual-Officer Exports ({exportRequests.length})
          </button>
        </div>

        {/* Action feedback banner */}
        {actionMsg && (
          <div
            className={`px-6 py-2.5 text-xs font-semibold flex items-center justify-between ${
              actionMsg.isError
                ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border-b border-rose-200 dark:border-rose-800'
                : 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-b border-emerald-200 dark:border-emerald-800'
            }`}
          >
            <span>{actionMsg.text}</span>
            <button onClick={() => setActionMsg(null)} className="text-[10px] underline">Dismiss</button>
          </div>
        )}

        {/* Tab Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* TAB 1: RETENTION POLICIES */}
          {activeTab === 'retention' && (
            <div className="space-y-6">
              <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800/40 flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                <div className="text-xs text-amber-900 dark:text-amber-200">
                  <strong className="font-bold">Automated Lifecycle Engine:</strong> Messages past their retention threshold are scheduled for automated purge, unless preserved by an active statutory legal hold.
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {policies.map((p) => (
                  <div
                    key={p.entity_type}
                    className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-800 dark:text-slate-200 capitalize">
                        {p.entity_type.replace(/_/g, ' ')}
                      </span>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300">
                        {p.retention_days} Days
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Records older than {p.retention_days} days are automatically phased out of active operational storage.
                    </p>
                  </div>
                ))}
              </div>

              <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/20 flex items-center justify-between">
                <div>
                  <h4 className="text-xs font-bold text-slate-900 dark:text-white">Manual Retention Cleanse</h4>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Triggers immediate execution of tenant retention policies against non-held records.
                  </p>
                </div>
                <button
                  onClick={handlePurge}
                  className="px-4 py-2 bg-slate-900 hover:bg-slate-800 dark:bg-slate-700 dark:hover:bg-slate-600 text-white rounded-xl text-xs font-bold flex items-center gap-2 transition-colors"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Evaluate & Purge
                </button>
              </div>
            </div>
          )}

          {/* TAB 2: LEGAL HOLDS */}
          {activeTab === 'holds' && (
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">Preservation Orders (Legal Holds)</h3>
                  <p className="text-xs text-slate-500">Overrides all retention policies. Frozen records cannot be purged.</p>
                </div>
                <button
                  onClick={() => setShowNewHoldForm(!showNewHoldForm)}
                  className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors"
                >
                  <Plus className="w-4 h-4" />
                  Place New Hold
                </button>
              </div>

              {showNewHoldForm && (
                <form onSubmit={handleCreateHold} className="p-4 rounded-2xl border border-indigo-200 dark:border-indigo-900 bg-indigo-50/30 dark:bg-indigo-950/20 space-y-3">
                  <h4 className="text-xs font-bold text-indigo-900 dark:text-indigo-300">Initiate Statutory Legal Hold</h4>
                  <div>
                    <label className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">Matter Name / Reference</label>
                    <input
                      type="text"
                      value={newMatter}
                      onChange={(e) => setNewMatter(e.target.value)}
                      placeholder="e.g. NBA Tier-1 Cycle 2026 Audit Hold"
                      className="mt-1 w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      required
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">Justification & Scope</label>
                    <textarea
                      value={newReason}
                      onChange={(e) => setNewReason(e.target.value)}
                      placeholder="Statutory reason for data preservation..."
                      rows={2}
                      className="mt-1 w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      required
                    />
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowNewHoldForm(false)}
                      className="px-3 py-1.5 bg-slate-200 dark:bg-slate-800 rounded-xl text-xs font-semibold"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold"
                    >
                      Enforce Hold
                    </button>
                  </div>
                </form>
              )}

              <div className="space-y-3">
                {holds.length === 0 ? (
                  <div className="text-center py-10 text-xs text-slate-500">No active or historical legal holds on record.</div>
                ) : (
                  holds.map((h) => (
                    <div
                      key={h.id}
                      className={`p-4 rounded-2xl border transition-all ${
                        h.active
                          ? 'border-indigo-200 dark:border-indigo-900/60 bg-indigo-50/20 dark:bg-indigo-950/10'
                          : 'border-slate-200 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-800/20 opacity-70'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Lock className={`w-4 h-4 ${h.active ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-400'}`} />
                          <h4 className="text-xs font-bold text-slate-900 dark:text-white">{h.matter_name}</h4>
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                              h.active
                                ? 'bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300'
                                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                            }`}
                          >
                            {h.active ? 'Active Freeze' : 'Released'}
                          </span>
                        </div>
                        {h.active && (
                          <button
                            onClick={() => handleReleaseHold(h.id)}
                            className="px-2.5 py-1 bg-slate-100 hover:bg-rose-100 text-slate-700 hover:text-rose-700 dark:bg-slate-800 dark:hover:bg-rose-950/60 dark:text-slate-300 dark:hover:text-rose-300 rounded-lg text-[10px] font-semibold transition-colors"
                          >
                            Release Hold
                          </button>
                        )}
                      </div>
                      <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">{h.reason}</p>
                      <div className="mt-3 text-[10px] text-slate-400 flex items-center gap-4">
                        <span>Placed by: {h.placed_by_name || 'Legal Compliance'}</span>
                        <span>Date: {new Date(h.created_at).toLocaleDateString()}</span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* TAB 3: DUAL-OFFICER EXPORTS */}
          {activeTab === 'exports' && (
            <div className="space-y-6">
              <div className="p-4 rounded-2xl bg-indigo-50/40 dark:bg-indigo-950/20 border border-indigo-200 dark:border-indigo-800/40 flex items-start gap-3">
                <ShieldAlert className="w-5 h-5 text-indigo-600 shrink-0 mt-0.5" />
                <div className="text-xs text-indigo-950 dark:text-indigo-200">
                  <strong className="font-bold">Dual-Officer Privacy Rule:</strong> Under AccreditIQ privacy architecture, private direct messages cannot be viewed or exported by any single individual. Exports require independent sign-offs from two distinct officers and generate a SHA-256 tamper-evident chain of custody.
                </div>
              </div>

              <div className="space-y-3">
                {exportRequests.length === 0 ? (
                  <div className="text-center py-10 text-xs text-slate-500">No export requests submitted.</div>
                ) : (
                  exportRequests.map((req) => (
                    <div
                      key={req.id}
                      className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/30 space-y-3"
                    >
                      <div className="flex items-center justify-between">
                        <div>
                          <h4 className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-2">
                            {req.conversation_title || 'Direct Conversation'}
                            <span className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded-full bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300">
                              {req.conversation_type}
                            </span>
                          </h4>
                          <p className="text-[11px] text-slate-500 mt-0.5">Reason: {req.reason}</p>
                        </div>
                        <span
                          className={`text-xs font-bold px-2.5 py-1 rounded-xl ${
                            req.status === 'completed'
                              ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300'
                              : req.status === 'rejected'
                              ? 'bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-300'
                              : 'bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-300'
                          }`}
                        >
                          {req.status === 'completed' ? 'Export Ready' : req.status === 'pending_approval' ? 'Awaiting Sign-off' : req.status}
                        </span>
                      </div>

                      {/* Sign-off Progression */}
                      <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
                        <div className="flex items-center gap-2 text-xs">
                          <UserCheck className={`w-4 h-4 ${req.approved_by_1_name ? 'text-emerald-600' : 'text-slate-400'}`} />
                          <div>
                            <div className="text-[10px] text-slate-400 font-semibold">Officer 1 Sign-Off</div>
                            <div className="font-bold text-slate-800 dark:text-slate-200">
                              {req.approved_by_1_name || 'Pending approval'}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 text-xs">
                          <UserCheck className={`w-4 h-4 ${req.approved_by_2_name ? 'text-emerald-600' : 'text-slate-400'}`} />
                          <div>
                            <div className="text-[10px] text-slate-400 font-semibold">Officer 2 Sign-Off</div>
                            <div className="font-bold text-slate-800 dark:text-slate-200">
                              {req.approved_by_2_name || (req.approved_by_1_name ? 'Awaiting 2nd officer' : 'Pending')}
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Action buttons */}
                      <div className="flex items-center justify-end gap-2 pt-2">
                        {req.status !== 'completed' && req.status !== 'rejected' && (
                          <button
                            onClick={() => handleApproveExport(req.id)}
                            className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Sign Off as Officer
                          </button>
                        )}

                        {req.status === 'completed' && req.file_url && (
                          <a
                            href={req.file_url}
                            download={`export_${req.id.slice(0, 8)}.json`}
                            className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors"
                          >
                            <Download className="w-3.5 h-3.5" />
                            Download Tamper-Evident Archive
                          </a>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 flex items-center justify-between text-xs text-slate-500">
          <div className="flex items-center gap-2">
            <Lock className="w-4 h-4 text-emerald-600" />
            <span>Dual-Officer Statutory Compliance Active</span>
          </div>
          <button
            onClick={onClose}
            className="px-4 py-2 bg-slate-200 hover:bg-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 rounded-xl font-bold transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
