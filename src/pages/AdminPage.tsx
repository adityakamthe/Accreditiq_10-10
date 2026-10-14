import React, { useState, useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import StatusBadge from '@/components/ui/StatusBadge';
import { PlusIcon, LockIcon } from '@/components/ui/Icon';
import { pushNotification } from '@/store/notificationsSlice';
import { selectCurrentUser } from '@/store/authSlice';
import type { Role, User } from '@/types';
import { API_BASE } from '@/config/api';

const ROLES = ['Admin', 'NBA_Coordinator', 'HOD', 'Faculty', 'Viewer'] as const;
const ALL_CRITERIA = ['C1', 'C2', 'C3', 'C4', 'C5', 'C6', 'C7', 'C8', 'C9', 'C10'];

const ROLE_PERMISSIONS: Record<string, string[]> = {
  Admin: ['Full system access', 'User management', 'Role assignment', 'All modules'],
  NBA_Coordinator: ['Cross-department visibility', 'Progress control', 'Audit overview', 'Export SAR'],
  HOD: ['Department-level control', 'Criterion approval', 'Faculty management'],
  Faculty: ['Assigned criterion uploads', 'Narrative editing', 'Evidence upload'],
  Viewer: ['Read-only access to all modules', 'No edit or upload permissions'],
};

export default function AdminPage() {
  const dispatch = useDispatch();
  const currentUser = useSelector(selectCurrentUser);
  const [activeTab, setActiveTab] = useState<'users' | 'roles' | 'import' | 'workflow' | 'settings'>('users');

  // Users State
  const [users, setUsers] = useState<User[]>(() =>
    currentUser ? [{ ...currentUser, assignedCriteria: [...(currentUser.assignedCriteria || [])] }] : []
  );
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editRole, setEditRole] = useState<Role>('Faculty');
  const [editCriteria, setEditCriteria] = useState<string[]>([]);

  // CSV Import State
  const [importType, setImportType] = useState<'users' | 'courses'>('users');
  const [csvContent, setCsvContent] = useState<string>('');
  const [dryRunResult, setDryRunResult] = useState<any | null>(null);
  const [importLoading, setImportLoading] = useState<boolean>(false);
  const [importSuccess, setImportSuccess] = useState<string | null>(null);

  // Workflow Approval Chain State
  const [approvalChain, setApprovalChain] = useState<string[]>([
    'Faculty',
    'ModuleCoordinator',
    'HOD',
    'Coordinator',
    'Principal',
  ]);
  const [workflowSaved, setWorkflowSaved] = useState<boolean>(false);

  // Tenant Settings State
  const [settingsLoading, setSettingsLoading] = useState<boolean>(false);
  const [settingsSaved, setSettingsSaved] = useState<boolean>(false);
  const [instSettings, setInstSettings] = useState({
    name: '',
    code: '',
    tier: 'tier2_ug',
    primaryAcademicYear: '2025-2026',
    targetAttainmentThreshold: 60,
    principalCanAuthor: false,
  });

  // Load live settings and approval chain on mount
  useEffect(() => {
    const token = localStorage.getItem('accreditiq_token') || '';

    // Fetch settings
    fetch(`${API_BASE}/api/org/settings`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => res.json())
      .then((data) => {
        if (data.success && data.data) {
          setInstSettings({
            name: data.data.name || '',
            code: data.data.code || '',
            tier: data.data.tier || 'tier2_ug',
            primaryAcademicYear: data.data.primaryAcademicYear || '2025-2026',
            targetAttainmentThreshold: data.data.targetAttainmentThreshold || 60,
            principalCanAuthor: !!data.data.principalCanAuthor,
          });
        }
      })
      .catch(() => {});

    // Fetch approval chain
    fetch(`${API_BASE}/api/approvals/chain`)
      .then((res) => res.json())
      .then((data) => {
        if (data.success && data.data?.chain) {
          setApprovalChain(data.data.chain);
        }
      })
      .catch(() => {});
  }, []);

  function openEdit(userId: string) {
    const u = users.find((x) => x.id === userId);
    if (!u) return;
    setEditingId(userId);
    setEditRole(u.role);
    setEditCriteria([...u.assignedCriteria]);
  }

  function saveEdit(userId: string) {
    const prev = users.find((x) => x.id === userId);
    if (!prev) return;
    const roleChanged = prev.role !== editRole;
    const prevCrits = new Set(prev.assignedCriteria);
    const newCrits = new Set(editCriteria);
    const added = editCriteria.filter((c) => !prevCrits.has(c));
    const removed = prev.assignedCriteria.filter((c) => !newCrits.has(c));

    setUsers((us) =>
      us.map((u) => (u.id === userId ? { ...u, role: editRole, assignedCriteria: editCriteria } : u))
    );

    if (roleChanged) {
      dispatch(
        pushNotification({
          recipientId: userId,
          type: 'role_changed',
          message: `Your role has been updated to ${editRole} by the administrator.`,
        })
      );
    }
    if (added.length > 0) {
      dispatch(
        pushNotification({
          recipientId: userId,
          type: 'criteria_assigned',
          message: `You have been assigned ${added.join(', ')} — please review your criteria.`,
        })
      );
    }
    if (removed.length > 0) {
      dispatch(
        pushNotification({
          recipientId: userId,
          type: 'criteria_assigned',
          message: `Criteria ${removed.join(', ')} have been unassigned from you.`,
        })
      );
    }

    setEditingId(null);
  }

  function toggleCrit(c: string) {
    setEditCriteria((prev) => (prev.includes(c) ? prev.filter((x) => x !== c) : [...prev, c]));
  }

  // Parse CSV to objects
  function parseCsv(text: string) {
    const lines = text.trim().split('\n');
    if (lines.length <= 1) return [];
    const headers = lines[0].split(',').map((h) => h.trim().replace(/^["']|["']$/g, ''));
    const rows = [];

    for (let i = 1; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line) continue;
      const values = line.split(',').map((v) => v.trim().replace(/^["']|["']$/g, ''));
      const obj: Record<string, string> = {};
      headers.forEach((h, idx) => {
        obj[h] = values[idx] || '';
      });
      rows.push(obj);
    }
    return rows;
  }

  // Handle CSV Validate (Dry-run)
  async function handleCsvValidate() {
    setImportLoading(true);
    setDryRunResult(null);
    setImportSuccess(null);
    const token = localStorage.getItem('accreditiq_token') || '';

    try {
      const parsedRows = parseCsv(csvContent);
      if (parsedRows.length === 0) {
        throw new Error('CSV has no valid data rows.');
      }

      const endpoint =
        importType === 'users' ? `${API_BASE}/api/admin/users/bulk` : `${API_BASE}/api/academic/courses/bulk`;

      const payload =
        importType === 'users' ? { users: parsedRows, dryRun: true } : { courses: parsedRows, dryRun: true };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      setDryRunResult(data);
    } catch (err: any) {
      setDryRunResult({ success: false, error: err.message });
    } finally {
      setImportLoading(false);
    }
  }

  // Handle CSV Commit
  async function handleCsvCommit() {
    setImportLoading(true);
    setImportSuccess(null);
    const token = localStorage.getItem('accreditiq_token') || '';

    try {
      const parsedRows = parseCsv(csvContent);
      const endpoint =
        importType === 'users' ? `${API_BASE}/api/admin/users/bulk` : `${API_BASE}/api/academic/courses/bulk`;

      const payload =
        importType === 'users' ? { users: parsedRows, dryRun: false } : { courses: parsedRows, dryRun: false };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Commit failed.');
      }

      setImportSuccess(data.message || `Successfully imported ${data.insertedCount || 'all'} records!`);
      setDryRunResult(null);
      setCsvContent('');
    } catch (err: any) {
      alert(`Import error: ${err.message}`);
    } finally {
      setImportLoading(false);
    }
  }

  // Save Workflow Approval Chain
  async function handleSaveWorkflow() {
    const token = localStorage.getItem('accreditiq_token') || '';
    try {
      const res = await fetch(`${API_BASE}/api/approvals/chain`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ chain: approvalChain }),
      });
      const data = await res.json();
      if (data.success) {
        setWorkflowSaved(true);
        setTimeout(() => setWorkflowSaved(false), 3000);
      }
    } catch (err: any) {
      alert(`Failed to save workflow: ${err.message}`);
    }
  }

  // Save Tenant Settings
  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    setSettingsLoading(true);
    setSettingsSaved(false);
    const token = localStorage.getItem('accreditiq_token') || '';

    try {
      const res = await fetch(`${API_BASE}/api/org/settings`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(instSettings),
      });
      const data = await res.json();
      if (data.success) {
        setSettingsSaved(true);
        setTimeout(() => setSettingsSaved(false), 3000);
      } else {
        alert(data.error || 'Failed to update settings');
      }
    } catch (err: any) {
      alert(`Settings update error: ${err.message}`);
    } finally {
      setSettingsLoading(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      {/* Tabs */}
      <div className="flex border-b border-slate-200 dark:border-slate-800">
        {(['users', 'roles', 'import', 'workflow', 'settings'] as const).map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className="px-5 py-2.5 text-sm font-semibold capitalize transition-colors"
            style={{
              color: activeTab === tab ? 'var(--accent)' : 'var(--text-muted)',
              borderBottom: activeTab === tab ? '2px solid var(--accent)' : '2px solid transparent',
              marginBottom: -2,
              backgroundColor: 'transparent',
            }}
          >
            {tab === 'import' ? 'CSV Import Centre' : tab === 'workflow' ? 'Approval Chain' : tab}
          </button>
        ))}
      </div>

      {/* USERS TAB */}
      {activeTab === 'users' && (
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              {users.length} users registered
            </p>
            <button
              onClick={() => setActiveTab('import')}
              className="btn-primary flex items-center gap-1.5 text-xs"
            >
              <PlusIcon className="w-3.5 h-3.5" /> Bulk Import via CSV
            </button>
          </div>

          <div className="card overflow-hidden">
            <table className="inst-table">
              <thead>
                <tr>
                  <th>User</th>
                  <th>Role</th>
                  <th>Department</th>
                  <th>Assigned Criteria</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {users.map((user, i) => (
                  <React.Fragment key={user.id}>
                    <tr
                      style={{
                        backgroundColor: i % 2 === 0 ? 'var(--bg-surface)' : 'var(--bg-row-alt)',
                      }}
                    >
                      <td>
                        <div className="flex items-center gap-2">
                          <div
                            className="w-7 h-7 rounded-full flex items-center justify-center text-white text-[10px] font-bold flex-shrink-0"
                            style={{ background: 'linear-gradient(135deg, #2563EB, #4F46E5)' }}
                          >
                            {user.avatarInitials}
                          </div>
                          <div>
                            <span className="font-medium" style={{ color: 'var(--text-primary)' }}>
                              {user.name}
                            </span>
                            <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                              {user.email}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td>
                        <StatusBadge status={user.role} variant="role" />
                      </td>
                      <td style={{ color: 'var(--text-secondary)' }}>{user.department ?? '—'}</td>
                      <td>
                        <div className="flex flex-wrap gap-1">
                          {user.assignedCriteria.slice(0, 4).map((c) => (
                            <span key={c} className="badge badge-info">
                              {c}
                            </span>
                          ))}
                          {user.assignedCriteria.length > 4 && (
                            <span className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                              +{user.assignedCriteria.length - 4}
                            </span>
                          )}
                          {user.assignedCriteria.length === 0 && (
                            <span className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                              None
                            </span>
                          )}
                        </div>
                      </td>
                      <td>
                        <span className="badge badge-success">Active</span>
                      </td>
                      <td>
                        <button
                          className="text-xs font-semibold mr-3"
                          style={{ color: 'var(--accent)' }}
                          onClick={() => (editingId === user.id ? setEditingId(null) : openEdit(user.id))}
                        >
                          {editingId === user.id ? 'Cancel' : 'Edit'}
                        </button>
                      </td>
                    </tr>

                    {editingId === user.id && (
                      <tr key={`${user.id}-edit`} style={{ backgroundColor: 'rgba(37,99,235,0.06)' }}>
                        <td colSpan={6} style={{ padding: '12px 16px' }}>
                          <div className="flex flex-wrap gap-6 items-start">
                            <div>
                              <p
                                className="text-[10px] font-bold uppercase tracking-wider mb-1.5"
                                style={{ color: 'var(--text-muted)' }}
                              >
                                Role
                              </p>
                              <select
                                value={editRole}
                                onChange={(e) => setEditRole(e.target.value as Role)}
                                className="text-xs rounded px-2 py-1.5 focus:outline-none"
                                style={{
                                  background: 'var(--bg-surface)',
                                  border: '1px solid var(--border)',
                                  color: 'var(--text-primary)',
                                }}
                              >
                                {ROLES.map((r) => (
                                  <option key={r} value={r}>
                                    {r}
                                  </option>
                                ))}
                              </select>
                            </div>

                            <div>
                              <p
                                className="text-[10px] font-bold uppercase tracking-wider mb-1.5"
                                style={{ color: 'var(--text-muted)' }}
                              >
                                Assigned Criteria
                              </p>
                              <div className="flex flex-wrap gap-1.5">
                                {ALL_CRITERIA.map((c) => (
                                  <label
                                    key={c}
                                    className="flex items-center gap-1 cursor-pointer text-xs px-2 py-1 rounded"
                                    style={{
                                      background: editCriteria.includes(c)
                                        ? 'rgba(37,99,235,0.2)'
                                        : 'var(--bg-surface)',
                                      border: `1px solid ${
                                        editCriteria.includes(c) ? '#2563EB' : 'var(--border)'
                                      }`,
                                      color: editCriteria.includes(c) ? '#93C5FD' : 'var(--text-secondary)',
                                    }}
                                  >
                                    <input
                                      type="checkbox"
                                      checked={editCriteria.includes(c)}
                                      onChange={() => toggleCrit(c)}
                                      className="w-3 h-3"
                                      style={{ accentColor: '#2563EB' }}
                                    />
                                    {c}
                                  </label>
                                ))}
                              </div>
                            </div>

                            <div className="flex items-end">
                              <button
                                onClick={() => saveEdit(user.id)}
                                className="btn-primary text-xs px-4 py-1.5"
                              >
                                Save & Notify
                              </button>
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ROLES TAB */}
      {activeTab === 'roles' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {ROLES.map((role) => (
            <div key={role} className="card p-4 flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <StatusBadge status={role} variant="role" />
                <LockIcon className="w-4 h-4" style={{ color: 'var(--text-muted)' }} />
              </div>
              <div className="flex flex-col gap-1.5">
                {ROLE_PERMISSIONS[role]?.map((perm, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <div
                      className="w-1.5 h-1.5 rounded-full flex-shrink-0"
                      style={{ backgroundColor: 'var(--accent)' }}
                    />
                    <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                      {perm}
                    </span>
                  </div>
                ))}
              </div>
              <div
                className="text-[10px] pt-2"
                style={{ borderTop: '1px solid var(--border)', color: 'var(--text-muted)' }}
              >
                {users.filter((u) => u.role === role).length} users assigned
              </div>
            </div>
          ))}
        </div>
      )}

      {/* CSV IMPORT TAB */}
      {activeTab === 'import' && (
        <div className="flex flex-col gap-4 max-w-4xl">
          <div className="card p-5 space-y-4">
            <div className="flex items-center justify-between border-b pb-3 border-slate-200 dark:border-slate-800">
              <div>
                <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">
                  Universal CSV Import Centre
                </h3>
                <p className="text-xs text-slate-500">
                  Batch import users, faculty profiles, or curricula with automated dry-run verification.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setImportType('users');
                    setCsvContent(
                      'name,email,role,departmentCode\nDr. Sneha Patil,sneha.patil@inst.edu,faculty,CSE\nProf. Rohan Joshi,rohan.joshi@inst.edu,faculty,ETC'
                    );
                  }}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                    importType === 'users' ? 'bg-blue-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-400'
                  }`}
                >
                  Users & Faculty CSV
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setImportType('courses');
                    setCsvContent(
                      'code,title,semester,programCode,academicYear\nCS301,Data Structures & Algorithms,3,CSE,2025-2026\nEC302,Digital Signal Processing,4,ETC,2025-2026'
                    );
                  }}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                    importType === 'courses' ? 'bg-blue-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-400'
                  }`}
                >
                  Courses & Curricula CSV
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1 text-slate-600 dark:text-slate-300">
                Paste CSV Content (with Header Row)
              </label>
              <textarea
                rows={6}
                value={csvContent}
                onChange={(e) => setCsvContent(e.target.value)}
                placeholder="Paste CSV rows here..."
                className="w-full font-mono text-xs p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 focus:outline-none focus:border-blue-500"
              />
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                disabled={importLoading || !csvContent.trim()}
                onClick={handleCsvValidate}
                className="px-4 py-2 bg-slate-800 dark:bg-slate-700 hover:bg-slate-900 text-white text-xs font-semibold rounded-xl shadow-sm transition-all"
              >
                {importLoading ? 'Validating...' : '🔍 Dry-Run Validation'}
              </button>
              {dryRunResult?.validCount > 0 && dryRunResult?.errorCount === 0 && (
                <button
                  type="button"
                  disabled={importLoading}
                  onClick={handleCsvCommit}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-sm transition-all"
                >
                  🚀 Commit Import ({dryRunResult.validCount} Records)
                </button>
              )}
            </div>

            {importSuccess && (
              <div className="p-3 bg-emerald-50 dark:bg-emerald-900/30 border border-emerald-500/30 rounded-xl text-xs text-emerald-700 dark:text-emerald-300">
                ✅ {importSuccess}
              </div>
            )}

            {dryRunResult && (
              <div className="mt-4 p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 space-y-3">
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span>Dry-Run Report:</span>
                  <div className="flex gap-3">
                    <span className="text-emerald-500">Valid: {dryRunResult.validCount ?? 0}</span>
                    <span className="text-rose-500">Errors: {dryRunResult.errorCount ?? (dryRunResult.errors?.length || 0)}</span>
                  </div>
                </div>

                {dryRunResult.errors?.length > 0 && (
                  <div className="space-y-1">
                    <p className="text-[11px] font-bold text-rose-400">Issues detected:</p>
                    {dryRunResult.errors.map((err: any, idx: number) => (
                      <div key={idx} className="text-[11px] text-rose-500 bg-rose-500/10 px-2 py-1 rounded">
                        Row {err.row}: {err.message}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* APPROVAL WORKFLOW CHAIN TAB */}
      {activeTab === 'workflow' && (
        <div className="flex flex-col gap-4 max-w-2xl">
          <div className="card p-5 space-y-4">
            <div>
              <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">
                SAR Sign-Off Workflow Chain
              </h3>
              <p className="text-xs text-slate-500">
                Configure the sequence of administrative approvals required for criterion sign-off.
              </p>
            </div>

            <div className="space-y-2">
              {approvalChain.map((tier, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs"
                >
                  <div className="flex items-center gap-3">
                    <span className="w-5 h-5 rounded-full bg-blue-600 text-white font-bold flex items-center justify-center text-[10px]">
                      {idx + 1}
                    </span>
                    <span className="font-semibold text-slate-800 dark:text-slate-200">{tier}</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => {
                        const copy = [...approvalChain];
                        const temp = copy[idx - 1];
                        copy[idx - 1] = copy[idx];
                        copy[idx] = temp;
                        setApprovalChain(copy);
                      }}
                      className="p-1 px-2 text-xs bg-slate-200 dark:bg-slate-700 rounded hover:bg-slate-300 disabled:opacity-30"
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      disabled={idx === approvalChain.length - 1}
                      onClick={() => {
                        const copy = [...approvalChain];
                        const temp = copy[idx + 1];
                        copy[idx + 1] = copy[idx];
                        copy[idx] = temp;
                        setApprovalChain(copy);
                      }}
                      className="p-1 px-2 text-xs bg-slate-200 dark:bg-slate-700 rounded hover:bg-slate-300 disabled:opacity-30"
                    >
                      ↓
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={handleSaveWorkflow}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl transition-all shadow-sm"
              >
                Save Approval Chain
              </button>
              {workflowSaved && (
                <span className="text-xs text-emerald-500 font-semibold">
                  ✓ Workflow chain saved successfully!
                </span>
              )}
            </div>
          </div>
        </div>
      )}

      {/* SETTINGS TAB */}
      {activeTab === 'settings' && (
        <form onSubmit={handleSaveSettings} className="flex flex-col gap-4 max-w-2xl">
          <div className="card p-5 space-y-4">
            <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">
              Institution & Accreditation Settings
            </h3>

            <div>
              <label className="block text-xs font-semibold mb-1 text-slate-600 dark:text-slate-300">
                Institution Legal Name
              </label>
              <input
                type="text"
                value={instSettings.name}
                onChange={(e) => setInstSettings({ ...instSettings, name: e.target.value })}
                className="w-full text-xs p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1 text-slate-600 dark:text-slate-300">
                  Institution Code
                </label>
                <input
                  type="text"
                  value={instSettings.code}
                  onChange={(e) => setInstSettings({ ...instSettings, code: e.target.value.toUpperCase() })}
                  className="w-full text-xs p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 uppercase"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1 text-slate-600 dark:text-slate-300">
                  Active SAR Academic Year
                </label>
                <input
                  type="text"
                  value={instSettings.primaryAcademicYear}
                  onChange={(e) => setInstSettings({ ...instSettings, primaryAcademicYear: e.target.value })}
                  className="w-full text-xs p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1 text-slate-600 dark:text-slate-300">
                  NBA Tier
                </label>
                <select
                  value={instSettings.tier}
                  onChange={(e) => setInstSettings({ ...instSettings, tier: e.target.value })}
                  className="w-full text-xs p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
                >
                  <option value="tier2_ug">NBA Tier-II (Affiliated UG Engineering)</option>
                  <option value="tier1_ug">NBA Tier-I (Autonomous UG)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1 text-slate-600 dark:text-slate-300">
                  Target Attainment Threshold (%)
                </label>
                <input
                  type="number"
                  min={40}
                  max={100}
                  value={instSettings.targetAttainmentThreshold}
                  onChange={(e) =>
                    setInstSettings({ ...instSettings, targetAttainmentThreshold: parseInt(e.target.value) || 60 })
                  }
                  className="w-full text-xs p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
                />
              </div>
            </div>

            <div className="flex items-center gap-2 pt-1">
              <input
                type="checkbox"
                id="principalAuth"
                checked={instSettings.principalCanAuthor}
                onChange={(e) => setInstSettings({ ...instSettings, principalCanAuthor: e.target.checked })}
                className="w-4 h-4 rounded text-blue-600"
              />
              <label htmlFor="principalAuth" className="text-xs text-slate-600 dark:text-slate-300">
                Allow Principal / Director to author criterion narratives directly
              </label>
            </div>

            <div className="pt-2 flex items-center justify-between">
              <button
                type="submit"
                disabled={settingsLoading}
                className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl transition-all shadow-sm"
              >
                {settingsLoading ? 'Saving...' : 'Save Settings'}
              </button>
              {settingsSaved && (
                <span className="text-xs text-emerald-500 font-semibold">
                  ✓ Settings updated successfully!
                </span>
              )}
            </div>
          </div>
        </form>
      )}
    </div>
  );
}
