/**
 * AccreditIQ — Master Program Articulation Matrix View (SAR Table 3.3.1 / OUT-06)
 */

import React, { useEffect, useState } from 'react';
import { apiFetch, getAuthHeaders } from '@/utils/apiClient';
import { API_BASE } from '@/config/api';
import { Download, AlertTriangle, CheckCircle2 } from 'lucide-react';

interface ProgramArticulationMatrixViewProps {
  programId: string;
}

export const ProgramArticulationMatrixView: React.FC<ProgramArticulationMatrixViewProps> = ({ programId }) => {
  const [table331, setTable331] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!programId) return;
    let cancelled = false;
    setLoading(true);
    setErrorMsg(null);

    apiFetch<{ table331: any }>(`/api/academic/programs/${programId}/table-3-3-1`)
      .then((res) => {
        if (!cancelled && res.success) setTable331(res.table331);
      })
      .catch((err) => {
        if (!cancelled) setErrorMsg(err.message || 'Failed to compute Table 3.3.1');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [programId]);

  const handleExportCsv = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/academic/programs/${programId}/table-3-3-1/export`, {
        headers: getAuthHeaders(),
      });
      if (!res.ok) throw new Error('CSV export failed');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `NBA_Table_3_3_1_${table331?.program?.code || 'Program'}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err: any) {
      setErrorMsg(err.message || 'CSV export failed');
    }
  };

  if (loading) {
    return (
      <div role="status" aria-live="polite" className="p-8 text-center text-xs text-slate-600 dark:text-slate-300">
        Aggregating Master Program Articulation Matrix (Table 3.3.1)...
      </div>
    );
  }

  if (errorMsg) {
    return (
      <div role="alert" className="p-4 rounded-xl border border-rose-200 bg-rose-50 text-xs text-rose-800 dark:bg-rose-950/40 dark:border-rose-900 dark:text-rose-200">
        {errorMsg}
      </div>
    );
  }

  if (!table331) return null;

  const targetCodes: string[] = table331.targetCodes || [];
  const compliance = table331.compliance || {};

  return (
    <section className="card overflow-hidden min-w-0">
      <div className="card-header flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-blue-700 mr-2">Table 3.3.1</span>
          <span className="text-sm font-bold text-slate-900 dark:text-white">
            Master Program Articulation Matrix — {table331.program?.name || 'Program'}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="badge badge-info font-mono tabular-nums">
            Coverage: {compliance.coveragePercentage ?? 0}% ({compliance.totalMappedCourses ?? 0}/{compliance.totalCourses ?? 0} Courses)
          </span>
          <button
            type="button"
            onClick={handleExportCsv}
            className="btn-secondary inline-flex items-center gap-1.5 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Export Table 3.3.1 CSV</span>
          </button>
        </div>
      </div>

      {/* Audit Alerts */}
      <div className="p-4 border-b border-slate-200 bg-slate-50 flex flex-wrap gap-3 dark:border-slate-800 dark:bg-slate-900/60">
        {compliance.unmappedPOs?.length > 0 ? (
          <div className="flex items-center gap-2 text-xs font-semibold text-amber-800 bg-amber-100 px-3 py-1.5 rounded-lg dark:bg-amber-950/40 dark:text-amber-300">
            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Unaddressed POs: {compliance.unmappedPOs.join(', ')}</span>
          </div>
        ) : (
          <div className="flex items-center gap-2 text-xs font-semibold text-emerald-800 bg-emerald-100 px-3 py-1.5 rounded-lg dark:bg-emerald-950/40 dark:text-emerald-300">
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>All 12 Program Outcomes Covered Across Curriculum</span>
          </div>
        )}
      </div>

      <div className="overflow-x-auto min-w-0">
        <table className="inst-table min-w-full">
          <caption className="sr-only">Master Program Articulation Matrix Table 3.3.1</caption>
          <thead>
            <tr>
              <th scope="col" className="sticky left-0 z-10 bg-slate-100 dark:bg-slate-800">Course</th>
              <th scope="col">Sem</th>
              {targetCodes.map((code) => (
                <th scope="col" key={code} className="text-center font-mono">
                  {code}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {(table331.courses || []).map((course: any) => (
              <tr key={course.courseId}>
                <td className="sticky left-0 z-10 bg-white dark:bg-slate-900 font-medium">
                  <span className="font-mono font-bold text-blue-700 mr-1.5">{course.code}</span>
                  <span>{course.title}</span>
                </td>
                <td className="font-mono tabular-nums text-center">{course.semester}</td>
                {targetCodes.map((code) => {
                  const val = course.mappings?.[code];
                  return (
                    <td key={code} className="text-center font-mono tabular-nums">
                      {val !== null && val !== undefined ? val.toFixed(2) : '–'}
                    </td>
                  );
                })}
              </tr>
            ))}
            {/* Program Average Row */}
            <tr className="bg-blue-50 font-bold dark:bg-blue-950/30">
              <td className="sticky left-0 z-10 bg-blue-50 dark:bg-blue-950/40">Program Average (Table 3.3.1)</td>
              <td className="text-center">—</td>
              {targetCodes.map((code) => {
                const avg = table331.programAverages?.[code];
                return (
                  <td key={code} className="text-center font-mono tabular-nums text-blue-800 dark:text-blue-200">
                    {avg !== null && avg !== undefined ? avg.toFixed(2) : '–'}
                  </td>
                );
              })}
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  );
};

export default ProgramArticulationMatrixView;
