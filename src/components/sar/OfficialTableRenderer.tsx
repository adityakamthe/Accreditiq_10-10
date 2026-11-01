import React, { useState, useEffect } from 'react';
import { API_BASE } from '@/config/api';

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
}

export const OfficialTableRenderer: React.FC<OfficialTableProps> = ({ criterionId }) => {
  const [tables, setTables] = useState<TableDefinition[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!criterionId) return;
    setLoading(true);
    setError(null);

    const token = localStorage.getItem('token') || localStorage.getItem('accessToken');
    fetch(`${API_BASE}/api/academic/criteria/${criterionId}/official-tables`, {
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {})
      }
    })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((data) => {
        if (data.success && Array.isArray(data.tables)) {
          setTables(data.tables);
        } else {
          setTables([]);
        }
      })
      .catch((err) => {
        console.error('Failed to load official NBA tables:', err);
        setError(err.message || 'Failed to fetch official tables');
      })
      .finally(() => setLoading(false));
  }, [criterionId]);

  if (loading) {
    return (
      <div className="p-6 text-center text-slate-500 bg-slate-50 rounded-lg border border-slate-200">
        <div className="inline-block animate-spin rounded-full h-5 w-5 border-2 border-blue-600 border-t-transparent mr-2 align-middle"></div>
        <span className="text-sm font-medium">Auto-populating official NBA GAPC tables...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-4 bg-rose-50 border border-rose-200 text-rose-700 text-sm rounded-lg">
        <strong>Error loading NBA tables:</strong> {error}
      </div>
    );
  }

  if (tables.length === 0) {
    return (
      <div className="p-4 bg-slate-50 border border-slate-200 text-slate-600 text-sm rounded-lg text-center">
        No official tabular template configured for Criterion {criterionId} (Narrative-focused section).
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {tables.map((tbl) => (
        <div key={tbl.tableNumber} className="bg-white rounded-lg border border-slate-200 shadow-xs overflow-hidden">
          <div className="bg-slate-50 border-b border-slate-200 px-4 py-3 flex items-center justify-between">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-blue-700 mr-2">
                {tbl.tableNumber}
              </span>
              <h4 className="text-sm font-bold text-slate-900 inline">{tbl.title}</h4>
            </div>
            {tbl.maxMarks !== undefined && (
              <span className="text-xs px-2.5 py-0.5 rounded-full bg-blue-100 text-blue-800 font-semibold">
                Marks: {tbl.awardedMarks ?? '-'} / {tbl.maxMarks}
              </span>
            )}
          </div>

          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-xs">
              <thead className="bg-slate-100">
                <tr>
                  {tbl.columns.map((col) => (
                    <th
                      key={col.key}
                      scope="col"
                      className="px-3 py-2 text-left font-bold text-slate-700 uppercase tracking-wider border-r border-slate-200 last:border-r-0"
                    >
                      {col.header}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-slate-200">
                {tbl.rows.map((row, idx) => (
                  <tr key={idx} className={idx % 2 === 0 ? 'bg-white' : 'bg-slate-50/50'}>
                    {tbl.columns.map((col) => {
                      const val = row[col.key];
                      const isItem = col.key === 'item';
                      return (
                        <td
                          key={col.key}
                          className={`px-3 py-2 whitespace-nowrap text-slate-800 border-r border-slate-200 last:border-r-0 ${
                            isItem ? 'font-medium text-slate-900' : 'font-mono'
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
        </div>
      ))}
    </div>
  );
};

export default OfficialTableRenderer;

