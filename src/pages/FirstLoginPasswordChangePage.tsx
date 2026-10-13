import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { API_BASE } from '@/config/api';

export default function FirstLoginPasswordChangePage() {
  const navigate = useNavigate();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const meetsLength = newPassword.length >= 8;
  const meetsUpper = /[A-Z]/.test(newPassword);
  const meetsLower = /[a-z]/.test(newPassword);
  const meetsNumber = /[0-9]/.test(newPassword);
  const passwordsMatch = newPassword === confirmPassword && newPassword.length > 0;
  const isFormValid = meetsLength && meetsUpper && meetsLower && meetsNumber && passwordsMatch;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!isFormValid) {
      setError('Please satisfy all password complexity requirements.');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const tempToken = localStorage.getItem('accreditiq_temp_token');
      const res = await fetch(`${API_BASE}/api/auth/change-password`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(tempToken ? { Authorization: `Bearer ${tempToken}` } : {}),
        },
        body: JSON.stringify({
          currentPassword,
          newPassword,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to update password');
      }

      localStorage.removeItem('accreditiq_temp_token');
      alert('Password updated successfully! Please log in with your new password.');
      navigate('/login');
    } catch (err: any) {
      setError(err.message || 'An error occurred while changing your password.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200 p-8 shadow-sm">
        <div className="text-center mb-6">
          <div className="w-12 h-12 bg-amber-50 text-amber-600 rounded-2xl flex items-center justify-center mx-auto mb-3 text-xl font-bold border border-amber-200">
            🔒
          </div>
          <h2 className="text-xl font-black text-slate-900 tracking-tight">Set Permanent Password</h2>
          <p className="text-xs text-slate-500 mt-1">
            This is your first login with temporary credentials. Choose a new secure password to proceed.
          </p>
        </div>

        {error && (
          <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-xl mb-4 font-medium">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div>
            <label className="text-xs font-bold text-slate-700 block mb-1">Temporary / Current Password</label>
            <input
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="Enter temporary password"
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:outline-none focus:border-blue-500 bg-slate-50 text-slate-900"
              required
            />
          </div>

          <div>
            <label className="text-xs font-bold text-slate-700 block mb-1">New Password</label>
            <input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="At least 8 characters"
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:outline-none focus:border-blue-500 bg-slate-50 text-slate-900"
              required
            />
          </div>

          <div>
            <label className="text-xs font-bold text-slate-700 block mb-1">Confirm New Password</label>
            <input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter new password"
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:outline-none focus:border-blue-500 bg-slate-50 text-slate-900"
              required
            />
          </div>

          {/* Complexity indicators */}
          <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 text-[11px] flex flex-col gap-1.5">
            <span className="font-bold text-slate-600 mb-0.5">Password Requirements:</span>
            <span className={meetsLength ? 'text-emerald-600 font-semibold' : 'text-slate-400'}>
              {meetsLength ? '✓' : '•'} At least 8 characters
            </span>
            <span className={meetsUpper ? 'text-emerald-600 font-semibold' : 'text-slate-400'}>
              {meetsUpper ? '✓' : '•'} At least one uppercase letter (A-Z)
            </span>
            <span className={meetsLower ? 'text-emerald-600 font-semibold' : 'text-slate-400'}>
              {meetsLower ? '✓' : '•'} At least one lowercase letter (a-z)
            </span>
            <span className={meetsNumber ? 'text-emerald-600 font-semibold' : 'text-slate-400'}>
              {meetsNumber ? '✓' : '•'} At least one digit (0-9)
            </span>
            <span className={passwordsMatch ? 'text-emerald-600 font-semibold' : 'text-slate-400'}>
              {passwordsMatch ? '✓' : '•'} Passwords match
            </span>
          </div>

          <button
            type="submit"
            disabled={!isFormValid || loading}
            className={`w-full py-2.5 rounded-xl text-xs font-bold text-white transition-all shadow-sm ${
              isFormValid && !loading
                ? 'bg-blue-600 hover:bg-blue-700 cursor-pointer'
                : 'bg-slate-300 cursor-not-allowed'
            }`}
          >
            {loading ? 'Updating Password...' : 'Save Password & Continue'}
          </button>

          <button
            type="button"
            onClick={() => navigate('/login')}
            className="w-full py-2 rounded-xl text-xs font-semibold text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-colors cursor-pointer text-center"
          >
            ← Back to Login
          </button>
        </form>
      </div>
    </div>
  );
}
