import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { selectCurrentUser, setActiveScope, logout } from '@/store/authSlice';
import { setDepartment } from '@/store/uiSlice';
import { API_BASE } from '@/config/api';

interface OrgDepartment {
  id: string;
  name: string;
  code: string;
  readinessScore: number;
  openRisks: number;
  overdueTasks: number;
  activeCycle?: string;
}

interface OrgCollege {
  id: string;
  name: string;
  code: string;
  readinessScore: number;
  openRisks: number;
  overdueTasks: number;
  departmentCount: number;
  departments: OrgDepartment[];
}

interface OrgTreeResponse {
  success: boolean;
  group: { id: string; name: string; code: string };
  colleges: OrgCollege[];
}

export default function ScopeSelectionPage() {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const user = useSelector(selectCurrentUser);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [colleges, setColleges] = useState<OrgCollege[]>([]);
  const [groupName, setGroupName] = useState<string>('JSPM & TSSM Educational Trust / Group of Institutes, Pune');

  // Step state: 1 = choose college, 2 = choose department
  const [step, setStep] = useState<number>(1);
  const [selectedCollege, setSelectedCollege] = useState<OrgCollege | null>(null);

  const role = user?.role?.toLowerCase() || 'faculty';
  const isDirector = role === 'director';
  const isCoordinatorOrPrincipal = role === 'coordinator' || role === 'principal';
  const isHOD = role === 'hod';

  useEffect(() => {
    async function fetchOrgTree() {
      try {
        setLoading(true);
        const token = localStorage.getItem('accreditiq_token') || localStorage.getItem('token');
        const res = await fetch(`${API_BASE}/api/org/tree`, {
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
        });

        if (!res.ok) throw new Error('Failed to load institutional hierarchy.');
        const data: OrgTreeResponse = await res.json();

        if (data.success) {
          setColleges(data.colleges || []);
          if (data.group?.name) setGroupName(data.group.name);

          // If Coordinator/Principal, default to their college and jump directly to department selection
          if (isCoordinatorOrPrincipal && data.colleges.length > 0) {
            setSelectedCollege(data.colleges[0]);
            setStep(2);
          } else if (isHOD && data.colleges.length > 0) {
            const firstDept = data.colleges[0].departments[0];
            if (firstDept) {
              handleSelectDepartment(data.colleges[0], firstDept);
            }
          }
        }
      } catch (err: any) {
        setError(err.message || 'Error fetching organizational hierarchy.');
      } finally {
        setLoading(false);
      }
    }

    fetchOrgTree();
  }, [role]);

  function handleSelectCollege(col: OrgCollege) {
    setSelectedCollege(col);
    setStep(2);
  }

  function handleSelectDepartment(col: OrgCollege, dept: OrgDepartment | null) {
    const scopeData = {
      collegeId: col.id,
      collegeName: col.name,
      departmentId: dept ? dept.id : 'all',
      departmentName: dept ? dept.name : 'All Departments (Portfolio)',
      academicYear: dept?.activeCycle || '2024-25',
    };

    localStorage.setItem('accreditiq_last_scope', JSON.stringify(scopeData));
    dispatch(setActiveScope(scopeData));
    if (dept) dispatch(setDepartment(dept.name));

    if (!dept) {
      if (isDirector || role === 'principal') {
        navigate('/exec');
      } else {
        navigate('/director');
      }
    } else {
      if (isDirector || role === 'principal') {
        navigate(`/exec/${dept.id || dept.code}`);
      } else {
        navigate(`/d/${dept.id || dept.code}`);
      }
    }
  }

  const handleLogout = () => {
    dispatch(logout());
    navigate('/login');
  };

  if (loading) {
    return (
      <div
        className="min-h-screen flex flex-col items-center justify-center p-6 text-center"
        style={{
          backgroundColor: '#F7F6F2',
          backgroundImage: 'radial-gradient(circle, rgba(107, 114, 128, 0.3) 1.2px, transparent 1.2px)',
          backgroundSize: '8px 8px',
        }}
      >
        <div className="w-12 h-12 border-4 border-black border-t-[#E8C547] rounded-full animate-spin mb-4 shadow-[3px_3px_0px_#000]" />
        <h2 className="text-lg font-black text-black uppercase tracking-tight">
          Loading Institutional Scope...
        </h2>
        <p className="text-xs text-slate-600 mt-1 font-semibold">
          Resolving organizational nodes and NBA readiness metrics
        </p>
      </div>
    );
  }

  if (error) {
    return (
      <div
        className="min-h-screen flex flex-col items-center justify-center p-6 text-center"
        style={{
          backgroundColor: '#F7F6F2',
          backgroundImage: 'radial-gradient(circle, rgba(107, 114, 128, 0.3) 1.2px, transparent 1.2px)',
          backgroundSize: '8px 8px',
        }}
      >
        <div className="p-6 bg-[#FECDD3] border-2 border-black rounded-2xl shadow-[5px_5px_0px_#000] text-black max-w-md space-y-3">
          <div className="text-base font-black uppercase">Institutional Access Notice</div>
          <p className="text-xs font-semibold text-rose-950">{error}</p>
          <button
            onClick={() => window.location.reload()}
            className="px-4 py-2 bg-black text-white text-xs font-bold rounded-lg border border-black hover:bg-slate-800 transition-colors"
          >
            Retry Connection
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      className="min-h-screen flex flex-col text-slate-900"
      style={{
        backgroundColor: '#F7F6F2',
        backgroundImage: 'radial-gradient(circle, rgba(107, 114, 128, 0.3) 1.2px, transparent 1.2px)',
        backgroundSize: '8px 8px',
      }}
    >
      {/* Neo-brutalist Sticky Mini-Header matching Landing Page */}
      <header className="sticky top-0 z-40 bg-[#F7F6F2] border-b-2 border-black px-6 py-3.5">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3 cursor-pointer" onClick={() => navigate('/')}>
            <img src="/accreditiq-logo.png" alt="AccreditIQ Logo" className="h-9 w-auto object-contain" />
            <span className="font-black text-lg text-black tracking-tight uppercase">AccreditIQ</span>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden sm:inline-block text-xs font-bold px-3 py-1 bg-white border-2 border-black rounded-lg shadow-[2px_2px_0px_#000]">
              User: <span className="capitalize">{user?.name || user?.role}</span>
            </span>
            <button
              onClick={handleLogout}
              className="px-3 py-1.5 bg-[#FEF08A] hover:bg-[#FDE047] text-black text-xs font-extrabold uppercase tracking-wider rounded-lg border-2 border-black shadow-[2px_2px_0px_#000] hover:translate-x-[-1px] hover:translate-y-[-1px] hover:shadow-[3px_3px_0px_#000] active:translate-x-[0px] active:translate-y-[0px] transition-all"
            >
              Sign Out
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col items-center justify-center p-4 sm:p-8">
        <div className="w-full max-w-5xl">
          {/* Header Banner */}
          <div className="text-center mb-8 space-y-3">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#E8C547] border-2 border-black text-black text-xs font-black tracking-wide shadow-[3px_3px_0px_#000]">
              <span>🏢</span>
              <span>{groupName}</span>
            </div>

            <h1 className="text-3xl md:text-5xl font-black text-black uppercase tracking-tight">
              {step === 1 ? 'Select College to Audit' : `Select Department — ${selectedCollege?.name}`}
            </h1>

            <p className="text-xs md:text-sm text-slate-700 font-medium max-w-xl mx-auto leading-relaxed">
              {step === 1
                ? 'As NBA Director, select an institution within the group to inspect accreditation progress and compliance indicators.'
                : 'Select a departmental accreditation workspace to view readiness, live faculty allocations, and calendar deadlines.'}
            </p>

            {/* Breadcrumb Stepper */}
            {isDirector && (
              <div className="flex items-center justify-center gap-2 pt-2">
                <button
                  onClick={() => setStep(1)}
                  className={`px-4 py-1.5 rounded-lg text-xs font-black uppercase tracking-wider border-2 border-black transition-all ${
                    step === 1
                      ? 'bg-[#E8C547] text-black shadow-[3px_3px_0px_#000] scale-105'
                      : 'bg-white text-slate-700 shadow-[2px_2px_0px_#000] hover:bg-slate-100'
                  }`}
                >
                  1. Choose College
                </button>
                <span className="font-black text-black">&rarr;</span>
                <div
                  className={`px-4 py-1.5 rounded-lg text-xs font-black uppercase tracking-wider border-2 transition-all ${
                    step === 2
                      ? 'bg-[#E8C547] text-black border-black shadow-[3px_3px_0px_#000] scale-105'
                      : 'bg-white/60 text-slate-400 border-black/40 shadow-none'
                  }`}
                >
                  2. Choose Department
                </div>
              </div>
            )}
          </div>

          {/* STEP 1: CHOOSE COLLEGE */}
          {step === 1 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {colleges.map((col) => (
                <div
                  key={col.id}
                  onClick={() => handleSelectCollege(col)}
                  className="bg-white rounded-2xl border-2 border-black p-6 shadow-[5px_5px_0px_#000] hover:translate-x-[-3px] hover:translate-y-[-3px] hover:shadow-[8px_8px_0px_#000] active:translate-x-[0px] active:translate-y-[0px] active:shadow-[3px_3px_0px_#000] transition-all cursor-pointer flex flex-col justify-between group"
                >
                  <div>
                    {/* Top Row: Title & Readiness Pill */}
                    <div className="flex items-start justify-between gap-3 mb-4">
                      <div className="flex-1">
                        <h3 className="text-lg font-black text-black group-hover:text-[#2563EB] transition-colors leading-snug">
                          {col.name}
                        </h3>
                        <div className="text-xs font-mono font-bold text-slate-500 mt-1 uppercase tracking-wider">
                          {col.code}
                        </div>
                      </div>

                      <div className="flex flex-col items-end">
                        <div className="flex items-baseline gap-1">
                          <span className="text-3xl font-black text-black tabular-nums">
                            {col.readinessScore}%
                          </span>
                        </div>
                        <span className="mt-1 px-2 py-0.5 rounded-full border-2 border-black bg-[#D4F5E6] text-emerald-950 text-[10px] font-black uppercase tracking-wider shadow-[1.5px_1.5px_0px_#000]">
                          Readiness
                        </span>
                      </div>
                    </div>

                    {/* 3 Neo-brutalist Stat Boxes */}
                    <div className="grid grid-cols-3 gap-3 my-4">
                      {/* Box 1: Departments */}
                      <div className="bg-[#F7F6F2] border-2 border-black rounded-xl p-3 text-center shadow-[2px_2px_0px_#000]">
                        <div className="text-xl font-black text-black">{col.departmentCount}</div>
                        <div className="text-[10px] font-extrabold text-slate-600 uppercase tracking-tight mt-0.5">
                          Departments
                        </div>
                      </div>

                      {/* Box 2: Open Risks */}
                      <div className="bg-[#FEF08A] border-2 border-black rounded-xl p-3 text-center shadow-[2px_2px_0px_#000]">
                        <div className="text-xl font-black text-amber-950">{col.openRisks}</div>
                        <div className="text-[10px] font-extrabold text-amber-900 uppercase tracking-tight mt-0.5">
                          Open Risks
                        </div>
                      </div>

                      {/* Box 3: Overdue */}
                      <div className="bg-[#FECDD3] border-2 border-black rounded-xl p-3 text-center shadow-[2px_2px_0px_#000]">
                        <div className="text-xl font-black text-rose-950">{col.overdueTasks}</div>
                        <div className="text-[10px] font-extrabold text-rose-900 uppercase tracking-tight mt-0.5">
                          Overdue
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Card Footer Action Bar */}
                  <div className="pt-3 border-t-2 border-slate-100 flex items-center justify-between text-xs font-black">
                    <span className="text-black group-hover:text-[#2563EB] flex items-center gap-1.5 transition-colors">
                      Inspect Departments &rarr;
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full border-2 border-black bg-[#E6D4F5] text-purple-950 text-[10px] font-black uppercase tracking-wider shadow-[1.5px_1.5px_0px_#000]">
                      NBA Tier-II UG
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* STEP 2: CHOOSE DEPARTMENT */}
          {step === 2 && selectedCollege && (
            <div className="flex flex-col gap-5">
              {/* Back to Colleges Button (For Director) */}
              {isDirector && (
                <button
                  onClick={() => setStep(1)}
                  className="self-start inline-flex items-center gap-2 px-3.5 py-1.5 bg-white border-2 border-black rounded-xl text-xs font-black shadow-[3px_3px_0px_#000] hover:translate-x-[-1px] hover:translate-y-[-1px] hover:shadow-[4px_4px_0px_#000] active:translate-x-[0px] active:translate-y-[0px] transition-all"
                >
                  &larr; Back to Colleges
                </button>
              )}

              {/* Option: All Departments (Portfolio Overview Mode) */}
              {(isDirector || isCoordinatorOrPrincipal) && (
                <div
                  onClick={() => handleSelectDepartment(selectedCollege, null)}
                  className="bg-[#E8C547] text-black border-2 border-black rounded-2xl p-6 shadow-[5px_5px_0px_#000] hover:translate-x-[-2px] hover:translate-y-[-2px] hover:shadow-[8px_8px_0px_#000] active:translate-x-[0px] active:translate-y-[0px] active:shadow-[3px_3px_0px_#000] transition-all cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <span className="inline-block px-2.5 py-0.5 rounded-full bg-black text-white text-[10px] font-black uppercase tracking-wider">
                      Executive Portfolio View
                    </span>
                    <h3 className="text-xl font-black text-black uppercase">
                      All Departments Overview & Heatmap
                    </h3>
                    <p className="text-xs font-semibold text-slate-800 max-w-xl">
                      Cross-departmental comparison, aggregate readiness across Criteria 1-9, and institutional risk matrix.
                    </p>
                  </div>

                  <div className="px-5 py-2.5 bg-white text-black border-2 border-black rounded-xl text-xs font-black uppercase tracking-wider shadow-[3px_3px_0px_#000] whitespace-nowrap self-start sm:self-auto">
                    Open Portfolio &rarr;
                  </div>
                </div>
              )}

              {/* Individual Department Cards Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {selectedCollege.departments.map((dept) => (
                  <div
                    key={dept.id}
                    onClick={() => handleSelectDepartment(selectedCollege, dept)}
                    className="bg-white rounded-2xl border-2 border-black p-5 shadow-[4px_4px_0px_#000] hover:translate-x-[-2px] hover:translate-y-[-2px] hover:shadow-[7px_7px_0px_#000] active:translate-x-[0px] active:translate-y-[0px] active:shadow-[2px_2px_0px_#000] transition-all cursor-pointer flex flex-col justify-between group"
                  >
                    <div>
                      {/* Department Name & Readiness */}
                      <div className="flex items-start justify-between gap-2 mb-3">
                        <div className="flex-1">
                          <h4 className="text-base font-black text-black group-hover:text-[#2563EB] transition-colors leading-snug">
                            {dept.name}
                          </h4>
                          <span className="text-xs font-mono font-bold text-slate-500 uppercase tracking-wider">
                            {dept.code}
                          </span>
                        </div>
                        <div className="text-right flex flex-col items-end">
                          <span className="text-2xl font-black text-black tabular-nums">
                            {dept.readinessScore}%
                          </span>
                          <span className="px-2 py-0.5 rounded-full border-2 border-black bg-[#D4F5E6] text-emerald-950 text-[9px] font-black uppercase tracking-wider shadow-[1px_1px_0px_#000]">
                            Readiness
                          </span>
                        </div>
                      </div>

                      {/* Stat badges */}
                      <div className="grid grid-cols-2 gap-3 my-3">
                        <div className="bg-[#FEF08A] border-2 border-black rounded-xl p-2.5 text-center shadow-[2px_2px_0px_#000]">
                          <div className="text-base font-black text-amber-950">{dept.openRisks} Risks</div>
                          <div className="text-[10px] font-bold text-amber-900 uppercase">Action Required</div>
                        </div>

                        <div className="bg-[#FECDD3] border-2 border-black rounded-xl p-2.5 text-center shadow-[2px_2px_0px_#000]">
                          <div className="text-base font-black text-rose-950">{dept.overdueTasks} Overdue</div>
                          <div className="text-[10px] font-bold text-rose-900 uppercase">Past Deadline</div>
                        </div>
                      </div>
                    </div>

                    {/* Bottom Action */}
                    <div className="pt-3 border-t-2 border-slate-100 flex items-center justify-between text-xs font-black">
                      <span className="text-black group-hover:text-[#2563EB] transition-colors">
                        Enter Dashboard &rarr;
                      </span>
                      <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded border border-black bg-[#F7F6F2]">
                        Cycle {dept.activeCycle || '2024-25'}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
