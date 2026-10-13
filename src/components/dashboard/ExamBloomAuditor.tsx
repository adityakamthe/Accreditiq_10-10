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
      <div className="card p-4 border border-slate-800 bg-slate-900 shadow-xl">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-blue-400 block mb-1">
                Course Selection
              </span>
              <select
                value={courseCode}
                onChange={(e) => setCourseCode(e.target.value)}
                className="bg-slate-950 border border-slate-700 text-slate-100 text-xs rounded px-3 py-1.5 font-medium"
              >
                <option value="EE301">EE301 — Electrical Machines - II</option>
                <option value="EE302">EE302 — Power Electronics & Drives</option>
                <option value="ETC301">ETC301 — Digital Signal Processing</option>
                <option value="ETC302">ETC302 — Microcontrollers & Embedded Systems</option>
              </select>
            </div>

            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                Assessment Type
              </span>
              <select
                value={examTitle}
                onChange={(e) => setExamTitle(e.target.value)}
                className="bg-slate-950 border border-slate-700 text-slate-100 text-xs rounded px-3 py-1.5 font-medium"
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
            className="btn btn-primary text-xs flex items-center gap-1.5"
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
            <div className="card p-4 flex flex-col justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Cognitive Balance Verdict
              </span>
              <div className="my-2">
                <span
                  className={`text-sm font-black px-3 py-1.5 rounded-md inline-block border ${
                    auditData.isCompliant
                      ? 'bg-emerald-950/40 border-emerald-500 text-emerald-400'
                      : 'bg-rose-950/40 border-rose-500 text-rose-400'
                  }`}
                >
                  {auditData.verdict}
                </span>
              </div>
              <p className="text-[11px] text-slate-400">
                NBA Tier-II Criterion 2 norm requires Higher-Order Thinking Skills &ge; 60%.
              </p>
            </div>

            {/* HOTS Percentage */}
            <div className="card p-4 flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400">
                  Higher Order (HOTS: L3 to L6)
                </span>
                <span className="text-xs font-mono text-slate-400">{auditData.hotsMarks} Marks</span>
              </div>
              <div className="my-2">
                <span className="text-3xl font-black text-emerald-400 tabular-nums">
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
            <div className="card p-4 flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider text-blue-400">
                  Lower Order (LOTS: L1 to L2)
                </span>
                <span className="text-xs font-mono text-slate-400">{auditData.lotsMarks} Marks</span>
              </div>
              <div className="my-2">
                <span className="text-3xl font-black text-blue-400 tabular-nums">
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
          <div className="card overflow-hidden">
            <div className="card-header flex items-center justify-between">
              <span className="font-semibold text-slate-100">
                Question-Wise Bloom Classification & Mapping ({courseCode})
              </span>
              <span className="text-xs text-slate-400">Classified using Groq G3 Engine</span>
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
                    const style = bloomColors[q.bloomLevel] || { bg: '#334155', text: '#CBD5E1' };
                    return (
                      <tr key={q.qNumber}>
                        <td className="font-bold text-slate-100">{q.qNumber}</td>
                        <td>
                          <span
                            className="px-2 py-0.5 rounded text-[11px] font-bold inline-block"
                            style={{ backgroundColor: style.bg, color: style.text }}
                          >
                            {q.bloomLevel} — {q.bloomCategory}
                          </span>
                        </td>
                        <td className="text-center font-bold text-slate-200 tabular-nums">{q.marks}</td>
                        <td className="text-xs text-slate-300 leading-relaxed">{q.justification}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Recommendations Card */}
          {auditData.recommendations && auditData.recommendations.length > 0 && (
            <div className="card p-4 border border-blue-900 bg-blue-950/20">
              <div className="text-xs font-bold text-blue-400 mb-2 flex items-center gap-1.5">
                <span>💡</span> Auditor Recommendations for Paper Revision:
              </div>
              <ul className="space-y-1.5 list-disc list-inside text-xs text-slate-300">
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
