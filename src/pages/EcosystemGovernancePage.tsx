import React, { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import AnimatedTabs from '@/components/ui/AnimatedTabs';
import { apiFetch } from '@/utils/apiClient';
import {
  ChartBarIcon,
  CheckCircleIcon,
  LockIcon,
  SparklesIcon,
  WarningIcon,
} from '@/components/ui/Icon';

interface FrameworkPack {
  pack_id: string;
  framework: string;
  variant: string;
  version: string;
  total_marks: number;
  institution_type?: string;
  criteria: Array<{ id: string; number: number; title: string; max_marks: number; subcriteria: any[] }>;
}

interface PolicyUpdateItem {
  id?: string;
  source_name: string;
  source_url?: string;
  title: string;
  summary: string;
  affected_criteria: string[];
  content_hash: string;
  pack_diff?: { severity?: string; recommendedActions?: string[] };
  status: 'NEW' | 'REVIEWED' | 'APPLIED';
  detected_at?: string;
}

interface PeerMetricBand {
  sampleCount: number;
  p25: number;
  median: number;
  p75: number;
  p90: number;
  dpMean: number;
}

interface PeerBenchmarkResponse {
  available: boolean;
  reason?: string;
  message?: string;
  cohortSize: number;
  minimumRequiredK: number;
  epsilon: number;
  aggregationScope?: string;
  metrics?: {
    sarScore?: PeerMetricBand;
    coPoAttainmentPct?: PeerMetricBand;
    placementRatePct?: PeerMetricBand;
    sfrRatio?: PeerMetricBand;
  };
}

export default function EcosystemGovernancePage() {
  const shouldReduceMotion = useReducedMotion();
  const [activeTab, setActiveTab] = useState<'frameworks' | 'policy' | 'benchmarks'>('frameworks');

  // Framework Packs State
  const [packs, setPacks] = useState<FrameworkPack[]>([]);
  const [sourcePackId, setSourcePackId] = useState('nba_gapc_v4_tier2_ug');
  const [targetPackId, setTargetPackId] = useState('naac_ssr_affiliated');
  const [packDiff, setPackDiff] = useState<any | null>(null);
  const [diffLoading, setDiffLoading] = useState(false);

  // Policy Watcher State
  const [policyUpdates, setPolicyUpdates] = useState<PolicyUpdateItem[]>([]);
  const [scanningFeeds, setScanningFeeds] = useState(false);
  const [scanSummary, setScanSummary] = useState<string | null>(null);
  const [manualTitle, setManualTitle] = useState('');
  const [manualSummary, setManualSummary] = useState('');

  // Differential Privacy Benchmarking State
  const [epsilon, setEpsilon] = useState(1.0);
  const [benchmarkData, setBenchmarkData] = useState<PeerBenchmarkResponse | null>(null);
  const [benchmarkLoading, setBenchmarkLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadAll = async () => {
    setError(null);
    try {
      const [packRes, polRes] = await Promise.all([
        apiFetch('/api/org/packs'),
        apiFetch('/api/org/policy-updates'),
      ]);
      setPacks(packRes.data || []);
      setPolicyUpdates(polRes.data || []);
    } catch (err: any) {
      setError(err.message || 'Unable to load ecosystem governance data.');
    }
  };

  const loadBenchmarks = async (eps = epsilon) => {
    setBenchmarkLoading(true);
    try {
      const res = await apiFetch(`/api/exec/peer-benchmarks?epsilon=${eps}`);
      setBenchmarkData(res.data || null);
    } catch (err: any) {
      setError(err.message || 'Failed to compute differentially private peer benchmarks.');
    } finally {
      setBenchmarkLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
    loadBenchmarks(epsilon);
  }, []);

  const handleRunDiff = async () => {
    setDiffLoading(true);
    setError(null);
    try {
      const res = await apiFetch('/api/org/packs/diff', {
        method: 'POST',
        body: JSON.stringify({ sourcePackId, targetPackId }),
      });
      setPackDiff(res.data);
    } catch (err: any) {
      setError(err.message || 'Pack diff failed.');
    } finally {
      setDiffLoading(false);
    }
  };

  const handleScanPolicyFeeds = async () => {
    setScanningFeeds(true);
    setScanSummary(null);
    setError(null);
    try {
      const res = await apiFetch('/api/org/policy-updates/scan', {
        method: 'POST',
        body: JSON.stringify({ persist: true }),
      });
      const d = res.data || {};
      setScanSummary(
        `Scanned ${d.scannedFeeds ?? 0} regulatory sources · Discovered ${d.discoveredCount ?? 0} notices (${d.feedErrors?.length ?? 0} unreachable offline).`,
      );
      const listRes = await apiFetch('/api/org/policy-updates');
      setPolicyUpdates(listRes.data || []);
    } catch (err: any) {
      setError(err.message || 'Policy feed scan failed.');
    } finally {
      setScanningFeeds(false);
    }
  };

  const handleAnalyzeManualCircular = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualTitle.trim()) return;
    setError(null);
    try {
      await apiFetch('/api/org/policy-updates/analyze', {
        method: 'POST',
        body: JSON.stringify({
          title: manualTitle.trim(),
          summary: manualSummary.trim(),
          sourceName: 'Coordinator Advisory Input',
          persist: true,
        }),
      });
      setManualTitle('');
      setManualSummary('');
      const listRes = await apiFetch('/api/org/policy-updates');
      setPolicyUpdates(listRes.data || []);
    } catch (err: any) {
      setError(err.message || 'Failed to classify circular.');
    }
  };

  const handlePolicyStatusChange = async (id: string, status: 'NEW' | 'REVIEWED' | 'APPLIED') => {
    try {
      await apiFetch(`/api/org/policy-updates/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      setPolicyUpdates((prev) => prev.map((u) => (u.id === id ? { ...u, status } : u)));
    } catch (err: any) {
      setError(err.message || 'Failed to update status.');
    }
  };

  const benchmarkRows = benchmarkData?.available && benchmarkData.metrics
    ? [
        { key: 'sarScore', label: 'SAR Readiness Score (Max 1000)', band: benchmarkData.metrics.sarScore },
        { key: 'coPoAttainmentPct', label: 'CO-PO Attainment (%)', band: benchmarkData.metrics.coPoAttainmentPct },
        { key: 'placementRatePct', label: 'Placement & Higher Studies (%)', band: benchmarkData.metrics.placementRatePct },
        { key: 'sfrRatio', label: 'Student-Faculty Ratio (X:1)', band: benchmarkData.metrics.sfrRatio },
      ].filter((r) => Boolean(r.band))
    : [];

  return (
    <motion.section
      initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className="space-y-5"
    >
      {/* Top Bento Summary Strip */}
      <div className="bento-grid-12">
        <div className="col-span-12 md:col-span-4 bento-subgrid-card card p-4 min-w-0">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Active Rulebooks
          </div>
          <div className="mt-1 text-2xl font-bold tabular-nums text-[var(--text-primary)]">{packs.length}</div>
          <div className="mt-1 text-xs text-[var(--text-secondary)]">
            NBA GAPC V4.0, NAAC SSR, NIRF 2026 &amp; ABET EAC Zod-validated packs
          </div>
        </div>

        <div className="col-span-12 md:col-span-4 bento-subgrid-card card p-4 min-w-0">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Regulatory Policy Advisories
          </div>
          <div className="mt-1 text-2xl font-bold tabular-nums text-[var(--text-primary)]">{policyUpdates.length}</div>
          <div className="mt-1 text-xs text-[var(--text-secondary)]">
            SHA-256 deduplicated circular classifications mapped to C1–C10
          </div>
        </div>

        <div className="col-span-12 md:col-span-4 bento-subgrid-card card p-4 min-w-0">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            DP Privacy Guard (k-Anonymity)
          </div>
          <div className="mt-1 text-2xl font-bold tabular-nums text-[var(--text-primary)]">
            {benchmarkData?.available ? `k=${benchmarkData.cohortSize} · ε=${benchmarkData.epsilon}` : 'Fail-Closed'}
          </div>
          <div className="mt-1 text-xs text-[var(--text-secondary)]">
            {benchmarkData?.available
              ? `Scope: ${benchmarkData.aggregationScope}`
              : `Requires ≥ ${benchmarkData?.minimumRequiredK ?? 3} cohorts (Zero fabricated data)`}
          </div>
        </div>
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-700 dark:text-rose-300">
          {error}
        </div>
      )}

      <AnimatedTabs
        activeTab={activeTab}
        onChange={setActiveTab}
        ariaLabel="Phase 4 ecosystem governance modules"
        layoutNamespace="ecosystem-governance-tabs"
        tabs={[
          { id: 'frameworks', label: 'Multi-Framework Pack Registry', badge: packs.length },
          { id: 'policy', label: 'Automated Policy Watcher', badge: policyUpdates.length },
          { id: 'benchmarks', label: 'DP Peer Benchmarking' },
        ]}
      />

      {/* TAB 1: Multi-Framework Registry & Diff Viewer */}
      {activeTab === 'frameworks' && (
        <div className="bento-grid-12">
          <div className="col-span-12 lg:col-span-7 bento-container space-y-3 min-w-0">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {packs.map((pack) => (
                <article key={`${pack.pack_id}@${pack.version}`} className="card p-4 space-y-2 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="badge badge-info text-[10px] font-mono">{pack.framework}</span>
                    <span className="text-[11px] font-mono text-[var(--text-muted)] tabular-nums">
                      v{pack.version} · {pack.total_marks} pts
                    </span>
                  </div>
                  <h3 className="font-bold text-sm text-[var(--text-primary)]">{pack.variant}</h3>
                  <p className="text-[11px] text-[var(--text-secondary)]">
                    {pack.criteria.length} structured criteria · Pack ID <code className="font-mono">{pack.pack_id}</code>
                  </p>
                </article>
              ))}
            </div>
          </div>

          <div className="col-span-12 lg:col-span-5 bento-subgrid-card card p-5 space-y-4 min-w-0">
            <div>
              <h3 className="text-sm font-bold text-[var(--text-primary)]">Cross-Framework Schema Diff</h3>
              <p className="text-xs text-[var(--text-secondary)] mt-1">
                Compare criterion count, mark weightage shifts, and unmatched compliance rubrics between accreditation standards.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="diff-source-pack" className="block text-xs font-semibold mb-1">Source Pack</label>
                <select
                  id="diff-source-pack"
                  value={sourcePackId}
                  onChange={(e) => setSourcePackId(e.target.value)}
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs"
                >
                  {packs.map((p) => (
                    <option key={p.pack_id} value={p.pack_id}>
                      {p.framework} — {p.pack_id}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="diff-target-pack" className="block text-xs font-semibold mb-1">Target Pack</label>
                <select
                  id="diff-target-pack"
                  value={targetPackId}
                  onChange={(e) => setTargetPackId(e.target.value)}
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs"
                >
                  {packs.map((p) => (
                    <option key={p.pack_id} value={p.pack_id}>
                      {p.framework} — {p.pack_id}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <button
              type="button"
              onClick={handleRunDiff}
              disabled={diffLoading}
              className="btn btn-primary text-xs w-full justify-center"
            >
              {diffLoading ? 'Computing Structural Diff…' : 'Compare Framework Weightages'}
            </button>

            {packDiff && (
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-xs space-y-2">
                <div className="font-semibold flex items-center justify-between">
                  <span>{packDiff.sourceFramework} → {packDiff.targetFramework}</span>
                  <span className="font-mono tabular-nums">
                    Δ Total Marks: {packDiff.totalMarkDelta > 0 ? `+${packDiff.totalMarkDelta}` : packDiff.totalMarkDelta}
                  </span>
                </div>
                <div className="text-[11px] text-[var(--text-secondary)]">
                  Changed Criteria: {packDiff.changedCriteria?.length ?? 0} · Added: {packDiff.addedCriteria?.length ?? 0} · Removed: {packDiff.removedCriteria?.length ?? 0}
                </div>
                <ul className="space-y-1 max-h-40 overflow-y-auto">
                  {(packDiff.changedCriteria || []).map((c: any) => (
                    <li key={c.id} className="flex justify-between gap-2 border-t border-[var(--border-subtle)] pt-1">
                      <span className="truncate font-medium">{c.id}: {c.targetTitle}</span>
                      <span className="font-mono tabular-nums shrink-0">
                        {c.sourceMarks}→{c.targetMarks}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: Automated Regulatory Policy Watcher */}
      {activeTab === 'policy' && (
        <div className="bento-grid-12">
          <div className="col-span-12 lg:col-span-5 card p-5 space-y-4 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold">Regulatory Feed Scanner</h3>
              <button
                type="button"
                onClick={handleScanPolicyFeeds}
                disabled={scanningFeeds}
                className="btn btn-primary text-xs inline-flex items-center gap-1"
              >
                <SparklesIcon className="w-3.5 h-3.5" />
                {scanningFeeds ? 'Scanning Feeds…' : 'Scan NBA / NAAC / NIRF'}
              </button>
            </div>
            {scanSummary && (
              <div role="status" className="rounded-lg border border-blue-500/30 bg-blue-500/10 p-2.5 text-xs text-blue-700 dark:text-blue-300">
                {scanSummary}
              </div>
            )}
            <form onSubmit={handleAnalyzeManualCircular} className="space-y-3 border-t border-[var(--border-subtle)] pt-3">
              <div className="text-xs font-semibold">Classify Circular / Notification Text</div>
              <div>
                <label htmlFor="policy-title-input" className="block text-[11px] font-medium mb-1">Circular Title *</label>
                <input
                  id="policy-title-input"
                  required
                  value={manualTitle}
                  onChange={(e) => setManualTitle(e.target.value)}
                  placeholder="e.g., Updated NBA SFR & Cadre Norms for Tier-II UG"
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs"
                />
              </div>
              <div>
                <label htmlFor="policy-summary-input" className="block text-[11px] font-medium mb-1">Directive Summary</label>
                <textarea
                  id="policy-summary-input"
                  rows={3}
                  value={manualSummary}
                  onChange={(e) => setManualSummary(e.target.value)}
                  placeholder="Paste regulatory clause affecting CO-PO attainment, FSR, or CQI…"
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs"
                />
              </div>
              <button type="submit" className="btn btn-secondary text-xs w-full justify-center">
                Analyze Impact &amp; Log Update
              </button>
            </form>
          </div>

          <div className="col-span-12 lg:col-span-7 card p-5 space-y-3 min-w-0">
            <h3 className="text-sm font-bold">Tracked Circulars &amp; Criterion Impact ({policyUpdates.length})</h3>
            {policyUpdates.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)] py-8 text-center">
                No regulatory circulars classified yet. Run a live feed scan or paste an institutional notification.
              </p>
            ) : (
              <div className="space-y-3 max-h-[420px] overflow-y-auto pr-1">
                {policyUpdates.map((item) => (
                  <article key={item.content_hash} className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="badge badge-info text-[10px]">{item.source_name}</span>
                      <div className="flex items-center gap-1.5">
                        {(item.affected_criteria || []).map((c) => (
                          <span key={c} className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-mono font-semibold text-amber-700 dark:text-amber-300">
                            {c}
                          </span>
                        ))}
                        {item.id && (
                          <select
                            aria-label={`Status for ${item.title}`}
                            value={item.status}
                            onChange={(e) => handlePolicyStatusChange(item.id!, e.target.value as any)}
                            className="rounded border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-1.5 py-0.5 text-[10px]"
                          >
                            <option value="NEW">NEW</option>
                            <option value="REVIEWED">REVIEWED</option>
                            <option value="APPLIED">APPLIED</option>
                          </select>
                        )}
                      </div>
                    </div>
                    <h4 className="font-semibold text-xs text-[var(--text-primary)]">{item.title}</h4>
                    <p className="text-[11px] text-[var(--text-secondary)]">{item.summary}</p>
                    {item.pack_diff?.recommendedActions && (
                      <ul className="text-[11px] text-[var(--text-muted)] list-disc list-inside">
                        {item.pack_diff.recommendedActions.map((act, i) => (
                          <li key={i}>{act}</li>
                        ))}
                      </ul>
                    )}
                  </article>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: Differential Privacy Peer Benchmarking */}
      {activeTab === 'benchmarks' && (
        <div className="card p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold flex items-center gap-2">
                <LockIcon className="w-4 h-4 text-[var(--accent-primary)]" />
                Differentially Private Consortium Peer Benchmarking (Laplace Mechanism)
              </h3>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                Strict k-anonymity guard (minimum k = 3 cohorts) with calibrated Laplace noise at privacy budget ε.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <label htmlFor="dp-epsilon-select" className="text-xs font-semibold">Privacy Budget ε:</label>
              <select
                id="dp-epsilon-select"
                value={epsilon}
                onChange={(e) => {
                  const next = Number(e.target.value);
                  setEpsilon(next);
                  loadBenchmarks(next);
                }}
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1 text-xs font-mono"
              >
                <option value={0.5}>ε = 0.5 (Strict Privacy)</option>
                <option value={1.0}>ε = 1.0 (Balanced)</option>
                <option value={2.0}>ε = 2.0 (High Utility)</option>
              </select>
            </div>
          </div>

          {benchmarkLoading ? (
            <div className="py-8 text-center text-xs text-[var(--text-muted)]">
              Computing Laplace DP cohort percentile bands…
            </div>
          ) : !benchmarkData?.available ? (
            <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-6 flex items-start gap-3">
              <WarningIcon className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <div className="text-sm font-bold text-amber-800 dark:text-amber-200">
                  Peer Benchmark Release Blocked ({benchmarkData?.reason || 'INSUFFICIENT_COHORT_SIZE_FOR_PRIVACY'})
                </div>
                <p className="text-xs text-[var(--text-secondary)]">
                  {benchmarkData?.message ||
                    'Fewer than 3 institutional cohorts have snapshots available. AccreditIQ strictly refuses to fabricate synthetic peer curves.'}
                </p>
              </div>
            </div>
          ) : (
            <div className="bento-grid-12">
              <div className="col-span-12 lg:col-span-7 min-w-0 h-72 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={benchmarkRows.map((r) => ({
                      metric: r.label.split('(')[0].trim(),
                      P25: r.band!.p25,
                      Median: r.band!.median,
                      P75: r.band!.p75,
                    }))}
                  >
                    <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                    <XAxis dataKey="metric" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar dataKey="P25" fill="#94a3b8" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="Median" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="P75" fill="#10b981" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <div className="col-span-12 lg:col-span-5 min-w-0 overflow-x-auto rounded-xl border border-[var(--border-subtle)]">
                <table className="inst-table">
                  <caption className="sr-only">Differentially private percentile distribution</caption>
                  <thead>
                    <tr>
                      <th>Metric</th>
                      <th>P25</th>
                      <th>Median</th>
                      <th>P75</th>
                      <th>DP Mean</th>
                    </tr>
                  </thead>
                  <tbody>
                    {benchmarkRows.map((r) => (
                      <tr key={r.key}>
                        <td className="text-xs font-semibold">{r.label}</td>
                        <td className="font-mono text-xs tabular-nums">{r.band!.p25.toFixed(1)}</td>
                        <td className="font-mono text-xs tabular-nums font-bold">{r.band!.median.toFixed(1)}</td>
                        <td className="font-mono text-xs tabular-nums">{r.band!.p75.toFixed(1)}</td>
                        <td className="font-mono text-xs tabular-nums">{r.band!.dpMean.toFixed(1)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div className="px-3 py-2 text-[11px] text-[var(--text-muted)] border-t border-[var(--border-subtle)] flex items-center gap-1.5">
                  <CheckCircleIcon className="w-3.5 h-3.5 text-emerald-500" />
                  <span>
                    k = {benchmarkData.cohortSize} cohorts · ε = {benchmarkData.epsilon} · Scope: {benchmarkData.aggregationScope}
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </motion.section>
  );
}
