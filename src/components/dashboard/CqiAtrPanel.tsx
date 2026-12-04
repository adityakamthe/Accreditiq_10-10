/**
 * AccreditIQ — Continuous Quality Improvement (CQI) & Action Taken Report (ATR) Workspace
 *
 * Uses Bento KPI header + DataTable + Accessible Modals for raising, closing,
 * and importing Visiting Team deficiency reports into tracked CQI ATRs.
 */

import React, { useEffect, useState, useId } from 'react';
import { useSelector } from 'react-redux';
import { selectDepartment } from '@/store/uiSlice';
import { apiFetch } from '@/utils/apiClient';
import AccessibleModal from '@/components/ui/AccessibleModal';
import { Plus, CheckCircle2, FileWarning } from 'lucide-react';

interface AtrRecord {
  id: string;
  department_code: string;
  academic_year: string;
  criterion_id: string;
  target_code: string;
  observed_attainment: string | number;
  target_benchmark: string | number;
  gap_percentage: string | number;
  root_cause: string;
  corrective_action: string;
  custodian_name: string;
  status: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED' | 'CLOSED';
  measured_next_cycle_attainment?: string | number | null;
  delta_improvement?: string | number | null;
}

export const CqiAtrPanel: React.FC = () => {
  const currentDept = useSelector(selectDepartment);
  const deptCode = currentDept === 'ENTC' ? 'ENTC' : currentDept === 'CE' ? 'CE' : 'EE';

  const [atrs, setAtrs] = useState<AtrRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [bannerMsg, setBannerMsg] = useState<string | null>(null);

  // Raise ATR Modal State
  const [createOpen, setCreateOpen] = useState(false);
  const [targetCode, setTargetCode] = useState('CO3.2');
  const [observed, setObserved] = useState('48');
  const [benchmark, setBenchmark] = useState('60');
  const [rootCause, setRootCause] = useState('');
  const [correctiveAction, setCorrectiveAction] = useState('');
  const [custodianName, setCustodianName] = useState('');

  // Close ATR Modal State
  const [closingAtr, setClosingAtr] = useState<AtrRecord | null>(null);
  const [nextCycleVal, setNextCycleVal] = useState('68');

  // Deficiency Parser Modal State
  const [parserOpen, setParserOpen] = useState(false);
  const [reportText, setReportText] = useState('');

  const targetId = useId();
  const obsId = useId();
  const benchId = useId();
  const rcId = useId();
  const caId = useId();
  const custId = useId();
  const nextValId = useId();
  const defTextId = useId();

  const fetchAtrs = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const qs = statusFilter !== 'ALL' ? `?status=${statusFilter}` : '';
      const res = await apiFetch<{ data: AtrRecord[] }>(`/api/cqi/atrs${qs}`);
      setAtrs(res.data || []);
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to load ATR records');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAtrs();
  }, [statusFilter]);

  const handleCreateAtr = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    try {
      const res = await apiFetch('/api/cqi/atrs', {
        method: 'POST',
        body: JSON.stringify({
          departmentCode: deptCode,
          academicYear: '2024-25',
          targetCode,
          observedAttainment: Number(observed),
          targetBenchmark: Number(benchmark),
          rootCause,
          correctiveAction,
          custodianName,
        }),
      });
      setBannerMsg(res.message || 'Action Taken Report created.');
      setCreateOpen(false);
      setRootCause('');
      setCorrectiveAction('');
      fetchAtrs();
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to create ATR');
    }
  };

  const handleCloseAtr = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!closingAtr) return;
    setErrorMsg(null);
    try {
      const res = await apiFetch(`/api/cqi/atrs/${closingAtr.id}/close`, {
        method: 'PUT',
        body: JSON.stringify({
          nextCycleAttainment: Number(nextCycleVal),
        }),
      });
      setBannerMsg(res.message || 'ATR closed with delta verification.');
      setClosingAtr(null);
      fetchAtrs();
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to close ATR');
    }
  };

  const handleParseDeficiencies = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    try {
      const res = await apiFetch('/api/cqi/parse-audit-report', {
        method: 'POST',
        body: JSON.stringify({ reportText, programCode: deptCode }),
      });
      setBannerMsg(res.message || 'Parsed audit deficiencies into CQI ATRs.');
      setParserOpen(false);
      setReportText('');
      fetchAtrs();
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to parse report');
    }
  };

  const openCount = atrs.filter((a) => a.status === 'OPEN' || a.status === 'IN_PROGRESS').length;
  const closedCount = atrs.filter((a) => a.status === 'CLOSED' || a.status === 'RESOLVED').length;
  const closedWithDelta = atrs.filter((a) => a.delta_improvement !== null && a.delta_improvement !== undefined);
  const avgDelta =
    closedWithDelta.length > 0
      ? (closedWithDelta.reduce((acc, a) => acc + Number(a.delta_improvement), 0) / closedWithDelta.length).toFixed(1)
      : '0.0';

  return (
    <div className="space-y-6 min-w-0">
      {/* Bento KPI Header */}
      <div className="bento-grid-12">
        <div className="col-span-12 sm:col-span-4 card p-4 min-w-0">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Total Tracked ATRs</span>
          <p className="mt-1 text-2xl font-black font-mono tabular-nums text-slate-900 dark:text-white">{atrs.length}</p>
        </div>
        <div className="col-span-12 sm:col-span-4 card p-4 min-w-0">
          <span className="text-xs font-bold uppercase tracking-wider text-amber-700">Open Deficits</span>
          <p className="mt-1 text-2xl font-black font-mono tabular-nums text-amber-700">{openCount}</p>
        </div>
        <div className="col-span-12 sm:col-span-4 card p-4 min-w-0">
          <span className="text-xs font-bold uppercase tracking-wider text-emerald-700">
            Closed ({closedCount}) · Mean Improvement
          </span>
          <p className="mt-1 text-2xl font-black font-mono tabular-nums text-emerald-700">+{avgDelta}%</p>
        </div>
      </div>

      {/* Action Toolbar */}
      <div className="card p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="atr-status-filter" className="sr-only">Filter ATR status</label>
          <select
            id="atr-status-filter"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold"
          >
            <option value="ALL">All Statuses</option>
            <option value="OPEN">Open</option>
            <option value="IN_PROGRESS">In Progress</option>
            <option value="CLOSED">Closed</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setParserOpen(true)}
            className="btn-secondary inline-flex items-center gap-1.5 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            <FileWarning className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Import Visiting Team Deficiencies</span>
          </button>
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="btn-primary inline-flex items-center gap-1.5 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Raise New ATR</span>
          </button>
        </div>
      </div>

      {bannerMsg && (
        <div role="status" aria-live="polite" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-semibold text-emerald-800">
          {bannerMsg}
        </div>
      )}
      {errorMsg && (
        <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-semibold text-rose-800">
          {errorMsg}
        </div>
      )}

      {/* ATR Ledger Table */}
      <section className="card overflow-hidden min-w-0">
        <div className="card-header">Criterion 7 — Action Taken Reports (Closed-Loop CQI)</div>
        {loading ? (
          <div className="p-8 text-center text-xs text-slate-500">Loading CQI records...</div>
        ) : atrs.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            No Action Taken Reports recorded yet. Raise an ATR or parse a visiting audit exit report.
          </div>
        ) : (
          <div className="overflow-x-auto min-w-0">
            <table className="inst-table min-w-full">
              <caption className="sr-only">Action Taken Reports Ledger</caption>
              <thead>
                <tr>
                  <th scope="col">Target</th>
                  <th scope="col">Gap</th>
                  <th scope="col">Root Cause &amp; Action</th>
                  <th scope="col">Custodian</th>
                  <th scope="col">Status</th>
                  <th scope="col">Delta</th>
                  <th scope="col">Action</th>
                </tr>
              </thead>
              <tbody>
                {atrs.map((atr) => (
                  <tr key={atr.id}>
                    <td className="font-mono font-bold text-blue-700">{atr.target_code}</td>
                    <td className="font-mono tabular-nums">{atr.gap_percentage}%</td>
                    <td className="max-w-md">
                      <p className="font-semibold text-slate-900 dark:text-white">{atr.root_cause}</p>
                      <p className="text-xs text-slate-600 dark:text-slate-400">{atr.corrective_action}</p>
                    </td>
                    <td>{atr.custodian_name}</td>
                    <td>
                      <span className={`badge ${atr.status === 'CLOSED' ? 'badge-success' : 'badge-warning'}`}>
                        {atr.status}
                      </span>
                    </td>
                    <td className="font-mono tabular-nums">
                      {atr.delta_improvement !== null && atr.delta_improvement !== undefined
                        ? `+${atr.delta_improvement}%`
                        : '—'}
                    </td>
                    <td>
                      {atr.status !== 'CLOSED' ? (
                        <button
                          type="button"
                          onClick={() => setClosingAtr(atr)}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
                        >
                          <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                          <span>Verify &amp; Close</span>
                        </button>
                      ) : (
                        <span className="text-xs text-emerald-700 font-semibold">Verified</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Raise ATR Modal */}
      <AccessibleModal isOpen={createOpen} onClose={() => setCreateOpen(false)} title="Raise Action Taken Report (ATR)" maxWidthClass="max-w-xl">
        <form onSubmit={handleCreateAtr} className="p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor={targetId} className="block text-xs font-bold mb-1">Outcome / Code</label>
              <input id={targetId} value={targetCode} onChange={(e) => setTargetCode(e.target.value)} className="w-full p-2 text-xs rounded border border-slate-300" required />
            </div>
            <div>
              <label htmlFor={obsId} className="block text-xs font-bold mb-1">Observed (%)</label>
              <input id={obsId} type="number" value={observed} onChange={(e) => setObserved(e.target.value)} className="w-full p-2 text-xs rounded border border-slate-300 font-mono tabular-nums" required />
            </div>
            <div>
              <label htmlFor={benchId} className="block text-xs font-bold mb-1">Benchmark (%)</label>
              <input id={benchId} type="number" value={benchmark} onChange={(e) => setBenchmark(e.target.value)} className="w-full p-2 text-xs rounded border border-slate-300 font-mono tabular-nums" required />
            </div>
          </div>
          <div>
            <label htmlFor={rcId} className="block text-xs font-bold mb-1">Root Cause Diagnosis</label>
            <textarea id={rcId} rows={2} value={rootCause} onChange={(e) => setRootCause(e.target.value)} className="w-full p-2 text-xs rounded border border-slate-300" required />
          </div>
          <div>
            <label htmlFor={caId} className="block text-xs font-bold mb-1">Corrective Intervention</label>
            <textarea id={caId} rows={2} value={correctiveAction} onChange={(e) => setCorrectiveAction(e.target.value)} className="w-full p-2 text-xs rounded border border-slate-300" required />
          </div>
          <div>
            <label htmlFor={custId} className="block text-xs font-bold mb-1">Assigned Faculty Custodian</label>
            <input id={custId} value={custodianName} onChange={(e) => setCustodianName(e.target.value)} className="w-full p-2 text-xs rounded border border-slate-300" required />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setCreateOpen(false)} className="btn-secondary text-xs">Cancel</button>
            <button type="submit" className="btn-primary text-xs">Create ATR</button>
          </div>
        </form>
      </AccessibleModal>

      {/* Close ATR Modal */}
      <AccessibleModal isOpen={!!closingAtr} onClose={() => setClosingAtr(null)} title="Verify Closure & Re-Measurement" maxWidthClass="max-w-md">
        <form onSubmit={handleCloseAtr} className="p-6 space-y-4">
          <p className="text-xs text-slate-600 dark:text-slate-300">
            Closing ATR for <strong>{closingAtr?.target_code}</strong> (Observed baseline: {closingAtr?.observed_attainment}%).
          </p>
          <div>
            <label htmlFor={nextValId} className="block text-xs font-bold mb-1">Measured Next-Cycle Attainment (%)</label>
            <input id={nextValId} type="number" step="0.1" value={nextCycleVal} onChange={(e) => setNextCycleVal(e.target.value)} className="w-full p-2 text-xs rounded border border-slate-300 font-mono tabular-nums" required />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setClosingAtr(null)} className="btn-secondary text-xs">Cancel</button>
            <button type="submit" className="btn-primary text-xs">Record Delta &amp; Close</button>
          </div>
        </form>
      </AccessibleModal>

      {/* Deficiency Parser Modal */}
      <AccessibleModal isOpen={parserOpen} onClose={() => setParserOpen(false)} title="Parse Visiting Team Deficiency Report" maxWidthClass="max-w-xl">
        <form onSubmit={handleParseDeficiencies} className="p-6 space-y-4">
          <div>
            <label htmlFor={defTextId} className="block text-xs font-bold mb-1">Paste Exit Report Observations (Deficiencies / Weaknesses / Concerns)</label>
            <textarea
              id={defTextId}
              rows={5}
              value={reportText}
              onChange={(e) => setReportText(e.target.value)}
              placeholder="Deficiency 1: Faculty cadre ratio in Associate Professor band is short by 1..."
              className="w-full p-2 text-xs rounded border border-slate-300"
              required
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setParserOpen(false)} className="btn-secondary text-xs">Cancel</button>
            <button type="submit" className="btn-primary text-xs">Convert to Tracked ATRs</button>
          </div>
        </form>
      </AccessibleModal>
    </div>
  );
};

export default CqiAtrPanel;
