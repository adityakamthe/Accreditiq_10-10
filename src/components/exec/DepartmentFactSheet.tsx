import React from 'react';
import { Building, Users, GraduationCap, Briefcase, TrendingUp, HelpCircle } from 'lucide-react';

interface FactSheetProps {
  profile: {
    sanctioned_intake: number;
    enrolment_ratio: number;
    faculty_count: number;
    cadre_mix: { professors: number; associate_professors: number; assistant_professors: number; ratio: string };
    phd_share_pct: number;
    student_faculty_ratio: number;
    success_rate_pct: number;
    placement_index_pct: number;
  } | undefined;
  isLoading: boolean;
  onExplainMetric: (metricName: string, value: string | number, meaning: string) => void;
}

export default function DepartmentFactSheet({ profile, isLoading, onExplainMetric }: FactSheetProps) {
  if (isLoading) {
    return (
      <div className="bg-white border border-slate-200 rounded-2xl p-6 h-80 flex items-center justify-center animate-pulse">
        <div className="text-slate-400 text-xs font-semibold">Loading department fact sheet...</div>
      </div>
    );
  }

  if (!profile) return null;

  const facts = [
    {
      title: 'Student-Faculty Ratio (SFR)',
      value: `1 : ${profile.student_faculty_ratio}`,
      norm: 'NBA Norm: 1 : 20 max (Ideal: 1 : 15)',
      impact: 'Full 20 marks in Criterion 5 if SFR ≤ 15; 15 marks if SFR ≤ 20.',
      icon: Users,
    },
    {
      title: 'Faculty Cadre Mix',
      value: profile.cadre_mix.ratio,
      norm: `${profile.cadre_mix.professors}P : ${profile.cadre_mix.associate_professors}ASP : ${profile.cadre_mix.assistant_professors}AP`,
      impact: '20 marks in Criterion 5 for fulfilling 1:2:6 cadre proportion.',
      icon: Building,
    },
    {
      title: 'Ph.D. Faculty Share',
      value: `${profile.phd_share_pct}%`,
      norm: 'Target: ≥ 30% of total regular faculty',
      impact: 'Faculty Qualification Index (FQI) carries 30 marks in Criterion 5.',
      icon: GraduationCap,
    },
    {
      title: 'Enrolment Ratio',
      value: `${profile.enrolment_ratio}%`,
      norm: 'Intake: ' + profile.sanctioned_intake + ' Seats',
      impact: 'Criterion 4.1 marks scale linearly with first-year admissions.',
      icon: TrendingUp,
    },
    {
      title: 'Placement & Higher Studies',
      value: `${profile.placement_index_pct}%`,
      norm: 'Target: ≥ 70% placed or higher education',
      impact: 'Placement Index carries 40 marks in Criterion 4.4.',
      icon: Briefcase,
    },
    {
      title: 'Student Success Rate',
      value: `${profile.success_rate_pct}%`,
      norm: 'Without backlog graduation target: ≥ 70%',
      impact: 'Success Index carries 40 marks in Criterion 4.2.',
      icon: TrendingUp,
    },
  ];

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Building className="w-4 h-4 text-blue-600" />
            <span>Department Statutory Fact Sheet</span>
          </h3>
          <p className="text-xs text-slate-500">
            Answers: What are our core institutional vitals and what do they mean for accreditation marks?
          </p>
        </div>
      </div>

      {/* Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 pt-1">
        {facts.map((f) => {
          const Icon = f.icon;
          return (
            <div
              key={f.title}
              className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 hover:border-slate-300 hover:bg-white transition-all space-y-2 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between text-slate-500 mb-1">
                  <span className="text-xs font-bold text-slate-700">{f.title}</span>
                  <Icon className="w-4 h-4 text-slate-400" />
                </div>
                <div className="text-xl font-extrabold text-slate-900">{f.value}</div>
                <div className="text-[11px] text-slate-400 font-medium">{f.norm}</div>
              </div>

              <div className="pt-2 border-t border-slate-200/60 flex items-center justify-between text-[11px]">
                <span className="text-slate-600 truncate max-w-[200px]" title={f.impact}>
                  {f.impact}
                </span>
                <button
                  onClick={() => onExplainMetric(f.title, f.value, f.impact)}
                  className="text-blue-600 font-semibold hover:underline flex items-center gap-0.5 flex-shrink-0"
                >
                  <HelpCircle className="w-3 h-3" />
                  <span>Explain</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
