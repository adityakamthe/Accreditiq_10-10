import React, { useState } from 'react';
import { X, BookOpen, Layers, Calculator, HelpCircle, CheckCircle2, ChevronRight } from 'lucide-react';

interface KnowledgeHubModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const CRITERIA_GUIDES = [
  { id: 'C1', title: 'Vision, Mission & PEOs', marks: 60, focus: 'Clarity of Department vision/mission aligned with College; process of PEO formulation and stakeholder participation (DAB, PAC meetings).' },
  { id: 'C2', title: 'Program Curriculum & Teaching-Learning', marks: 120, focus: 'Curriculum structure, state of laboratory facilities, ICT methodologies, student project quality, and industry initiatives.' },
  { id: 'C3', title: 'Course Outcomes & Program Outcomes', marks: 120, focus: 'Direct & indirect attainment of POs/PSOs, Course Outcome mapping with Bloom taxonomy levels, question paper quality rubrics.' },
  { id: 'C4', title: 'Students’ Performance', marks: 150, focus: 'Success rate without backlogs, academic performance index (API), placement index, higher studies enrollment, professional society participation.' },
  { id: 'C5', title: 'Faculty Information & Contributions', marks: 200, focus: 'Student-Faculty Ratio (SFR), Cadre proportion (1:2:6), Ph.D. share (FQI), retention rate, FDP participation, research publications & consultancy.' },
  { id: 'C6', title: 'Facilities & Technical Support', marks: 80, focus: 'Laboratory equipment maintenance logs, calibration certificates, safety provisions, technician support, computing infrastructure.' },
  { id: 'C7', title: 'Continuous Improvement', marks: 50, focus: 'Action Taken Reports (ATRs) closing the loop on previous gaps, CIE improvement metrics, DAB recommendations implementation.' },
  { id: 'C8', title: 'First Year Academics', marks: 50, focus: 'First-year faculty cadre, Basic Science & Humanities teaching-learning, first-year academic results and mentoring.' },
  { id: 'C9', title: 'Student Support Systems', marks: 50, focus: 'Mentoring system, feedback mechanisms, career counseling, grievance redressal, anti-ragging measures, extracurricular activities.' },
  { id: 'C10', title: 'Governance, Institutional Support & Financial Resources', marks: 120, focus: 'Organization and governance transparency, budget allocation and utilization, central library and ICT infrastructure, power and campus networking.' },
];

const GLOSSARY = [
  { term: 'SAR', def: 'Self Assessment Report — The comprehensive institutional document submitted to NBA.' },
  { term: 'CO', def: 'Course Outcome — Specific statements describing what students should know or be able to do at the end of a course.' },
  { term: 'PO', def: 'Program Outcome — 12 graduate attributes mandated by NBA representing knowledge, skills, and ethics.' },
  { term: 'PEO', def: 'Program Educational Objective — Broad statements describing what graduates are expected to attain within 3-5 years after graduation.' },
  { term: 'ATR', def: 'Action Taken Report — Document demonstrating closing-the-loop action implemented to address measured outcome deficits.' },
  { term: 'CIE', def: 'Continuous Internal Evaluation — Mid-term exams, assignments, quizzes, and lab rubrics evaluated internally.' },
  { term: 'SEE', def: 'Semester End Examination — University-level final assessment.' },
  { term: 'IQAC', def: 'Internal Quality Assurance Cell — Institutional body overseeing quality enhancement.' },
  { term: 'DAB', def: 'Department Advisory Board — Key governance body comprising industry experts, alumni, faculty, and leadership.' },
  { term: 'GAPC', def: 'Graduation Attributes and Professional Competencies — The authoritative V4.0 accreditation framework.' },
];

export default function KnowledgeHubModal({ isOpen, onClose }: KnowledgeHubModalProps) {
  const [activeTab, setActiveTab] = useState<'criteria' | 'glossary' | 'journey'>('criteria');

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-hidden flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm">
      <div className="w-full max-w-4xl bg-white rounded-2xl shadow-2xl border border-slate-200 flex flex-col max-h-[85vh] animate-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="p-5 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center">
              <BookOpen className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">NBA Knowledge Hub for Executive Leaders</h3>
              <p className="text-xs text-slate-500">Official Framework Pack guidance, criteria expectations & glossary</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1 rounded-md text-slate-400 hover:text-slate-600">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Strip */}
        <div className="flex items-center px-6 border-b border-slate-200 bg-white gap-6 text-xs font-semibold">
          <button
            onClick={() => setActiveTab('criteria')}
            className={`py-3 border-b-2 transition-colors ${
              activeTab === 'criteria'
                ? 'border-blue-600 text-blue-600'
                : 'border-transparent text-slate-500 hover:text-slate-900'
            }`}
          >
            Criteria Breakdown (C1 to C9)
          </button>
          <button
            onClick={() => setActiveTab('glossary')}
            className={`py-3 border-b-2 transition-colors ${
              activeTab === 'glossary'
                ? 'border-blue-600 text-blue-600'
                : 'border-transparent text-slate-500 hover:text-slate-900'
            }`}
          >
            Accreditation Glossary
          </button>
          <button
            onClick={() => setActiveTab('journey')}
            className={`py-3 border-b-2 transition-colors ${
              activeTab === 'journey'
                ? 'border-blue-600 text-blue-600'
                : 'border-transparent text-slate-500 hover:text-slate-900'
            }`}
          >
            Accreditation Journey Timeline
          </button>
        </div>

        {/* Tab Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {activeTab === 'criteria' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {CRITERIA_GUIDES.map((c) => (
                <div key={c.id} className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-extrabold text-xs text-blue-700 bg-blue-50 px-2 py-0.5 rounded">
                      {c.id} ({c.marks} Marks)
                    </span>
                    <span className="text-[11px] text-slate-400">GAPC V4.0</span>
                  </div>
                  <h4 className="text-xs font-bold text-slate-900">{c.title}</h4>
                  <p className="text-xs text-slate-600 leading-relaxed">{c.focus}</p>
                </div>
              ))}
            </div>
          )}

          {activeTab === 'glossary' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {GLOSSARY.map((g) => (
                <div key={g.term} className="p-3.5 rounded-xl border border-slate-200 bg-white space-y-1">
                  <div className="font-extrabold text-xs text-slate-900 font-mono">{g.term}</div>
                  <p className="text-xs text-slate-600 leading-relaxed">{g.def}</p>
                </div>
              ))}
            </div>
          )}

          {activeTab === 'journey' && (
            <div className="space-y-4 text-xs">
              <div className="p-4 rounded-xl bg-blue-50 border border-blue-200 text-blue-900 leading-relaxed">
                <strong>Current Stage: Preparation & Internal Review</strong> • 90 Days Remaining to Portal Submission Deadline.
              </div>
              <div className="space-y-3">
                {[
                  { step: '1. Preparation & Data Collation', desc: 'Faculty upload verified course files, assessment marks, student placement letters, and equipment calibration proofs.', status: 'Active' },
                  { step: '2. SAR Generation & Tier Sign-Offs', desc: 'Coordinator & HOD review draft chapters. Principal signs off Part D statutory declaration.', status: 'Upcoming' },
                  { step: '3. Portal Submission & Fee Clearance', desc: 'SAR submitted on official e-NBA portal.', status: 'Upcoming' },
                  { step: '4. Mock Pre-Visit & IQAC Audit', desc: 'Mock assessment committee inspects physical laboratories and evidence files.', status: 'Upcoming' },
                  { step: '5. NBA Peer Team On-Site Visit (3 Days)', desc: 'External visiting committee conducts evaluation and interaction.', status: 'Upcoming' },
                ].map((item, idx) => (
                  <div key={item.step} className="p-3.5 rounded-xl border border-slate-200 bg-white flex items-start gap-3">
                    <div className="w-6 h-6 rounded-full bg-slate-100 text-slate-700 font-bold flex items-center justify-center flex-shrink-0 text-xs">
                      {idx + 1}
                    </div>
                    <div className="space-y-0.5">
                      <div className="font-bold text-slate-900">{item.step}</div>
                      <p className="text-slate-500 leading-relaxed">{item.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-slate-200 bg-slate-50 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 bg-slate-900 text-white rounded-xl text-xs font-bold hover:bg-slate-800"
          >
            Close Knowledge Hub
          </button>
        </div>
      </div>
    </div>
  );
}
