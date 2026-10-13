import React, { useState, useEffect } from 'react';
import { SparklesIcon, CheckCircleIcon, WarningIcon, DocumentIcon } from '@/components/ui/Icon';
import { API_BASE } from '@/config/api';

interface EvaluatorPersona {
  role: string;
  name: string;
  institution: string;
  criteriaAssigned: string[];
  focus: string;
}

interface CriterionEvaluation {
  id: string;
  title: string;
  maxMarks: number;
  scoredMarks: number;
  percentage: number;
  rating: {
    grade: 'Y' | 'C' | 'W' | 'D';
    label: string;
    color: string;
    bg: string;
  };
  evaluator: string;
  auditorAudit: {
    questions: string[];
    vulnerability: string;
    recommendation: string;
  };
}

interface SimulationData {
  institution: string;
  program: string;
  academicYear: string;
  totalMarksAwarded: number;
  totalMaxMarks: number;
  overallPercentage: number;
  recommendation: string;
  termYears: number;
  badgeColor: string;
  summaryCounts: { Y: number; C: number; W: number; D: number };
  visitingTeam: EvaluatorPersona[];
  criteriaEvaluations: CriterionEvaluation[];
}

export default function AuditSimulator() {
  const [data, setData] = useState<SimulationData | null>(null);
  const [loading, setLoading] = useState(false);
  const [expandedCritId, setExpandedCritId] = useState<string | null>('C5');
  const [filterGrade, setFilterGrade] = useState<string>('ALL');

  const runSimulation = () => {
    setLoading(true);
    fetch(`${API_BASE}/api/simulation/run`)
      .then((r) => r.json())
      .then((res) => {
        if (res.success) {
          setData(res.data);
        }
      })
      .catch((err) => console.error('Failed to run simulation:', err))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    runSimulation();
  }, []);

  if (loading && !data) {
    return (
      <div className="card p-8 text-center flex flex-col items-center justify-center gap-3">
        <span className="w-8 h-8 border-3 border-blue-600 border-t-transparent rounded-full animate-spin" />
        <p className="text-sm font-medium text-slate-600">
          Convening Virtual NBA Visiting Team & Simulating Peer Evaluation...
        </p>
      </div>
    );
  }

  if (!data) return null;

  const filteredCriteria = (data.criteriaEvaluations || []).filter((c) => {
    if (filterGrade === 'ALL') return true;
    return c.rating.grade === filterGrade;
  });

  return (
    <div className="flex flex-col gap-4">
      {/* ── Header & Official Recommendation ── */}
      <div className="card p-5 border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-blue-700">
                Peer Review Simulation
              </span>
              <span className="text-xs px-2 py-0.5 rounded bg-slate-100 border border-slate-200 text-slate-700 font-mono">
                GAPC V4.0 Tier-II
              </span>
            </div>
            <h2 className="text-lg font-bold text-slate-900 mt-1">
              Visiting Team Evaluation & Defense Simulator
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Simulated against official NBA Tier-II UG accreditation guidelines
            </p>
          </div>

          <button
            onClick={runSimulation}
            disabled={loading}
            className="btn btn-primary text-xs flex items-center gap-1.5 shadow-sm"
          >
            {loading ? (
              <>
                <span className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" />
                Auditing...
              </>
            ) : (
              <>
                <SparklesIcon className="w-3.5 h-3.5" />
                Re-Run Evaluator Audit
              </>
            )}
          </button>
        </div>

        {/* Executive Verdict Banner */}
        <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="md:col-span-2 p-4 rounded-lg bg-slate-50 border border-slate-200 flex flex-col justify-between">
            <span className="text-[11px] font-semibold text-slate-600 uppercase tracking-wider">
              Projected Accreditation Verdict
            </span>
            <div className="my-2">
              <span
                className="text-base font-black px-3 py-1.5 rounded-md inline-block border shadow-sm"
                style={{
                  backgroundColor: `${data.badgeColor}15`,
                  borderColor: data.badgeColor,
                  color: data.badgeColor,
                }}
              >
                {data.recommendation}
              </span>
            </div>
            <p className="text-xs text-slate-500">
              Evaluated on 1000-mark rubric. 6-Year term requires &ge;750 marks with no deficiencies (D) and &le;1 weakness (W).
            </p>
          </div>

          <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-slate-600 uppercase tracking-wider">
                Total Score
              </span>
              <span className="text-xs font-mono text-slate-500 font-medium">Target: 750+</span>
            </div>
            <div className="my-1">
              <span className="text-3xl font-black text-slate-900 tabular-nums">
                {data.totalMarksAwarded}
              </span>
              <span className="text-sm font-semibold text-slate-500 ml-1">/ 1000</span>
            </div>
            <div className="progress-track">
              <div
                className="progress-fill"
                style={{
                  width: `${data.overallPercentage}%`,
                  backgroundColor: data.badgeColor,
                }}
              />
            </div>
          </div>
        </div>

        {/* Y/C/W/D Summary Pill Bar */}
        <div className="mt-4 pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2">
            <span className="text-slate-600 font-medium">Filter by Rating:</span>
            <button
              onClick={() => setFilterGrade('ALL')}
              className={`px-2.5 py-1 rounded text-xs font-semibold transition-colors ${
                filterGrade === 'ALL' ? 'bg-blue-600 text-white shadow-sm' : 'bg-slate-100 text-slate-700 hover:bg-slate-200 border border-slate-200'
              }`}
            >
              All Criteria (9)
            </button>
            <button
              onClick={() => setFilterGrade('Y')}
              className={`px-2 py-1 rounded text-xs font-bold transition-colors ${
                filterGrade === 'Y' ? 'bg-emerald-600 text-white shadow-sm' : 'bg-emerald-50 border border-emerald-300 text-emerald-800'
              }`}
            >
              Y: Compliant ({data.summaryCounts.Y})
            </button>
            <button
              onClick={() => setFilterGrade('C')}
              className={`px-2 py-1 rounded text-xs font-bold transition-colors ${
                filterGrade === 'C' ? 'bg-amber-600 text-white shadow-sm' : 'bg-amber-50 border border-amber-300 text-amber-800'
              }`}
            >
              C: Concern ({data.summaryCounts.C})
            </button>
            <button
              onClick={() => setFilterGrade('W')}
              className={`px-2 py-1 rounded text-xs font-bold transition-colors ${
                filterGrade === 'W' ? 'bg-orange-600 text-white shadow-sm' : 'bg-orange-50 border border-orange-300 text-orange-800'
              }`}
            >
              W: Weakness ({data.summaryCounts.W})
            </button>
            <button
              onClick={() => setFilterGrade('D')}
              className={`px-2 py-1 rounded text-xs font-bold transition-colors ${
                filterGrade === 'D' ? 'bg-rose-600 text-white shadow-sm' : 'bg-rose-50 border border-rose-300 text-rose-800'
              }`}
            >
              D: Deficiency ({data.summaryCounts.D})
            </button>
          </div>

          <div className="text-slate-500 text-[11px]">
            Academic Year: <span className="text-slate-800 font-mono font-semibold">{data.academicYear}</span>
          </div>
        </div>
      </div>

      {/* ── Visiting Team Personas ── */}
      <div className="card shadow-sm border border-slate-200">
        <div className="card-header flex items-center justify-between border-b border-slate-200 bg-slate-50/80">
          <span className="font-bold text-slate-900">
            Simulated NBA Visiting Team (Peer Review Panel)
          </span>
          <span className="text-xs text-slate-500 font-medium">Tier-II UG Engineering Evaluation Delegation</span>
        </div>
        <div className="p-4 grid grid-cols-1 md:grid-cols-3 gap-3">
          {data.visitingTeam.map((ev) => (
            <div
              key={ev.role}
              className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 flex flex-col justify-between hover:border-slate-300 transition-colors shadow-sm"
            >
              <div>
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-blue-700">
                    {ev.role}
                  </span>
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-200/80 text-slate-700 font-mono">
                    {ev.criteriaAssigned.join(', ')}
                  </span>
                </div>
                <h4 className="text-xs font-bold text-slate-900">{ev.name}</h4>
                <p className="text-[11px] text-slate-600 mt-0.5">{ev.institution}</p>
              </div>
              <div className="mt-3 pt-2 border-t border-slate-200 text-[11px] text-slate-700">
                <span className="text-slate-500 font-medium">Scrutiny Focus: </span>
                {ev.focus}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* ── Criterion-wise Evaluation & Defense Strategies ── */}
      <div className="card overflow-hidden shadow-sm border border-slate-200">
        <div className="card-header flex items-center justify-between border-b border-slate-200 bg-slate-50/80">
          <span className="font-bold text-slate-900">
            Criterion Scrutiny Matrix & Pre-Visit Defense Tactics
          </span>
          <span className="text-xs text-slate-500 font-medium">
            Click row to view auditor questions & defense checklist
          </span>
        </div>

        <div className="divide-y divide-slate-100">
          {filteredCriteria.map((c) => {
            const isExpanded = expandedCritId === c.id;
            return (
              <div key={c.id} className="transition-colors hover:bg-slate-50/80">
                <div
                  onClick={() => setExpandedCritId(isExpanded ? null : c.id)}
                  className="p-4 flex items-center justify-between cursor-pointer select-none"
                >
                  <div className="flex items-center gap-3">
                    <span
                      className="w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs shadow-sm"
                      style={{ backgroundColor: c.rating.bg, color: c.rating.color }}
                    >
                      {c.rating.grade}
                    </span>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-xs text-slate-900">
                          {c.id} — {c.title}
                        </span>
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 border border-slate-200 text-slate-600">
                          Assigned: {c.evaluator}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        Rating: <strong style={{ color: c.rating.color }}>{c.rating.label}</strong> · {c.percentage}% fulfillment
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-4">
                    <div className="text-right">
                      <div className="text-xs font-bold text-slate-900 tabular-nums">
                        {c.scoredMarks} / {c.maxMarks}
                      </div>
                      <div className="text-[10px] text-slate-500">Marks Awarded</div>
                    </div>
                    <span className="text-slate-400 text-xs">{isExpanded ? '▲' : '▼'}</span>
                  </div>
                </div>

                {/* Expanded Defense Strategy Panel */}
                {isExpanded && (
                  <div className="p-4 bg-slate-50/80 border-t border-slate-200 space-y-3">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                      {/* Expected Questions */}
                      <div className="p-3 rounded bg-white border border-slate-200 shadow-sm">
                        <div className="text-xs font-bold text-blue-700 mb-2 flex items-center gap-1.5">
                          <span>🎤</span> Expected Visiting Team Scrutiny Questions
                        </div>
                        <ul className="space-y-1.5 list-disc list-inside text-slate-700">
                          {c.auditorAudit.questions.map((q, idx) => (
                            <li key={idx} className="leading-relaxed">
                              {q}
                            </li>
                          ))}
                        </ul>
                      </div>

                      {/* Vulnerability Flag */}
                      <div className="p-3 rounded bg-amber-50/80 border border-amber-200 shadow-sm">
                        <div className="text-xs font-bold text-amber-800 mb-2 flex items-center gap-1.5">
                          <span>⚠️</span> Identified Audit Vulnerability
                        </div>
                        <p className="text-amber-900 leading-relaxed">
                          {c.auditorAudit.vulnerability}
                        </p>
                      </div>
                    </div>

                    {/* Defense Strategy */}
                    <div className="p-3 rounded bg-emerald-50/80 border border-emerald-200 shadow-sm text-xs">
                      <div className="text-xs font-bold text-emerald-800 mb-1 flex items-center gap-1.5">
                        <span>🛡️</span> Recommended Defense Counter-Evidence
                      </div>
                      <p className="text-emerald-900 leading-relaxed">
                        {c.auditorAudit.recommendation}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
