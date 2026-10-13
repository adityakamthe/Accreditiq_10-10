import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { selectCurrentUser, setActiveScope } from '@/store/authSlice';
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
  const [groupName, setGroupName] = useState<string>('AccreditIQ Institutional Trust');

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
        const token = localStorage.getItem('accreditiq_token');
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
      navigate('/director');
    } else {
      navigate(`/d/${dept.id || dept.code}`);
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-6 text-center">
        <div className="w-12 h-12 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mb-4" />
        <h2 className="text-base font-bold text-slate-800">Loading Institutional Scope Hierarchy...</h2>
        <p className="text-xs text-slate-500 mt-1">Resolving organizational nodes and NBA readiness metrics</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-6 text-center">
        <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-red-700 text-sm max-w-md">
          {error}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col items-center justify-center p-4 md:p-8">
      {/* Header Container */}
      <div className="w-full max-w-4xl text-center mb-8">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-50 border border-blue-200 text-blue-700 text-xs font-semibold mb-3">
          🏢 {groupName}
        </div>
        <h1 className="text-2xl md:text-3xl font-black text-slate-900 tracking-tight">
          {step === 1 ? 'Select College to Audit' : `Select Department — ${selectedCollege?.name}`}
        </h1>
        <p className="text-xs md:text-sm text-slate-500 mt-2 max-w-lg mx-auto">
          {step === 1
            ? 'As NBA Director, select an institution within the group to inspect accreditation progress and compliance indicators.'
            : 'Select a departmental accreditation workspace to view readiness, live faculty allocations, and calendar deadlines.'}
        </p>

        {/* Breadcrumb Steps for Director */}
        {isDirector && (
          <div className="flex items-center justify-center gap-2 mt-4 text-xs font-medium text-slate-500">
            <button
              onClick={() => setStep(1)}
              className={`px-3 py-1 rounded-md transition-colors ${
                step === 1 ? 'bg-blue-600 text-white font-bold' : 'bg-slate-200 text-slate-700 hover:bg-slate-300'
              }`}
            >
              1. Choose College
            </button>
            <span>&rarr;</span>
            <div
              className={`px-3 py-1 rounded-md ${
                step === 2 ? 'bg-blue-600 text-white font-bold' : 'bg-slate-100 text-slate-400'
              }`}
            >
              2. Choose Department
            </div>
          </div>
        )}
      </div>

      {/* Step 1: Choose College (Director) */}
      {step === 1 && (
        <div className="w-full max-w-4xl grid grid-cols-1 md:grid-cols-2 gap-4">
          {colleges.map((col) => (
            <div
              key={col.id}
              onClick={() => handleSelectCollege(col)}
              className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm hover:shadow-md hover:border-blue-400 transition-all cursor-pointer flex flex-col justify-between group"
            >
              <div>
                <div className="flex items-start justify-between gap-3 mb-3">
                  <div>
                    <h3 className="text-lg font-bold text-slate-900 group-hover:text-blue-600 transition-colors">
                      {col.name}
                    </h3>
                    <div className="text-xs font-mono text-slate-400">{col.code}</div>
                  </div>
                  <div className="flex flex-col items-end">
                    <span className="text-2xl font-black text-blue-600 tabular-nums">
                      {col.readinessScore}%
                    </span>
                    <span className="text-[10px] text-slate-400 font-semibold uppercase">Readiness</span>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 py-3 border-y border-slate-100 my-4 text-center">
                  <div>
                    <div className="text-base font-bold text-slate-800">{col.departmentCount}</div>
                    <div className="text-[10px] text-slate-400 uppercase">Departments</div>
                  </div>
                  <div>
                    <div className="text-base font-bold text-amber-600">{col.openRisks}</div>
                    <div className="text-[10px] text-slate-400 uppercase">Open Risks</div>
                  </div>
                  <div>
                    <div className="text-base font-bold text-red-600">{col.overdueTasks}</div>
                    <div className="text-[10px] text-slate-400 uppercase">Overdue</div>
                  </div>
                </div>
              </div>

              <div className="mt-2 flex items-center justify-between text-xs font-semibold text-blue-600 group-hover:translate-x-1 transition-transform">
                <span>Inspect Departments &rarr;</span>
                <span className="text-[10px] bg-blue-50 px-2 py-0.5 rounded text-blue-700">NBA Tier-II UG</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Step 2: Choose Department */}
      {step === 2 && selectedCollege && (
        <div className="w-full max-w-4xl flex flex-col gap-4">
          {/* Back button if Director */}
          {isDirector && (
            <button
              onClick={() => setStep(1)}
              className="self-start text-xs font-bold text-slate-500 hover:text-slate-800 flex items-center gap-1 mb-2"
            >
              &larr; Back to Colleges
            </button>
          )}

          {/* Option: All Departments (Portfolio Mode) */}
          {(isDirector || isCoordinatorOrPrincipal) && (
            <div
              onClick={() => handleSelectDepartment(selectedCollege, null)}
              className="bg-gradient-to-r from-blue-600 to-indigo-700 text-white rounded-2xl p-5 shadow-sm hover:shadow-md transition-all cursor-pointer flex items-center justify-between"
            >
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-blue-200">Portfolio View</div>
                <div className="text-lg font-black mt-0.5">All Departments Overview & Heatmap</div>
                <div className="text-xs text-blue-100 mt-1">Cross-departmental comparison, aggregate readiness, and institutional risk matrix</div>
              </div>
              <div className="px-4 py-2 bg-white/20 hover:bg-white/30 rounded-xl text-xs font-bold transition-colors">
                Open Portfolio &rarr;
              </div>
            </div>
          )}

          {/* Department Cards Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {selectedCollege.departments.map((dept) => (
              <div
                key={dept.id}
                onClick={() => handleSelectDepartment(selectedCollege, dept)}
                className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm hover:shadow-md hover:border-blue-400 transition-all cursor-pointer flex flex-col justify-between group"
              >
                <div>
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <div>
                      <h4 className="text-base font-bold text-slate-900 group-hover:text-blue-600 transition-colors">
                        {dept.name}
                      </h4>
                      <span className="text-[11px] font-mono text-slate-400">{dept.code}</span>
                    </div>
                    <div className="text-right">
                      <span className="text-xl font-black text-blue-600 tabular-nums">
                        {dept.readinessScore}%
                      </span>
                      <div className="text-[9px] text-slate-400 font-semibold uppercase">Readiness</div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 py-2 border-t border-slate-100 mt-3 text-center">
                    <div>
                      <div className="text-xs font-bold text-amber-600">{dept.openRisks} Risks</div>
                      <div className="text-[9px] text-slate-400">Action Required</div>
                    </div>
                    <div>
                      <div className="text-xs font-bold text-red-600">{dept.overdueTasks} Overdue</div>
                      <div className="text-[9px] text-slate-400">Past Deadline</div>
                    </div>
                  </div>
                </div>

                <div className="mt-3 flex items-center justify-between text-xs font-semibold text-blue-600">
                  <span>Enter Dashboard &rarr;</span>
                  <span className="text-[10px] text-slate-400 font-mono">Cycle {dept.activeCycle || '2024-25'}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
