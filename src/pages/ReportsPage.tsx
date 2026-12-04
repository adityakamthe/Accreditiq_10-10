import { useState } from 'react';
import { useCriteria } from '@/hooks/useDashboardData';
import { API_BASE } from '@/config/api';
import { getAuthHeaders } from '@/utils/apiClient';

function barColor(pct: number, status: string) {
  if (status === 'Complete') return '#2563EB';
  if (pct < 30) return '#EF4444';
  if (pct < 70) return '#F59E0B';
  return '#16A34A';
}

const REPORT_TYPES = [
  'SAR Summary Report',
  'Criterion-wise Progress',
  'Faculty Contribution Report',
  'Document Audit Report',
  'CO-PO Attainment Report',
];

const SECTIONS = ['Executive Summary', 'Criteria Progress', 'Faculty Data', 'Document Audit'];

export default function ReportsPage() {
  const { data: criteria } = useCriteria();
  const [reportType, setReportType] = useState(REPORT_TYPES[0]);
  const [sections, setSections] = useState<Record<string, boolean>>(
    Object.fromEntries(SECTIONS.map((s) => [s, true]))
  );
  const [showPreview, setShowPreview] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportingDocx, setExportingDocx] = useState(false);
  const [docxCriterion, setDocxCriterion] = useState('C4');

  const handleExportDocx = async () => {
    setExportingDocx(true);
    try {
      const res = await fetch(`${API_BASE}/api/academic/criteria/${docxCriterion}/export-docx`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
        body: JSON.stringify({ academicYear: '2024-2025' }),
      });
      if (!res.ok) throw new Error('DOCX generation failed on server');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `NBA_SAR_${docxCriterion}.docx`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err: any) {
      alert(`DOCX export failed: ${err.message}`);
    } finally {
      setExportingDocx(false);
    }
  };

  const handleExportPdf = async () => {
    setExporting(true);
    try {
      const res = await fetch(`${API_BASE}/api/export-pdf`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: `SAR_Report_${reportType.replace(/\s+/g, '_')}`,
          institution: 'AccreditIQ Partner Institution',
          criteria: criteria || [],
        }),
      });
      if (!res.ok) throw new Error('PDF generation failed on server');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `AccreditIQ_${reportType.replace(/\s+/g, '_')}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err: any) {
      alert(`Export failed: ${err.message}. Ensure backend is running on port 3001.`);
    } finally {
      setExporting(false);
    }
  };

  const list = criteria ?? [];
  const tot = list.reduce((s, c) => s + c.maxMarks, 0);
  const ach = list.reduce((s, c) => s + c.scoredMarks, 0);

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Generator */}
        <div className="card p-4 flex flex-col gap-3">
          <div className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>Generate Report</div>

          <div className="flex flex-col gap-1">
            <label className="text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>Report Type</label>
            <select
              value={reportType}
              onChange={(e) => setReportType(e.target.value)}
              className="text-sm rounded px-2 py-1.5"
              style={{ background: 'var(--bg-input)', border: '1px solid var(--border-dk)', color: 'var(--text-primary)' }}
            >
              {REPORT_TYPES.map((r) => <option key={r}>{r}</option>)}
            </select>
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>Academic Year</label>
            <input
              readOnly value="2024-25"
              className="text-sm rounded px-2 py-1.5"
              style={{ background: 'var(--bg-input)', border: '1px solid var(--border-dk)', color: 'var(--text-primary)' }}
            />
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>Include Sections</label>
            {SECTIONS.map((s) => (
              <label key={s} className="flex items-center gap-2 text-xs cursor-pointer py-1">
                <input
                  type="checkbox"
                  checked={sections[s]}
                  onChange={() => setSections((p) => ({ ...p, [s]: !p[s] }))}
                  style={{ accentColor: 'var(--accent)', width: 14, height: 14 }}
                />
                <span style={{ color: 'var(--text-secondary)' }}>{s}</span>
              </label>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-2" style={{ borderTop: '1px solid var(--border)' }}>
            <button
              type="button"
              className="btn-outline-blue text-xs px-3 py-1.5 flex items-center gap-1.5"
              onClick={handleExportPdf}
              disabled={exporting}
            >
              {exporting ? (
                <>
                  <span className="w-3 h-3 border-2 border-blue-400 border-t-transparent rounded-full animate-spin" />
                  Generating A4 e-SAR PDF...
                </>
              ) : (
                '↓ Export PDF'
              )}
            </button>
            <select
              aria-label="Criterion for DOCX export"
              value={docxCriterion}
              onChange={(e) => setDocxCriterion(e.target.value)}
              className="text-xs rounded px-2 py-1.5"
              style={{ background: 'var(--bg-input)', border: '1px solid var(--border-dk)', color: 'var(--text-primary)' }}
            >
              {['C1', 'C2', 'C3', 'C4', 'C5', 'C6', 'C7', 'C8', 'C9', 'C10'].map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <button
              type="button"
              className="btn-secondary text-xs px-3 py-1.5"
              onClick={handleExportDocx}
              disabled={exportingDocx}
            >
              {exportingDocx ? 'Compiling .docx...' : '↓ Export Word (.docx)'}
            </button>
            <button
              type="button"
              className="btn-primary text-xs px-3 py-1.5"
              onClick={() => setShowPreview(true)}
            >
              Preview
            </button>
          </div>
        </div>

        {/* Quick summary */}
        <div className="card overflow-hidden">
          <div className="card-header">Quick Summary</div>
          {list.length ? (
            <div style={{ overflowX: 'auto' }}>
              <table className="inst-table">
                <thead>
                  <tr>
                    <th>Code</th>
                    <th>Criterion</th>
                    <th>Max</th>
                    <th>Progress</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {list.map((c, i) => {
                    const color = barColor(c.completionPct, c.status);
                    return (
                      <tr key={c.id} style={{ backgroundColor: i % 2 === 0 ? 'var(--bg-surface)' : 'var(--bg-row-alt)' }}>
                        <td><span className="badge badge-info">{c.id}</span></td>
                        <td className="text-xs font-medium" style={{ color: 'var(--text-primary)' }}>{c.title}</td>
                        <td className="font-mono text-xs" style={{ color: 'var(--text-muted)' }}>{c.maxMarks}</td>
                        <td>
                          <div className="flex items-center gap-2">
                            <div style={{ width: 60, height: 5, borderRadius: 3, background: 'var(--border)', overflow: 'hidden' }}>
                              <div style={{ width: `${c.completionPct}%`, height: '100%', background: color, borderRadius: 3 }} />
                            </div>
                            <span className="font-mono text-[10px]" style={{ color }}>{c.completionPct}%</span>
                          </div>
                        </td>
                        <td>
                          <span className={`badge ${c.status === 'Complete' ? 'badge-success' : c.status === 'In Progress' ? 'badge-warning' : 'badge-neutral'}`}>
                            {c.status}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="p-8 text-center text-xs" style={{ color: 'var(--text-muted)' }}>No criteria active.</div>
          )}
        </div>
      </div>

      {/* Preview */}
      {showPreview && (
        <div className="card overflow-hidden">
          <div className="card-header flex items-center justify-between">
            <span>Preview — {reportType} · 2024-25</span>
            <button className="text-xs" style={{ color: 'var(--text-muted)' }} onClick={() => setShowPreview(false)}>✕ Close</button>
          </div>
          <div className="p-4">
            {sections['Executive Summary'] && (
              <div className="mb-4 p-3 rounded" style={{ background: 'var(--accent-lt)', border: '1px solid #93C5FD' }}>
                <div className="text-xs font-bold mb-1" style={{ color: 'var(--accent)' }}>Executive Summary</div>
                <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                  Overall SAR readiness: <strong>{tot ? Math.round((ach / tot) * 100) : 0}%</strong> ({ach}/{tot} marks).{' '}
                  {list.filter((c) => c.status === 'Complete').length} of {list.length} criteria complete.
                  Academic Year: 2024-25 · GAPC V4.0.
                </div>
              </div>
            )}
            {sections['Criteria Progress'] && (
              <div style={{ overflowX: 'auto' }}>
                <table className="inst-table">
                  <thead>
                    <tr>
                      <th>Criterion</th>
                      <th>Max</th>
                      <th>Progress</th>
                      <th>Status</th>
                      <th>Incharge</th>
                    </tr>
                  </thead>
                  <tbody>
                    {list.map((c, i) => {
                      const color = barColor(c.completionPct, c.status);
                      const inchargeName = (c as any).incharge || '—';
                      return (
                        <tr key={c.id} style={{ backgroundColor: i % 2 === 0 ? 'var(--bg-surface)' : 'var(--bg-row-alt)' }}>
                          <td><span className="badge badge-info">{c.id}</span> <span className="text-xs" style={{ color: 'var(--text-primary)' }}>{c.title}</span></td>
                          <td className="font-mono text-xs">{c.maxMarks}</td>
                          <td>
                            <div className="flex items-center gap-2">
                              <div style={{ width: 60, height: 5, borderRadius: 3, background: 'var(--border)', overflow: 'hidden' }}>
                                <div style={{ width: `${c.completionPct}%`, height: '100%', background: color, borderRadius: 3 }} />
                              </div>
                              <span className="font-mono text-[10px]" style={{ color }}>{c.completionPct}%</span>
                            </div>
                          </td>
                          <td>
                            <span className={`badge ${c.status === 'Complete' ? 'badge-success' : c.status === 'In Progress' ? 'badge-warning' : 'badge-neutral'}`}>
                              {c.status}
                            </span>
                          </td>
                          <td className="text-xs" style={{ color: 'var(--text-muted)' }}>{inchargeName}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
