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
        <span className="w-8 h-8 border-3 border-blue-500 border-t-transparent rounded-full animate-spin" />
        <p className="text-sm font-medium text-slate-300">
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
      <div className="card p-5 border border-slate-800 bg-slate-900/90 shadow-xl">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-800">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-blue-400">
                Peer Review Simulation
              </span>
              <span className="text-xs px-2 py-0.5 rounded bg-slate-800 text-slate-300 font-mono">
                GAPC V4.0 Tier-II
              </span>
            </div>
            <h2 className="text-lg font-bold text-slate-100 mt-1">
              Visiting Team Evaluation & Defense Simulator
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Simulated against official NBA Tier-II UG accreditation guidelines
            </p>
          </div>

          <button
            onClick={runSimulation}
            disabled={loading}
            className="btn btn-primary text-xs flex items-center gap-1.5 shadow-md"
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
          <div className="md:col-span-2 p-4 rounded-lg bg-slate-950/80 border border-slate-800 flex flex-col justify-between">
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
              Projected Accreditation Verdict
            </span>
            <div className="my-2">
              <span
                className="text-base font-black px-3 py-1.5 rounded-md inline-block border"
                style={{
                  backgroundColor: `${data.badgeColor}20`,
                  borderColor: data.badgeColor,
                  color: data.badgeColor,
                }}
              >
                {data.recommendation}
              </span>
            </div>
            <p className="text-xs text-slate-400">
              Evaluated on 1000-mark rubric. 6-Year term requires &ge;750 marks with no deficiencies (D) and &le;1 weakness (W).
            </p>
          </div>

          <div className="p-4 rounded-lg bg-slate-950/80 border border-slate-800 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                Total Score
              </span>
              <span className="text-xs font-mono text-slate-400">Target: 750+</span>
            </div>
            <div className="my-1">
              <span className="text-3xl font-black text-slate-100 tabular-nums">
                {data.totalMarksAwarded}
              </span>
              <span className="text-sm font-semibold text-slate-400 ml-1">/ 1000</span>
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
        <div className="mt-4 pt-3 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2">
            <span className="text-slate-400 font-medium">Filter by Rating:</span>
            <button
              onClick={() => setFilterGrade('ALL')}
              className={`px-2.5 py-1 rounded text-xs font-semibold transition-colors ${
                filterGrade === 'ALL' ? 'bg-blue-600 text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              All Criteria (9)
            </button>
            <button
              onClick={() => setFilterGrade('Y')}
              className={`px-2 py-1 rounded text-xs font-bold transition-colors ${
                filterGrade === 'Y' ? 'bg-emerald-600 text-white' : 'bg-emerald-950/60 border border-emerald-800 text-emerald-400'
              }`}
            >
              Y: Compliant ({data.summaryCounts.Y})
            </button>
            <button
              onClick={() => setFilterGrade('C')}
              className={`px-2 py-1 rounded text-xs font-bold transition-colors ${
                filterGrade === 'C' ? 'bg-amber-600 text-white' : 'bg-amber-950/60 border border-amber-800 text-amber-400'
              }`}
            >
              C: Concern ({data.summaryCounts.C})
            </button>
            <button
              onClick={() => setFilterGrade('W')}
              className={`px-2 py-1 rounded text-xs font-bold transition-colors ${
                filterGrade === 'W' ? 'bg-orange-600 text-white' : 'bg-orange-950/60 border border-orange-800 text-orange-400'
              }`}
            >
              W: Weakness ({data.summaryCounts.W})
            </button>
            <button
              onClick={() => setFilterGrade('D')}
              className={`px-2 py-1 rounded text-xs font-bold transition-colors ${
                filterGrade === 'D' ? 'bg-rose-600 text-white' : 'bg-rose-950/60 border border-rose-800 text-rose-400'
              }`}
            >
              D: Deficiency ({data.summaryCounts.D})
            </button>
          </div>

          <div className="text-slate-400 text-[11px]">
            Academic Year: <span className="text-slate-200 font-mono">{data.academicYear}</span>
          </div>
        </div>
      </div>

      {/* ── Visiting Team Personas ── */}
      <div className="card">
        <div className="card-header flex items-center justify-between">
          <span className="font-semibold text-slate-100">
            Simulated NBA Visiting Team (Peer Review Panel)
          </span>
          <span className="text-xs text-slate-400">Tier-II UG Engineering Evaluation Delegation</span>
        </div>
        <div className="p-4 grid grid-cols-1 md:grid-cols-3 gap-3">
          {data.visitingTeam.map((ev) => (
            <div
              key={ev.role}
              className="p-3.5 rounded-lg bg-slate-950/60 border border-slate-800 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-blue-400">
                    {ev.role}
                  </span>
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 font-mono">
                    {ev.criteriaAssigned.join(', ')}
                  </span>
                </div>
                <h4 className="text-xs font-bold text-slate-100">{ev.name}</h4>
                <p className="text-[11px] text-slate-400 mt-0.5">{ev.institution}</p>
              </div>
              <div className="mt-3 pt-2 border-t border-slate-800 text-[11px] text-slate-300">
                <span className="text-slate-400 font-medium">Scrutiny Focus: </span>
                {ev.focus}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* ── Criterion-wise Evaluation & Defense Strategies ── */}
      <div className="card overflow-hidden">
        <div className="card-header flex items-center justify-between">
          <span className="font-semibold text-slate-100">
            Criterion Scrutiny Matrix & Pre-Visit Defense Tactics
          </span>
          <span className="text-xs text-slate-400">
            Click row to view auditor questions & defense checklist
          </span>
        </div>

        <div className="divide-y divide-slate-800">
          {filteredCriteria.map((c) => {
            const isExpanded = expandedCritId === c.id;
            return (
              <div key={c.id} className="transition-colors hover:bg-slate-900/40">
                <div
                  onClick={() => setExpandedCritId(isExpanded ? null : c.id)}
                  className="p-4 flex items-center justify-between cursor-pointer select-none"
                >
                  <div className="flex items-center gap-3">
                    <span
                      className="w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs"
                      style={{ backgroundColor: c.rating.bg, color: c.rating.color }}
                    >
                      {c.rating.grade}
                    </span>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-xs text-slate-100">
                          {c.id} — {c.title}
                        </span>
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-400">
                          Assigned: {c.evaluator}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        Rating: <strong style={{ color: c.rating.color }}>{c.rating.label}</strong> · {c.percentage}% fulfillment
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-4">
                    <div className="text-right">
                      <div className="text-xs font-bold text-slate-200 tabular-nums">
                        {c.scoredMarks} / {c.maxMarks}
                      </div>
                      <div className="text-[10px] text-slate-400">Marks Awarded</div>
                    </div>
                    <span className="text-slate-400 text-xs">{isExpanded ? '▲' : '▼'}</span>
                  </div>
                </div>

                {/* Expanded Defense Strategy Panel */}
                {isExpanded && (
                  <div className="p-4 bg-slate-950/70 border-t border-slate-800/80 space-y-3">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                      {/* Expected Questions */}
                      <div className="p-3 rounded bg-slate-900/80 border border-slate-800">
                        <div className="text-xs font-bold text-blue-400 mb-2 flex items-center gap-1.5">
                          <span>🎤</span> Expected Visiting Team Scrutiny Questions
                        </div>
                        <ul className="space-y-1.5 list-disc list-inside text-slate-300">
                          {c.auditorAudit.questions.map((q, idx) => (
                            <li key={idx} className="leading-relaxed">
                              {q}
                            </li>
                          ))}
                        </ul>
                      </div>

                      {/* Vulnerability Flag */}
                      <div className="p-3 rounded bg-amber-950/20 border border-amber-800/50">
                        <div className="text-xs font-bold text-amber-400 mb-2 flex items-center gap-1.5">
                          <span>⚠️</span> Identified Audit Vulnerability
                        </div>
                        <p className="text-amber-200 leading-relaxed">
                          {c.auditorAudit.vulnerability}
                        </p>
                      </div>
                    </div>

                    {/* Defense Strategy */}
                    <div className="p-3 rounded bg-emerald-950/20 border border-emerald-800/50 text-xs">
                      <div className="text-xs font-bold text-emerald-400 mb-1 flex items-center gap-1.5">
                        <span>🛡️</span> Recommended Defense Counter-Evidence
                      </div>
                      <p className="text-emerald-200 leading-relaxed">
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
