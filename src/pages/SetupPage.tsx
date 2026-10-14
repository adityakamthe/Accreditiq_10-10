import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { API_BASE } from '@/config/api';

interface DepartmentEntry {
  name: string;
  code: string;
}

export const SetupPage: React.FC = () => {
  const navigate = useNavigate();
  const [step, setStep] = useState<number>(1);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // Form State
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [tier, setTier] = useState<'tier2_ug' | 'tier1_ug'>('tier2_ug');
  const [cycleYear, setCycleYear] = useState('2025-2026');
  const [adminName, setAdminName] = useState('');
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [departments, setDepartments] = useState<DepartmentEntry[]>([
    { name: 'Computer Science & Engineering', code: 'CSE' },
    { name: 'Electronics & Telecommunication', code: 'ETC' },
  ]);
  const [newDeptName, setNewDeptName] = useState('');
  const [newDeptCode, setNewDeptCode] = useState('');

  const addDepartment = () => {
    if (newDeptName.trim() && newDeptCode.trim()) {
      setDepartments([
        ...departments,
        { name: newDeptName.trim(), code: newDeptCode.trim().toUpperCase() },
      ]);
      setNewDeptName('');
      setNewDeptCode('');
    }
  };

  const removeDepartment = (index: number) => {
    setDepartments(departments.filter((_, i) => i !== index));
  };

  const handleBootstrap = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (adminPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (adminPassword.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/org/bootstrap`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          code: code.trim().toUpperCase(),
          tier,
          cycleYear,
          adminName: adminName.trim(),
          adminEmail: adminEmail.trim().toLowerCase(),
          adminPassword,
          departments,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Initialization failed.');
      }

      // Store JWT token and navigate to scope selection
      if (data.token) {
        localStorage.setItem('accreditiq_token', data.token);
      }
      navigate('/select-scope');
    } catch (err: any) {
      setError(err.message || 'Something went wrong during setup.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 text-slate-100 flex flex-col justify-center items-center p-4 sm:p-6 font-sans">
      <div className="w-full max-w-2xl bg-white/10 backdrop-blur-xl border border-white/20 rounded-3xl p-6 sm:p-10 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 pb-6 mb-8">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-blue-500 to-indigo-600 flex items-center justify-center font-black text-xl shadow-lg">
              IQ
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight">AccreditIQ Enterprise</h1>
              <p className="text-xs text-slate-400">Universal Institution Onboarding Wizard</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {[1, 2, 3].map((s) => (
              <div
                key={s}
                className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold transition-all ${
                  step === s
                    ? 'bg-blue-500 text-white shadow-md shadow-blue-500/40 ring-2 ring-blue-400/30'
                    : step > s
                    ? 'bg-emerald-500/30 text-emerald-300'
                    : 'bg-white/5 text-slate-500'
                }`}
              >
                {step > s ? '✓' : s}
              </div>
            ))}
          </div>
        </div>

        {error && (
          <div className="mb-6 p-4 rounded-xl bg-red-500/20 border border-red-500/40 text-red-200 text-xs flex items-center gap-2">
            <span>⚠️</span>
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleBootstrap}>
          {/* STEP 1: Institutional Identity */}
          {step === 1 && (
            <div className="space-y-4 animate-in fade-in duration-300">
              <h2 className="text-sm font-semibold text-blue-300 tracking-wide uppercase">
                Step 1: Institutional Identity
              </h2>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Full Institution / College Name *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. National Institute of Technology, Trichy"
                  className="w-full px-4 py-2.5 rounded-xl bg-black/40 border border-white/15 text-sm text-white focus:outline-none focus:border-blue-500 transition-colors"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Institutional Code / Abbreviation *
                  </label>
                  <input
                    type="text"
                    required
                    value={code}
                    onChange={(e) => setCode(e.target.value.toUpperCase())}
                    placeholder="e.g. NITT"
                    className="w-full px-4 py-2.5 rounded-xl bg-black/40 border border-white/15 text-sm text-white uppercase focus:outline-none focus:border-blue-500 transition-colors"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Accreditation Framework Tier *
                  </label>
                  <select
                    value={tier}
                    onChange={(e) => setTier(e.target.value as any)}
                    className="w-full px-4 py-2.5 rounded-xl bg-slate-900 border border-white/15 text-sm text-white focus:outline-none focus:border-blue-500 transition-colors"
                  >
                    <option value="tier2_ug">NBA Tier-II (Affiliated UG Engineering)</option>
                    <option value="tier1_ug">NBA Tier-I (Autonomous / University UG)</option>
                  </select>
                </div>
              </div>

              <div className="pt-4 flex justify-end">
                <button
                  type="button"
                  disabled={!name.trim() || !code.trim()}
                  onClick={() => setStep(2)}
                  className="px-6 py-2.5 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white rounded-xl text-xs font-bold transition-all shadow-md active:scale-98"
                >
                  Next: Scope & Departments →
                </button>
              </div>
            </div>
          )}

          {/* STEP 2: Accreditation Scope & Departments */}
          {step === 2 && (
            <div className="space-y-4 animate-in fade-in duration-300">
              <h2 className="text-sm font-semibold text-blue-300 tracking-wide uppercase">
                Step 2: SAR Scope & Departments
              </h2>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Primary NBA SAR Academic Cycle *
                </label>
                <input
                  type="text"
                  required
                  value={cycleYear}
                  onChange={(e) => setCycleYear(e.target.value)}
                  placeholder="2025-2026"
                  className="w-full px-4 py-2.5 rounded-xl bg-black/40 border border-white/15 text-sm text-white focus:outline-none focus:border-blue-500 transition-colors"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-2">
                  Accreditation Departments ({departments.length})
                </label>
                <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                  {departments.map((dept, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-xs"
                    >
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-blue-400 bg-blue-500/10 px-2 py-0.5 rounded-lg border border-blue-500/20">
                          {dept.code}
                        </span>
                        <span>{dept.name}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeDepartment(idx)}
                        className="text-slate-400 hover:text-red-400 transition-colors"
                      >
                        ✕
                      </button>
                    </div>
                  ))}
                </div>

                <div className="flex gap-2 mt-3">
                  <input
                    type="text"
                    value={newDeptCode}
                    onChange={(e) => setNewDeptCode(e.target.value.toUpperCase())}
                    placeholder="Code (e.g. MECH)"
                    className="w-28 px-3 py-2 rounded-xl bg-black/40 border border-white/15 text-xs text-white uppercase"
                  />
                  <input
                    type="text"
                    value={newDeptName}
                    onChange={(e) => setNewDeptName(e.target.value)}
                    placeholder="Department Name (e.g. Mechanical Engineering)"
                    className="flex-1 px-3 py-2 rounded-xl bg-black/40 border border-white/15 text-xs text-white"
                  />
                  <button
                    type="button"
                    onClick={addDepartment}
                    className="px-3 py-2 bg-white/10 hover:bg-white/20 text-white rounded-xl text-xs font-semibold transition-colors"
                  >
                    + Add
                  </button>
                </div>
              </div>

              <div className="pt-4 flex justify-between">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="px-5 py-2.5 bg-white/10 hover:bg-white/20 text-white rounded-xl text-xs font-semibold transition-colors"
                >
                  ← Back
                </button>
                <button
                  type="button"
                  disabled={departments.length === 0}
                  onClick={() => setStep(3)}
                  className="px-6 py-2.5 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white rounded-xl text-xs font-bold transition-all shadow-md active:scale-98"
                >
                  Next: Superadmin Account →
                </button>
              </div>
            </div>
          )}

          {/* STEP 3: Superadmin Account */}
          {step === 3 && (
            <div className="space-y-4 animate-in fade-in duration-300">
              <h2 className="text-sm font-semibold text-blue-300 tracking-wide uppercase">
                Step 3: Initial Superadmin Account
              </h2>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Administrator Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={adminName}
                  onChange={(e) => setAdminName(e.target.value)}
                  placeholder="Dr. Rajesh Kumar"
                  className="w-full px-4 py-2.5 rounded-xl bg-black/40 border border-white/15 text-sm text-white focus:outline-none focus:border-blue-500 transition-colors"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Official Email Address *
                </label>
                <input
                  type="email"
                  required
                  value={adminEmail}
                  onChange={(e) => setAdminEmail(e.target.value)}
                  placeholder="admin@institution.edu.in"
                  className="w-full px-4 py-2.5 rounded-xl bg-black/40 border border-white/15 text-sm text-white focus:outline-none focus:border-blue-500 transition-colors"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Secure Password *
                  </label>
                  <input
                    type="password"
                    required
                    value={adminPassword}
                    onChange={(e) => setAdminPassword(e.target.value)}
                    placeholder="Min 8 characters"
                    className="w-full px-4 py-2.5 rounded-xl bg-black/40 border border-white/15 text-sm text-white focus:outline-none focus:border-blue-500 transition-colors"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Confirm Password *
                  </label>
                  <input
                    type="password"
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Repeat password"
                    className="w-full px-4 py-2.5 rounded-xl bg-black/40 border border-white/15 text-sm text-white focus:outline-none focus:border-blue-500 transition-colors"
                  />
                </div>
              </div>

              <div className="pt-4 flex justify-between">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="px-5 py-2.5 bg-white/10 hover:bg-white/20 text-white rounded-xl text-xs font-semibold transition-colors"
                >
                  ← Back
                </button>
                <button
                  type="submit"
                  disabled={loading || !adminEmail || !adminPassword || !adminName}
                  className="px-6 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 disabled:opacity-50 text-white rounded-xl text-xs font-bold transition-all shadow-lg shadow-blue-500/30 active:scale-98 flex items-center gap-2"
                >
                  {loading ? (
                    <>
                      <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      Provisioning Workspace...
                    </>
                  ) : (
                    '🚀 Initialize Institution'
                  )}
                </button>
              </div>
            </div>
          )}
        </form>

        <div className="mt-8 pt-4 border-t border-white/10 flex justify-between items-center text-xs text-slate-500">
          <span>AccreditIQ Platform Engine v4.0</span>
          <button
            type="button"
            onClick={() => navigate('/login')}
            className="text-slate-400 hover:text-slate-200 transition-colors underline"
          >
            Already initialized? Go to Login
          </button>
        </div>
      </div>
    </div>
  );
};

export default SetupPage;
