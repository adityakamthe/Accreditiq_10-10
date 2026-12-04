import React, { useState, useEffect, useRef } from 'react';
import * as Y from 'yjs';
import { useSelector } from 'react-redux';
import { selectCurrentUser } from '@/store/authSlice';
import { useCriteria } from '@/hooks/useDashboardData';
import { CRITERIA_DEFINITIONS } from '@/data/criteriaData';
import type { SubCriterion } from '@/data/criteriaData';
import { DocumentIcon, WarningIcon, CheckCircleIcon, SparklesIcon } from '@/components/ui/Icon';
import AIQueryBox from '@/components/ui/AIQueryBox';
import CalculationTraceModal from '@/components/calculator/CalculationTraceModal';
import type { Criterion } from '@/types';
import { API_BASE } from '@/config/api';
import { apiFetch, getAuthHeaders } from '@/utils/apiClient';
import AccessibleModal from '@/components/ui/AccessibleModal';
import OfficialTableRenderer from '@/components/sar/OfficialTableRenderer';
import BilingualDraftModal from '@/components/editor/BilingualDraftModal';
import SuddenAuditModal from '@/components/audit/SuddenAuditModal';
import OralDefenseChamber from '@/components/audit/OralDefenseChamber';
import EvidenceRelationshipGraph from '@/components/vault/EvidenceRelationshipGraph';

function getCalculatorType(subId: string, formula?: string): string {
  if (!formula) return 'sfr';
  const f = formula.toLowerCase();
  if (f.includes('sfr') || subId === '5.1' || subId === 'C5.1') return 'sfr';
  if (f.includes('fsi') || subId === '5.2' || subId === 'C5.2') return 'fsi';
  if (f.includes('cadre') || f.includes('ph.d') || subId === '5.3' || subId === '5.4') return 'cad_phd';
  if (f.includes('placement') || subId === '4.5' || subId === 'C4.5') return 'placement_index';
  if (f.includes('retention') || subId === '5.5') return 'fret';
  return 'sfr';
}

const APPROVAL_TIERS = [
  { id: 'Faculty', label: 'Faculty Lead' },
  { id: 'ModuleCoordinator', label: 'Module Coord.' },
  { id: 'HOD', label: 'HOD Review' },
  { id: 'Coordinator', label: 'NBA Coordinator' },
  { id: 'Principal', label: 'Principal Sign-off' },
];

function ApprovalChainBar({ criterionId }: { criterionId: string }) {
  const [approvalData, setApprovalData] = useState<any>(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [comment, setComment] = useState('');
  const [showCommentBox, setShowCommentBox] = useState(false);

  const fetchStatus = () => {
    fetch(`${API_BASE}/api/approvals/status/${criterionId}`)
      .then((r) => r.json())
      .then((res) => {
        if (res.success) setApprovalData(res.data);
      })
      .catch((err) => console.error('Approval fetch error:', err));
  };

  useEffect(() => {
    fetchStatus();
  }, [criterionId]);

  const handleAction = async (action: 'APPROVED' | 'RETURNED') => {
    if (!approvalData?.criterionResponse) return;
    setActionLoading(true);
    const tier = approvalData.currentPendingTier || 'Faculty';

    try {
      const res = await fetch(`${API_BASE}/api/approvals/action`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          criterionResponseId: approvalData.criterionResponse.id,
          tier,
          approverUserId: 'd3b07384-d113-4ec4-9c02-79e51b32d0f0', // coordinator seed id
          action,
          comments: comment || (action === 'APPROVED' ? `Approved at ${tier} tier.` : `Returned for revisions at ${tier} tier.`),
        }),
      });
      const data = await res.json();
      if (data.success) {
        setShowCommentBox(false);
        setComment('');
        fetchStatus();
      }
    } catch (err) {
      console.error('Approval error:', err);
    } finally {
      setActionLoading(false);
    }
  };

  const approvedTiers = approvalData?.approvedTiers || [];
  const currentPending = approvalData?.currentPendingTier;
  const isFinalApproved = approvalData?.status === 'approved';

  return (
    <div className="card p-3 mb-3 border border-slate-200 bg-white shadow-sm">
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-700">
            4-Tier Institutional Approval Chain
          </span>
          {isFinalApproved ? (
            <span className="badge badge-success text-[10px]">Fully Approved</span>
          ) : (
            <span className="badge badge-warning text-[10px]">
              Pending: {currentPending || 'Faculty Review'}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {!isFinalApproved && (
            <>
              <button
                onClick={() => setShowCommentBox(!showCommentBox)}
                className="text-[11px] px-2.5 py-1 rounded bg-slate-100 hover:bg-slate-200 border border-slate-200 text-slate-700 font-semibold transition-colors"
              >
                {showCommentBox ? 'Cancel' : 'Add Note / Return'}
              </button>
              <button
                onClick={() => handleAction('APPROVED')}
                disabled={actionLoading}
                className="text-[11px] px-3 py-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white font-semibold transition-colors disabled:opacity-50 shadow-xs"
              >
                {actionLoading ? 'Processing...' : `Approve (${currentPending || 'Next'})`}
              </button>
            </>
          )}
        </div>
      </div>

      {showCommentBox && (
        <div className="mb-3 p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-2">
          <textarea
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Enter feedback or reason for revision..."
            className="w-full bg-white border border-slate-200 text-slate-900 text-xs rounded p-2 focus:outline-none focus:ring-1 focus:ring-blue-500 shadow-xs"
            rows={2}
          />
          <div className="flex justify-end gap-2">
            <button
              onClick={() => handleAction('RETURNED')}
              disabled={actionLoading}
              className="text-[11px] px-3 py-1 rounded bg-rose-600 hover:bg-rose-700 text-white font-semibold transition-colors disabled:opacity-50 shadow-xs"
            >
              Return for Revision
            </button>
          </div>
        </div>
      )}

      {/* Stepper */}
      <div className="flex items-center justify-between text-xs pt-1">
        {APPROVAL_TIERS.map((tier, idx) => {
          const isDone = approvedTiers.includes(tier.id);
          const isCurrent = currentPending === tier.id && !isFinalApproved;
          return (
            <div key={tier.id} className="flex items-center flex-1">
              <div className="flex flex-col items-center flex-1">
                <div
                  className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold border transition-colors ${
                    isDone
                      ? 'bg-emerald-600 border-emerald-500 text-white'
                      : isCurrent
                      ? 'bg-amber-500/20 border-amber-500 text-amber-400 ring-2 ring-amber-500/30'
                      : 'bg-slate-800 border-slate-700 text-slate-500'
                  }`}
                >
                  {isDone ? '✓' : idx + 1}
                </div>
                <span
                  className={`text-[10px] mt-1 text-center font-medium ${
                    isDone
                      ? 'text-emerald-400'
                      : isCurrent
                      ? 'text-amber-400'
                      : 'text-slate-500'
                  }`}
                >
                  {tier.label}
                </span>
              </div>
              {idx < APPROVAL_TIERS.length - 1 && (
                <div
                  className={`h-0.5 w-full -mt-4 transition-colors ${
                    isDone ? 'bg-emerald-600' : 'bg-slate-800'
                  }`}
                />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function SubCriterionCard({
  sub,
  criterion,
  onOpenCalc,
}: {
  sub: SubCriterion;
  criterion: Criterion;
  onOpenCalc: (type: string, title: string) => void;
}) {
  const [activeTab, setActiveTab] = useState<'checklist' | 'narrative' | 'tables' | 'ai'>('checklist');
  const [bilingualOpen, setBilingualOpen] = useState(false);
  const completedItems = Math.floor(sub.checklistItems.length * (criterion.completionPct / 100));
  const calcType = getCalculatorType(sub.id, sub.formula);

  const currentUser = useSelector(selectCurrentUser);
  const roleLower = currentUser?.role?.toLowerCase() || '';
  const isFaculty = roleLower === 'faculty';
  const isAssigned = !isFaculty || (currentUser?.assignedCriteria || []).includes(criterion.id);
  const canEdit = isAssigned && roleLower !== 'viewer';

  const [narrativeText, setNarrativeText] = useState('');
  const [baselineText, setBaselineText] = useState('');
  const [narrativeLoading, setNarrativeLoading] = useState(false);
  const [narrativeSaving, setNarrativeSaving] = useState(false);
  const [narrativeMessage, setNarrativeMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [crdtConnected, setCrdtConnected] = useState(false);
  const [peerCount, setPeerCount] = useState(1);
  const [diffOpen, setDiffOpen] = useState(false);
  const [diffData, setDiffData] = useState<any>(null);
  const yDocRef = useRef<Y.Doc | null>(null);
  const yWsRef = useRef<WebSocket | null>(null);

  useEffect(() => {
    if (activeTab !== 'narrative') return;
    let cancelled = false;
    setNarrativeLoading(true);
    fetch(`${API_BASE}/api/academic/criteria/${criterion.id}/narrative`)
      .then((r) => r.json())
      .then((res) => {
        if (!cancelled && res.success && res.data?.narrativeText !== undefined) {
          setNarrativeText(res.data.narrativeText);
          setBaselineText(res.data.narrativeText);
        }
      })
      .catch((err) => console.error('Fetch narrative error:', err))
      .finally(() => {
        if (!cancelled) setNarrativeLoading(false);
      });

    // Live Yjs CRDT room sync on /ws/sar/:criterionId
    const doc = new Y.Doc();
    yDocRef.current = doc;
    const wsBase = API_BASE.replace(/^http/, 'ws');
    let ws: WebSocket | null = null;
    try {
      ws = new WebSocket(`${wsBase}/ws/sar/${criterion.id}?user=${encodeURIComponent(currentUser?.name || 'Faculty')}`);
      yWsRef.current = ws;

      ws.onopen = () => {
        if (!cancelled) setCrdtConnected(true);
      };
      ws.onclose = () => {
        if (!cancelled) setCrdtConnected(false);
      };
      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          if (typeof msg.peerCount === 'number' && !cancelled) {
            setPeerCount(msg.peerCount);
          }
          if ((msg.type === 'yjs.sync' || msg.type === 'yjs.update') && msg.updateBase64) {
            const bin = Uint8Array.from(atob(msg.updateBase64), (c) => c.charCodeAt(0));
            Y.applyUpdate(doc, bin, 'remote');
            const syncedText = doc.getText('narrative').toString();
            if (syncedText && !cancelled) {
              setNarrativeText(syncedText);
            }
          }
        } catch {
          // Ignore non-JSON frames
        }
      };

      doc.on('update', (update: Uint8Array, origin: any) => {
        if (origin === 'remote') return;
        if (ws && ws.readyState === WebSocket.OPEN) {
          let binary = '';
          update.forEach((b) => { binary += String.fromCharCode(b); });
          ws.send(JSON.stringify({ type: 'yjs.update', updateBase64: btoa(binary) }));
        }
      });
    } catch {
      // Fallback if WS unavailable
    }

    return () => {
      cancelled = true;
      try { ws?.close(); } catch {}
      doc.destroy();
    };
  }, [activeTab, criterion.id, currentUser?.name]);

  const handleNarrativeChange = (nextText: string) => {
    setNarrativeText(nextText);
    const doc = yDocRef.current;
    if (doc) {
      doc.transact(() => {
        const yText = doc.getText('narrative');
        yText.delete(0, yText.length);
        yText.insert(0, nextText);
      }, 'local');
    }
  };

  const handleOpenDiff = async () => {
    try {
      const res = await apiFetch<{ diff: any }>(`/api/academic/criteria/${criterion.id}/diff`, {
        method: 'POST',
        body: JSON.stringify({ textA: baselineText || '', textB: narrativeText || '' }),
      });
      setDiffData(res.diff);
      setDiffOpen(true);
    } catch (err: any) {
      setNarrativeMessage({ type: 'error', text: err.message || 'Diff computation failed' });
    }
  };

  const handleExportCriterionDocx = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/academic/criteria/${criterion.id}/export-docx`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
        body: JSON.stringify({ narrativeText, academicYear: '2024-2025' }),
      });
      if (!res.ok) throw new Error('DOCX export failed');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `NBA_SAR_${criterion.id}.docx`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err: any) {
      setNarrativeMessage({ type: 'error', text: err.message || 'DOCX export failed' });
    }
  };

  const handleSaveNarrative = async () => {
    if (!canEdit) return;
    setNarrativeSaving(true);
    setNarrativeMessage(null);
    try {
      const res = await fetch(`${API_BASE}/api/academic/criteria/${criterion.id}/narrative`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          ...getAuthHeaders(),
        },
        body: JSON.stringify({ narrativeText }),
      });
      const data = await res.json();
      if (data.success) {
        setNarrativeMessage({ type: 'success', text: `Saved (${data.data?.wordCount ?? 0} words)` });
        setTimeout(() => setNarrativeMessage(null), 3000);
      } else {
        setNarrativeMessage({ type: 'error', text: data.error || 'Failed to save' });
      }
    } catch (err: any) {
      setNarrativeMessage({ type: 'error', text: err.message || 'Network error' });
    } finally {
      setNarrativeSaving(false);
    }
  };

  const wordCount = narrativeText.trim() ? narrativeText.trim().split(/\s+/).length : 0;

  return (
    <div className="card overflow-hidden">
      {/* Header */}
      <div className="card-header flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="badge badge-info">{sub.id}</span>
          <span className="font-semibold" style={{ color: 'var(--text-primary)' }}>
            {sub.title}
          </span>
        </div>
        <div className="flex items-center gap-3 font-normal">
          <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
            {sub.maxMarks} marks
          </span>
          <span className="text-xs font-semibold" style={{ color: 'var(--success)' }}>
            {completedItems}/{sub.checklistItems.length} items
          </span>
        </div>
      </div>

      {/* Tabs */}
      <div
        className="flex"
        style={{ borderBottom: '1px solid var(--border)', backgroundColor: 'var(--bg-row-alt)' }}
      >
        {(['checklist', 'narrative', 'tables', 'ai'] as const).map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className="px-4 py-2 text-xs font-semibold capitalize transition-colors"
            style={{
              color: activeTab === tab ? 'var(--accent)' : 'var(--text-muted)',
              borderBottom: activeTab === tab ? '2px solid var(--accent)' : '2px solid transparent',
              backgroundColor: 'transparent',
            }}
          >
            {tab === 'ai' ? 'AI Insights' : tab === 'tables' ? 'Official NBA Tables' : tab.charAt(0).toUpperCase() + tab.slice(1)}
          </button>
        ))}
      </div>

      <div className="p-4">
        {activeTab === 'checklist' && (
          <div className="flex flex-col gap-2">
            <p className="text-xs mb-2" style={{ color: 'var(--text-muted)' }}>
              {sub.description}
            </p>

            {sub.formula && (
              <div
                className="flex items-center justify-between p-2.5 rounded mb-2 font-mono text-xs"
                style={{
                  backgroundColor: 'var(--accent-lt)',
                  border: '1px solid #93C5FD',
                  color: 'var(--accent)',
                }}
              >
                <span>{sub.formula}</span>
                <button
                  onClick={() => onOpenCalc(calcType, `${sub.id}: ${sub.title} — Calculation Trace`)}
                  className="px-2.5 py-1 rounded bg-blue-600 hover:bg-blue-700 text-white font-sans text-[11px] font-semibold transition-colors shadow-sm ml-2 whitespace-nowrap cursor-pointer"
                >
                  🔢 Show Calculation Trace
                </button>
              </div>
            )}

            {sub.checklistItems.map((item, i) => {
              const done = i < completedItems;
              return (
                <div
                  key={i}
                  className="flex items-center gap-2.5 p-2 rounded"
                  style={{
                    backgroundColor: done ? 'var(--success-bg)' : 'var(--bg-row-alt)',
                    border: `1px solid ${done ? '#86EFAC' : 'var(--border)'}`,
                  }}
                >
                  <div
                    className="w-4 h-4 rounded flex items-center justify-center flex-shrink-0"
                    style={{
                      backgroundColor: done ? 'var(--success)' : 'var(--bg-input)',
                      border: `1px solid ${done ? 'var(--success)' : 'var(--border-dk)'}`,
                    }}
                  >
                    {done && (
                      <svg
                        className="w-2.5 h-2.5 text-white"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                      </svg>
                    )}
                  </div>
                  <span
                    className="text-xs flex-1"
                    style={{
                      color: done ? 'var(--text-muted)' : 'var(--text-primary)',
                      textDecoration: done ? 'line-through' : 'none',
                    }}
                  >
                    {item}
                  </span>
                  {!done && <span className="badge badge-warning">Pending</span>}
                </div>
              );
            })}
          </div>
        )}

        {activeTab === 'narrative' && (
          <div className="flex flex-col gap-3">
            {!canEdit && (
              <div className="p-2.5 rounded bg-amber-50 border border-amber-200 text-amber-800 text-xs flex items-center gap-2">
                <span>🔒 <strong>View-Only Mode:</strong> You are not assigned to Criterion {criterion.id}. Only assigned faculty members or department leadership (HOD / NBA Coordinator) can edit this narrative.</span>
              </div>
            )}
            <div className="flex items-center justify-between">
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                Write the narrative for this sub-criterion. Be specific, evidence-based, and aligned to NBA evaluation rubric.
              </p>
              {canEdit && (
                <button
                  type="button"
                  onClick={() => setBilingualOpen(true)}
                  className="text-xs px-2.5 py-1 bg-indigo-50 border border-indigo-200 text-indigo-700 hover:bg-indigo-100 rounded-md font-semibold transition-colors flex items-center gap-1.5 shadow-xs"
                >
                  <span>🗣️ Marathi / Hindi Regional Voice Draft</span>
                </button>
              )}
            </div>
            {narrativeLoading ? (
              <div className="h-40 rounded flex items-center justify-center bg-slate-50 border border-slate-200 text-xs text-slate-500">
                Loading saved narrative...
              </div>
            ) : (
              <textarea
                value={narrativeText}
                onChange={(e) => handleNarrativeChange(e.target.value)}
                disabled={!canEdit || narrativeSaving}
                readOnly={!canEdit}
                className="w-full text-xs p-3 rounded font-mono resize-y disabled:opacity-75"
                rows={8}
                placeholder={`Document institutional procedures, achievements, and evidence for ${sub.title}…`}
                style={{
                  backgroundColor: 'var(--bg-input)',
                  border: '1px solid var(--border)',
                  color: 'var(--text-primary)',
                }}
              />
            )}
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap items-center gap-3">
                <span style={{ color: 'var(--text-muted)' }}>{wordCount} words · Target: 300–500 words</span>
                <span className={`inline-flex items-center gap-1 font-mono ${crdtConnected ? 'text-emerald-700' : 'text-slate-500'}`}>
                  {crdtConnected ? `● Live Yjs Sync (${peerCount} active)` : '○ Offline Draft'}
                </span>
                {narrativeMessage && (
                  <span className={`font-semibold ${narrativeMessage.type === 'success' ? 'text-emerald-600' : 'text-rose-600'}`}>
                    {narrativeMessage.text}
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleOpenDiff}
                  className="btn-secondary text-xs"
                >
                  Compare Diff
                </button>
                <button
                  type="button"
                  onClick={handleExportCriterionDocx}
                  className="btn-secondary text-xs"
                >
                  ↓ Export .docx
                </button>
                <button
                  type="button"
                  onClick={handleSaveNarrative}
                  disabled={!canEdit || narrativeSaving || narrativeLoading}
                  className="btn btn-primary text-xs disabled:opacity-50"
                >
                  {narrativeSaving ? 'Saving...' : 'Save Narrative'}
                </button>
              </div>
            </div>

            <AccessibleModal
              isOpen={diffOpen}
              onClose={() => setDiffOpen(false)}
              title={`Version Diff — Criterion ${criterion.id}`}
              subtitle="Comparison against saved baseline"
              maxWidthClass="max-w-3xl"
            >
              <div className="p-6 space-y-3 text-xs">
                {diffData ? (
                  <>
                    <div className="flex flex-wrap gap-3 font-mono">
                      <span className="badge badge-success">+{diffData.additionsCount ?? 0} additions</span>
                      <span className="badge badge-danger">-{diffData.deletionsCount ?? 0} deletions</span>
                      <span className="badge badge-info">Similarity: {diffData.similarityScore ?? 100}%</span>
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 font-mono leading-relaxed dark:border-slate-800 dark:bg-slate-950">
                      {(diffData.chunks || []).map((chunk: any, idx: number) => (
                        <span
                          key={idx}
                          className={
                            chunk.type === 'ADDED'
                              ? 'bg-emerald-200 text-emerald-950 px-0.5'
                              : chunk.type === 'DELETED'
                              ? 'bg-rose-200 text-rose-950 line-through px-0.5'
                              : ''
                          }
                        >
                          {chunk.value}
                        </span>
                      ))}
                    </div>
                  </>
                ) : (
                  <p className="text-slate-500">No changes detected.</p>
                )}
              </div>
            </AccessibleModal>

            <BilingualDraftModal
              isOpen={bilingualOpen}
              criterionId={criterion.id}
              onClose={() => setBilingualOpen(false)}
              onApplyDraft={(draft) => {
                handleNarrativeChange(narrativeText ? narrativeText + '\n\n' + draft : draft);
              }}
            />
          </div>
        )}

        {activeTab === 'tables' && (
          <div className="flex flex-col gap-3">
            <OfficialTableRenderer criterionId={criterion.id} />
          </div>
        )}

        {activeTab === 'ai' && (
          <div className="flex flex-col gap-3">
            <div
              className="p-3 rounded text-xs flex items-center gap-2"
              style={{
                backgroundColor: 'var(--accent-lt)',
                border: '1px solid #93C5FD',
                color: 'var(--accent)',
              }}
            >
              <SparklesIcon className="w-4 h-4 flex-shrink-0" />
              <span>
                AI guidance for <strong>{sub.title}</strong> based on NBA Tier-II GAPC V4.0 guidelines.
              </span>
            </div>
            <AIQueryBox
              prefillPrompt={`For NBA GAPC V4.0 sub-criterion ${sub.id} "${sub.title}" (${sub.maxMarks} marks): ${sub.description}. Provide specific guidance on: 1) What evidence is required, 2) How to calculate/demonstrate compliance, 3) Common mistakes to avoid, 4) How to maximize marks.`}
              placeholder={`Ask AI about ${sub.id}…`}
            />
          </div>
        )}
      </div>
    </div>
  );
}

export default function CriterionWorkspace({ criterionId }: { criterionId: string }) {
  const { data: criteria } = useCriteria();
  const def = CRITERIA_DEFINITIONS.find((c) => c.id === criterionId);
  const criterion = criteria?.find((c) => c.id === criterionId);
  const [activeSubId, setActiveSubId] = useState<string | null>(null);
  const [suddenAuditOpen, setSuddenAuditOpen] = useState(false);
  const [oralDefenseOpen, setOralDefenseOpen] = useState(false);
  const [evidenceGraphOpen, setEvidenceGraphOpen] = useState(false);

  // Modal state for Show Calculation
  const [calcModal, setCalcModal] = useState<{ open: boolean; type: string; title: string }>({
    open: false,
    type: 'sfr',
    title: '',
  });

  if (!def || !criterion) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <DocumentIcon className="w-8 h-8 mx-auto mb-2" style={{ color: 'var(--text-muted)' }} />
          <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
            Loading criterion workspace...
          </p>
        </div>
      </div>
    );
  }

  const activeSub = activeSubId ? def.subCriteria.find((s) => s.id === activeSubId) : null;
  const pctColor =
    criterion.completionPct >= 80
      ? 'var(--success)'
      : criterion.completionPct >= 50
      ? 'var(--warning)'
      : 'var(--danger)';

  return (
    <>
      <div className="flex gap-4">
        {/* Left nav */}
        <div className="w-52 flex-shrink-0 flex flex-col gap-3">
          {/* Criterion summary */}
          <div className="card p-3">
            <div className="flex items-center gap-2 mb-2">
              <span className="badge badge-info">{def.id}</span>
              <span className="text-sm font-bold tabular-nums" style={{ color: pctColor }}>
                {criterion.completionPct}%
              </span>
            </div>
            <p className="text-xs font-semibold leading-snug mb-2" style={{ color: 'var(--text-primary)' }}>
              {def.title}
            </p>
            <div className="progress-track mb-1">
              <div
                className="progress-fill"
                style={{ width: `${criterion.completionPct}%`, backgroundColor: pctColor }}
              />
            </div>
            <div className="flex justify-between text-[10px]" style={{ color: 'var(--text-muted)' }}>
              <span>
                {criterion.scoredMarks}/{criterion.maxMarks} marks
              </span>
              <span>AI: {criterion.aiReadinessScore}</span>
            </div>
          </div>

          {/* Sub-criteria list */}
          <div className="card overflow-hidden">
            <div className="card-header">Sub-Criteria</div>
            {def.subCriteria.map((sub) => {
              const isActive = activeSubId === sub.id;
              const done =
                Math.floor(sub.checklistItems.length * (criterion.completionPct / 100)) >=
                sub.checklistItems.length;
              return (
                <button
                  key={sub.id}
                  onClick={() => setActiveSubId(isActive ? null : sub.id)}
                  className="w-full flex items-start gap-2 px-3 py-2.5 text-left transition-colors"
                  style={{
                    borderBottom: '1px solid var(--border)',
                    backgroundColor: isActive ? 'var(--accent-lt)' : 'transparent',
                    borderLeft: isActive ? '3px solid var(--accent)' : '3px solid transparent',
                  }}
                >
                  <span
                    className="mt-0.5 flex-shrink-0"
                    style={{ color: done ? 'var(--success)' : 'var(--warning)' }}
                  >
                    {done ? (
                      <CheckCircleIcon className="w-3.5 h-3.5" />
                    ) : (
                      <WarningIcon className="w-3.5 h-3.5" />
                    )}
                  </span>
                  <div className="flex-1 min-w-0">
                    <p
                      className="text-xs font-semibold"
                      style={{ color: isActive ? 'var(--accent)' : 'var(--text-primary)' }}
                    >
                      {sub.id}
                    </p>
                    <p className="text-[10px] truncate" style={{ color: 'var(--text-muted)' }}>
                      {sub.title}
                    </p>
                    <p className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                      {sub.maxMarks} marks
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Incharge */}
          <div className="card p-3">
            <p
              className="text-[10px] font-bold uppercase tracking-wider mb-1"
              style={{ color: 'var(--text-muted)' }}
            >
              Criterion Incharge
            </p>
            <p className="text-xs font-medium" style={{ color: 'var(--text-primary)' }}>
              {def.incharge ?? 'Not assigned'}
            </p>
            <p className="text-[10px] mt-0.5" style={{ color: 'var(--text-muted)' }}>
              {def.cluster}
            </p>
          </div>
        </div>

        {/* Center workspace */}
        <div className="flex-1 flex flex-col gap-3 min-w-0">
          {/* Institutional Approval Chain */}
          <ApprovalChainBar criterionId={criterionId} />

          {/* Audit & Simulation Action Hub */}
          <div className="flex items-center justify-between bg-white border border-slate-200 rounded-lg p-2.5 shadow-xs">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-slate-800">NBA Simulation Hub:</span>
              <span className="text-[11px] text-slate-500">Tier-II GAPC Peer-Team Tools</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSuddenAuditOpen(true)}
                className="text-[11px] font-bold px-2.5 py-1 rounded bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 transition-colors shadow-xs flex items-center gap-1"
              >
                <span>🚨 24h Sudden Audit</span>
              </button>
              <button
                type="button"
                onClick={() => setOralDefenseOpen(true)}
                className="text-[11px] font-bold px-2.5 py-1 rounded bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 transition-colors shadow-xs flex items-center gap-1"
              >
                <span>🎙️ Mock Oral Defense</span>
              </button>
              <button
                type="button"
                onClick={() => setEvidenceGraphOpen(true)}
                className="text-[11px] font-bold px-2.5 py-1 rounded bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200 transition-colors shadow-xs flex items-center gap-1"
              >
                <span>🌐 Evidence Fabric</span>
              </button>
            </div>
          </div>

          {/* KPI row */}
          <div className="grid grid-cols-4 gap-3">
            {[
              { label: 'Max Marks', value: criterion.maxMarks, color: 'var(--accent)' },
              { label: 'Scored', value: criterion.scoredMarks, color: 'var(--success)' },
              { label: 'AI Score', value: criterion.aiReadinessScore, color: '#7C3AED' },
              { label: 'Gaps', value: criterion.gapCount, color: 'var(--danger)' },
            ].map((t) => (
              <div key={t.label} className="card p-3 text-center">
                <div className="text-2xl font-bold tabular-nums" style={{ color: t.color }}>
                  {t.value}
                </div>
                <div className="text-[10px] mt-0.5" style={{ color: 'var(--text-muted)' }}>
                  {t.label}
                </div>
              </div>
            ))}
          </div>

          {activeSub ? (
            <SubCriterionCard
              sub={activeSub}
              criterion={criterion}
              onOpenCalc={(type, title) => setCalcModal({ open: true, type, title })}
            />
          ) : (
            <div className="flex flex-col gap-2">
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                Select a sub-criterion from the left panel to view its checklist, narrative editor, and AI insights.
              </p>
              {def.subCriteria.map((sub) => {
                const done = Math.floor(sub.checklistItems.length * (criterion.completionPct / 100));
                const pct = Math.round((done / sub.checklistItems.length) * 100);
                const c =
                  pct >= 80 ? 'var(--success)' : pct >= 50 ? 'var(--warning)' : 'var(--danger)';
                return (
                  <button
                    key={sub.id}
                    onClick={() => setActiveSubId(sub.id)}
                    className="card p-3 text-left w-full hover:shadow-md transition-all"
                  >
                    <div className="flex items-center justify-between mb-1.5">
                      <div className="flex items-center gap-2">
                        <span className="badge badge-info">{sub.id}</span>
                        <span className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                          {sub.title}
                        </span>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
                          {sub.maxMarks} marks
                        </span>
                        <span className="text-xs font-bold tabular-nums" style={{ color: c }}>
                          {pct}%
                        </span>
                      </div>
                    </div>
                    <div className="progress-track mb-1.5">
                      <div className="progress-fill" style={{ width: `${pct}%`, backgroundColor: c }} />
                    </div>
                    <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                      {done}/{sub.checklistItems.length} items · {sub.description.slice(0, 80)}...
                    </p>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right AI panel */}
        <div className="w-60 flex-shrink-0 flex flex-col gap-3">
          <div className="card">
            <div className="card-header flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <SparklesIcon className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                <span>AI Assistant</span>
              </div>
              <span className="badge badge-success font-normal">Online</span>
            </div>
            <div className="p-3 flex flex-col gap-2">
              {[
                `${def.id} is at ${criterion.completionPct}% — ${criterion.gapCount} active gaps`,
                criterion.completionPct < 50
                  ? 'Critical: Below 50% threshold'
                  : criterion.completionPct < 80
                  ? 'At Risk: Below audit-ready threshold'
                  : 'On Track: Above 80%',
                `AI Readiness Score: ${criterion.aiReadinessScore}/100`,
              ].map((msg, i) => (
                <div
                  key={i}
                  className="p-2 rounded text-xs"
                  style={{
                    backgroundColor: 'var(--bg-row-alt)',
                    border: '1px solid var(--border)',
                    color: 'var(--text-secondary)',
                  }}
                >
                  {msg}
                </div>
              ))}
              <AIQueryBox
                compact
                placeholder={`Ask about ${def.id}…`}
                prefillPrompt={`For NBA GAPC V4.0 criterion ${def.id} "${def.title}" currently at ${criterion.completionPct}% with ${criterion.gapCount} gaps: what are the most critical actions needed to improve the score?`}
              />
            </div>
          </div>

          {/* Evidence */}
          <div className="card">
            <div className="card-header">Evidence Status</div>
            <div className="p-3 flex flex-col gap-1.5">
              {[
                { label: 'Uploaded', value: criterion.evidenceCount, color: 'var(--success)' },
                { label: 'Required', value: criterion.requiredEvidence, color: 'var(--text-primary)' },
                {
                  label: 'Missing',
                  value: Math.max(0, criterion.requiredEvidence - criterion.evidenceCount),
                  color: 'var(--danger)',
                },
              ].map((r) => (
                <div key={r.label} className="flex justify-between text-xs">
                  <span style={{ color: 'var(--text-muted)' }}>{r.label}</span>
                  <span className="font-semibold tabular-nums" style={{ color: r.color }}>
                    {r.value}
                  </span>
                </div>
              ))}
              <div className="progress-track mt-1">
                <div
                  className="progress-fill"
                  style={{
                    width: `${Math.min(100, (criterion.evidenceCount / criterion.requiredEvidence) * 100)}%`,
                    backgroundColor: 'var(--accent)',
                  }}
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Show Calculation Modal Drawer */}
      <CalculationTraceModal
        isOpen={calcModal.open}
        onClose={() => setCalcModal({ ...calcModal, open: false })}
        calculatorType={calcModal.type}
        title={calcModal.title}
      />

      {/* 24-Hour Sudden Audit Modal */}
      <SuddenAuditModal
        isOpen={suddenAuditOpen}
        onClose={() => setSuddenAuditOpen(false)}
      />

      {/* Mock Oral Defense Chamber Modal */}
      <AccessibleModal
        isOpen={oralDefenseOpen}
        onClose={() => setOralDefenseOpen(false)}
        title={`NBA Mock Oral Defense Chamber — ${criterionId}`}
        subtitle="Real-time AI cross-examination & adaptive scoring"
        maxWidthClass="max-w-5xl"
      >
        <OralDefenseChamber
          criterionId={criterionId}
          onClose={() => setOralDefenseOpen(false)}
        />
      </AccessibleModal>

      {/* Multimodal Evidence Relationship Graph Modal */}
      <AccessibleModal
        isOpen={evidenceGraphOpen}
        onClose={() => setEvidenceGraphOpen(false)}
        title="Multimodal Evidence Relationship Fabric"
        subtitle="Trace uploaded evidence proofs across NBA GAPC sub-criteria"
        maxWidthClass="max-w-5xl"
      >
        <div className="p-4">
          <EvidenceRelationshipGraph />
        </div>
      </AccessibleModal>
    </>
  );
}
