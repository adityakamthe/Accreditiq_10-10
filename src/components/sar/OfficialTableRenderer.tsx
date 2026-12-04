import React, { useState, useEffect } from 'react';
import { apiFetch } from '@/utils/apiClient';
import { Download } from 'lucide-react';

interface OfficialTableProps {
  criterionId: string;
}

interface TableColumn {
  key: string;
  header: string;
}

interface TableDefinition {
  tableNumber: string;
  title: string;
  criterion: string;
  columns: TableColumn[];
  rows: Record<string, any>[];
  awardedMarks?: number;
  maxMarks?: number;
  dataSource?: string;
}

export const OfficialTableRenderer: React.FC<OfficialTableProps> = ({ criterionId }) => {
  const [tables, setTables] = useState<TableDefinition[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!criterionId) return;
    let cancelled = false;
    setLoading(true);
    setError(null);

    apiFetch<{ tables: TableDefinition[] }>(`/api/academic/criteria/${criterionId}/official-tables`)
      .then((res) => {
        if (!cancelled) {
          setTables(Array.isArray(res.tables) ? res.tables : []);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err.message || 'Failed to fetch official tables');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [criterionId]);

  const exportCsv = (tbl: TableDefinition) => {
    const headerRow = tbl.columns.map((c) => `"${c.header.replace(/"/g, '""')}"`).join(',');
    const bodyRows = tbl.rows.map((row) =>
      tbl.columns
        .map((c) => `"${String(row[c.key] ?? '-').replace(/"/g, '""')}"`)
        .join(',')
    );
    const csv = [headerRow, ...bodyRows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${tbl.tableNumber.replace(/\s+/g, '_')}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  if (loading) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="p-6 text-center text-slate-600 bg-slate-50 rounded-xl border border-slate-200 dark:bg-slate-900 dark:border-slate-800 dark:text-slate-300"
      >
        <span className="inline-block animate-spin rounded-full h-5 w-5 border-2 border-blue-600 border-t-transparent mr-2 align-middle" aria-hidden="true" />
        <span className="text-sm font-medium">Auto-populating official NBA GAPC tables...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div role="alert" className="p-4 bg-rose-50 border border-rose-200 text-rose-800 text-sm rounded-xl dark:bg-rose-950/40 dark:border-rose-900 dark:text-rose-200">
        <strong>Error loading NBA tables:</strong> {error}
      </div>
    );
  }

  if (tables.length === 0) {
    return (
      <div className="p-6 bg-slate-50 border border-slate-200 text-slate-600 text-sm rounded-xl text-center dark:bg-slate-900 dark:border-slate-800 dark:text-slate-400">
        No official tabular template configured for Criterion {criterionId}.
      </div>
    );
  }

  return (
    <div className="space-y-6 min-w-0">
      {tables.map((tbl) => (
        <section
          key={tbl.tableNumber}
          className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden min-w-0 dark:bg-slate-900 dark:border-slate-800"
        >
          <div className="bg-slate-50 border-b border-slate-200 px-4 py-3 flex flex-wrap items-center justify-between gap-3 dark:bg-slate-800/60 dark:border-slate-700">
            <div className="min-w-0">
              <span className="text-xs font-bold uppercase tracking-wider text-blue-700 mr-2 dark:text-blue-400">
                {tbl.tableNumber}
              </span>
              <h4 className="text-sm font-bold text-slate-900 inline dark:text-white">{tbl.title}</h4>
              {tbl.dataSource && (
                <span className="ml-2 inline-flex items-center rounded-full bg-slate-200/80 px-2 py-0.5 text-xs font-medium text-slate-700 dark:bg-slate-700 dark:text-slate-200">
                  {tbl.dataSource === 'LIVE_DB_PROGRAM' || tbl.dataSource === 'LIVE_DB_USERS' || tbl.dataSource === 'LIVE_DB_ASSESSMENTS'
                    ? 'Live Database'
                    : 'Formula Baseline'}
                </span>
              )}
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {tbl.maxMarks !== undefined && (
                <span className="text-xs px-2.5 py-1 rounded-full bg-blue-100 text-blue-900 font-mono tabular-nums font-semibold dark:bg-blue-900/50 dark:text-blue-200">
                  Marks: {tbl.awardedMarks ?? '-'} / {tbl.maxMarks}
                </span>
              )}
              <button
                type="button"
                onClick={() => exportCsv(tbl)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>CSV</span>
              </button>
            </div>
          </div>

          <div className="overflow-x-auto min-w-0">
            <table className="min-w-full divide-y divide-slate-200 text-xs dark:divide-slate-800">
              <caption className="sr-only">{tbl.title}</caption>
              <thead className="bg-slate-100 dark:bg-slate-800">
                <tr>
                  {tbl.columns.map((col) => (
                    <th
                      key={col.key}
                      scope="col"
                      className="px-3 py-2.5 text-left font-bold text-slate-700 uppercase tracking-wider border-r border-slate-200 last:border-r-0 dark:text-slate-200 dark:border-slate-700"
                    >
                      {col.header}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-slate-200 dark:bg-slate-900 dark:divide-slate-800">
                {tbl.rows.map((row, idx) => (
                  <tr key={idx} className={idx % 2 === 0 ? 'bg-white dark:bg-slate-900' : 'bg-slate-50/60 dark:bg-slate-800/30'}>
                    {tbl.columns.map((col) => {
                      const val = row[col.key];
                      const isItem = col.key === 'item';
                      return (
                        <td
                          key={col.key}
                          className={`px-3 py-2 whitespace-nowrap text-slate-800 border-r border-slate-200 last:border-r-0 dark:text-slate-200 dark:border-slate-800 ${
                            isItem ? 'font-medium text-slate-900 dark:text-white' : 'font-mono tabular-nums'
                          }`}
                        >
                          {val !== null && val !== undefined ? String(val) : '-'}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ))}
    </div>
  );
};

export default OfficialTableRenderer;
