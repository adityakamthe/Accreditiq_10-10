import React, { useState, useEffect } from 'react';
import { SparklesIcon, CheckCircleIcon, WarningIcon } from '@/components/ui/Icon';
import { API_BASE } from '@/config/api';

interface QuestionBloom {
  qNumber: string;
  bloomLevel: string;
  bloomCategory: string;
  marks: number;
  justification: string;
}

interface AuditResult {
  totalMarks: number;
  lotsMarks: number;
  hotsMarks: number;
  lotsPercentage: number;
  hotsPercentage: number;
  isCompliant: boolean;
  verdict: string;
  questions: QuestionBloom[];
  recommendations: string[];
}

export default function ExamBloomAuditor() {
  const [courseCode, setCourseCode] = useState('EE301');
  const [examTitle, setExamTitle] = useState('In-Semester Examination - I');
  const [auditData, setAuditData] = useState<AuditResult | null>(null);
  const [loading, setLoading] = useState(false);

  const runAudit = () => {
    setLoading(true);
    fetch(`${API_BASE}/api/academic/audit-exam`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ courseCode, examTitle }),
    })
      .then((r) => r.json())
      .then((res) => {
        if (res.success) {
          setAuditData(res.data);
        }
      })
      .catch((err) => console.error('Exam audit error:', err))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    runAudit();
  }, [courseCode]);

  const bloomColors: Record<string, { bg: string; text: string }> = {
    L1: { bg: '#EFF6FF', text: '#1D4ED8' },
    L2: { bg: '#F0FDF4', text: '#15803D' },
    L3: { bg: '#FEF3C7', text: '#B45309' },
    L4: { bg: '#FFEDD5', text: '#C2410C' },
    L5: { bg: '#FAF5FF', text: '#7E22CE' },
    L6: { bg: '#FDF2F8', text: '#BE185D' },
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Selector & Audit Trigger Card */}
      <div className="card p-4 border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-blue-700 block mb-1">
                Course Selection
              </span>
              <select
                value={courseCode}
                onChange={(e) => setCourseCode(e.target.value)}
                className="bg-slate-50 border border-slate-200 text-slate-800 text-xs rounded px-3 py-1.5 font-medium shadow-sm"
              >
                <option value="EE301">EE301 — Electrical Machines - II</option>
                <option value="EE302">EE302 — Power Electronics & Drives</option>
                <option value="ETC301">ETC301 — Digital Signal Processing</option>
                <option value="ETC302">ETC302 — Microcontrollers & Embedded Systems</option>
              </select>
            </div>

            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-600 block mb-1">
                Assessment Type
              </span>
              <select
                value={examTitle}
                onChange={(e) => setExamTitle(e.target.value)}
                className="bg-slate-50 border border-slate-200 text-slate-800 text-xs rounded px-3 py-1.5 font-medium shadow-sm"
              >
                <option value="In-Semester Examination - I">In-Semester Examination - I (30 Marks)</option>
                <option value="In-Semester Examination - II">In-Semester Examination - II (30 Marks)</option>
                <option value="End-Semester Preliminary Test">End-Semester Preliminary Test (70 Marks)</option>
              </select>
            </div>
          </div>

          <button
            onClick={runAudit}
            disabled={loading}
            className="btn btn-primary text-xs flex items-center gap-1.5 shadow-sm"
          >
            {loading ? (
              <>
                <span className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" />
                Auditing Cognitive Balance...
              </>
            ) : (
              <>
                <SparklesIcon className="w-3.5 h-3.5" />
                Re-Audit Question Paper
              </>
            )}
          </button>
        </div>
      </div>

      {/* Results Overview */}
      {auditData && (
        <>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Verdict */}
            <div className="card p-4 flex flex-col justify-between border border-slate-200 shadow-sm">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-600">
                Cognitive Balance Verdict
              </span>
              <div className="my-2">
                <span
                  className={`text-sm font-black px-3 py-1.5 rounded-md inline-block border shadow-sm ${
                    auditData.isCompliant
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                      : 'bg-rose-50 border-rose-300 text-rose-800'
                  }`}
                >
                  {auditData.verdict}
                </span>
              </div>
              <p className="text-[11px] text-slate-500">
                NBA Tier-II Criterion 2 norm requires Higher-Order Thinking Skills &ge; 60%.
              </p>
            </div>

            {/* HOTS Percentage */}
            <div className="card p-4 flex flex-col justify-between border border-slate-200 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                  Higher Order (HOTS: L3 to L6)
                </span>
                <span className="text-xs font-mono text-slate-500 font-semibold">{auditData.hotsMarks} Marks</span>
              </div>
              <div className="my-2">
                <span className="text-3xl font-black text-emerald-600 tabular-nums">
                  {auditData.hotsPercentage}%
                </span>
              </div>
              <div className="progress-track">
                <div
                  className="progress-fill"
                  style={{ width: `${auditData.hotsPercentage}%`, backgroundColor: '#10B981' }}
                />
              </div>
            </div>

            {/* LOTS Percentage */}
            <div className="card p-4 flex flex-col justify-between border border-slate-200 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider text-blue-700">
                  Lower Order (LOTS: L1 to L2)
                </span>
                <span className="text-xs font-mono text-slate-500 font-semibold">{auditData.lotsMarks} Marks</span>
              </div>
              <div className="my-2">
                <span className="text-3xl font-black text-blue-600 tabular-nums">
                  {auditData.lotsPercentage}%
                </span>
              </div>
              <div className="progress-track">
                <div
                  className="progress-fill"
                  style={{ width: `${auditData.lotsPercentage}%`, backgroundColor: '#3B82F6' }}
                />
              </div>
            </div>
          </div>

          {/* Question Breakdown Table */}
          <div className="card overflow-hidden shadow-sm border border-slate-200">
            <div className="card-header flex items-center justify-between border-b border-slate-200 bg-slate-50/80">
              <span className="font-bold text-slate-900">
                Question-Wise Bloom Classification & Mapping ({courseCode})
              </span>
              <span className="text-xs text-slate-500 font-medium">Classified using Groq G3 Engine</span>
            </div>

            <div className="overflow-auto p-0">
              <table className="inst-table">
                <thead>
                  <tr>
                    <th style={{ width: 80 }}>Q. No.</th>
                    <th style={{ width: 140 }}>Bloom Taxonomy Level</th>
                    <th style={{ width: 80 }} className="text-center">Marks</th>
                    <th>Auditor Justification</th>
                  </tr>
                </thead>
                <tbody>
                  {auditData.questions?.map((q) => {
                    const style = bloomColors[q.bloomLevel] || { bg: '#F1F5F9', text: '#334155' };
                    return (
                      <tr key={q.qNumber} className="hover:bg-slate-50">
                        <td className="font-bold text-slate-900">{q.qNumber}</td>
                        <td>
                          <span
                            className="px-2 py-0.5 rounded text-[11px] font-bold inline-block border border-slate-200 shadow-xs"
                            style={{ backgroundColor: style.bg, color: style.text }}
                          >
                            {q.bloomLevel} — {q.bloomCategory}
                          </span>
                        </td>
                        <td className="text-center font-bold text-slate-800 tabular-nums">{q.marks}</td>
                        <td className="text-xs text-slate-600 leading-relaxed">{q.justification}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Recommendations Card */}
          {auditData.recommendations && auditData.recommendations.length > 0 && (
            <div className="card p-4 border border-blue-200 bg-blue-50/60 shadow-sm">
              <div className="text-xs font-bold text-blue-800 mb-2 flex items-center gap-1.5">
                <span>💡</span> Auditor Recommendations for Paper Revision:
              </div>
              <ul className="space-y-1.5 list-disc list-inside text-xs text-slate-700">
                {auditData.recommendations.map((rec, idx) => (
                  <li key={idx} className="leading-relaxed">
                    {rec}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}
    </div>
  );
}
