import React, { useEffect, useState } from 'react';
import AnimatedTabs from '@/components/ui/AnimatedTabs';
import AccessibleModal from '@/components/ui/AccessibleModal';
import { apiFetch } from '@/utils/apiClient';
import { CheckCircleIcon, PlusIcon, SparklesIcon, AuditIcon } from '@/components/ui/Icon';

interface SurveyItem {
  id: string;
  title: string;
  survey_type: string;
  status: string;
  response_count?: number;
  created_at: string;
}

interface SubmissionItem {
  id: string;
  portal_type: string;
  department_code: string;
  submitter_name: string;
  submitter_email: string;
  proof_url?: string;
  payload?: Record<string, any>;
  submitted_at?: string;
  created_at?: string;
}

export default function SurveyPortalManager() {
  const [activeTab, setActiveTab] = useState('surveys');
  const [surveys, setSurveys] = useState<SurveyItem[]>([]);
  const [submissions, setSubmissions] = useState<SubmissionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newType, setNewType] = useState('COURSE_EXIT');
  const [newQuestions, setNewQuestions] = useState(
    'Confidence applying engineering fundamentals to solve complex problems\nEffectiveness of laboratory experiments and tool usage\nReadiness for teamwork and professional ethics',
  );

  const [generatedLink, setGeneratedLink] = useState<{ label: string; url: string; expiresAt?: string } | null>(null);
  const [portalType, setPortalType] = useState<'student' | 'alumni' | 'employer'>('student');
  const [deptCode, setDeptCode] = useState('CSE');
  const [validHours, setValidHours] = useState(168);
  const [subFilter, setSubFilter] = useState('ALL');
  const [copiedMsg, setCopiedMsg] = useState<string | null>(null);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [sData, subData] = await Promise.all([
        apiFetch('/api/surveys'),
        apiFetch(`/api/surveys/portals/submissions${subFilter === 'ALL' ? '' : `?portalType=${subFilter}`}`),
      ]);
      setSurveys(sData.data || []);
      setSubmissions(subData.data || []);
    } catch (err: any) {
      setError(err.message || 'Unable to load surveys & portal submissions.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [subFilter]);

  const handleCreateSurvey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    const questions = newQuestions
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .map((text, idx) => ({ id: `q_${idx + 1}`, text, coMapping: `CO${(idx % 5) + 1}` }));

    try {
      await apiFetch('/api/surveys', {
        method: 'POST',
        body: JSON.stringify({
          title: newTitle.trim(),
          survey_type: newType,
          questions,
          target_cohort: 'Final Year Cohort',
        }),
      });
      setCreateOpen(false);
      setNewTitle('');
      await loadData();
    } catch (err: any) {
      setError(err.message || 'Failed to create survey.');
    }
  };

  const handleIssueSurveyToken = async (survey: SurveyItem) => {
    try {
      const data = await apiFetch(`/api/surveys/${survey.id}/public-token`, {
        method: 'POST',
        body: JSON.stringify({ targetRole: survey.survey_type, validHours }),
      });
      const fullUrl = `${window.location.origin}${data.publicUrl}`;
      setGeneratedLink({
        label: `Public Survey Link (${survey.title})`,
        url: fullUrl,
        expiresAt: data.expiresAt,
      });
    } catch (err: any) {
      setError(err.message || 'Failed to generate survey link.');
    }
  };

  const handleIssuePortalToken = async () => {
    try {
      const data = await apiFetch('/api/surveys/portal-token', {
        method: 'POST',
        body: JSON.stringify({ portalType, departmentCode: deptCode, validHours }),
      });
      const fullUrl = `${window.location.origin}${data.portalUrl}`;
      setGeneratedLink({
        label: `${portalType.toUpperCase()} Portal (${deptCode})`,
        url: fullUrl,
        expiresAt: data.expiresAt,
      });
    } catch (err: any) {
      setError(err.message || 'Failed to issue portal token.');
    }
  };

  const copyLink = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedMsg('Copied shareable link to clipboard.');
      setTimeout(() => setCopiedMsg(null), 2500);
    } catch {
      setCopiedMsg('Copy failed — select and copy the URL directly.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[var(--text-primary)]">
            Stakeholder Surveys &amp; External Micro-Portals
          </h2>
          <p className="text-xs text-[var(--text-secondary)]">
            Generate zero-login HMAC-signed public links for Course Exit surveys, Student internship proofs, Alumni PEO tracking, and Employer feedback.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="btn btn-primary text-xs inline-flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
        >
          <PlusIcon className="w-3.5 h-3.5" />
          New Survey Instrument
        </button>
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-700 dark:text-rose-300">
          {error}
        </div>
      )}

      {generatedLink && (
        <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-xs font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
              <CheckCircleIcon className="w-4 h-4" />
              {generatedLink.label}
            </div>
            <div className="mt-1 font-mono text-xs truncate text-[var(--text-primary)]">{generatedLink.url}</div>
            {copiedMsg && <div className="text-[11px] text-emerald-600 mt-0.5">{copiedMsg}</div>}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => copyLink(generatedLink.url)}
              className="btn btn-secondary text-xs"
            >
              Copy URL
            </button>
            <a
              href={generatedLink.url}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-primary text-xs"
            >
              Open Live Link ↗
            </a>
          </div>
        </div>
      )}

      <AnimatedTabs
        activeTab={activeTab}
        onChange={setActiveTab}
        ariaLabel="Stakeholder survey and portal sections"
        layoutNamespace="survey-portal-tabs"
        tabs={[
          { id: 'surveys', label: 'Indirect Surveys', badge: surveys.length },
          { id: 'portals', label: 'External Portal Generator' },
          { id: 'submissions', label: 'Portal Submissions', badge: submissions.length },
        ]}
      />

      {activeTab === 'surveys' && (
        <div className="bento-grid-12">
          {loading ? (
            <div className="col-span-12 card p-6 text-center text-xs text-[var(--text-muted)]">
              Loading stakeholder survey registry…
            </div>
          ) : surveys.length === 0 ? (
            <div className="col-span-12 card p-6 text-center text-xs text-[var(--text-muted)]">
              No stakeholder surveys created yet. Click "New Survey Instrument" to launch a Course Exit or Program Exit questionnaire.
            </div>
          ) : (
            surveys.map((s) => (
              <div key={s.id} className="col-span-12 md:col-span-6 bento-subgrid-card card p-4 flex flex-col justify-between gap-3 min-w-0">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="badge badge-info text-[10px] font-mono">{s.survey_type}</span>
                    <span className="text-[11px] font-mono text-[var(--text-muted)] tabular-nums">
                      {s.response_count ?? 0} responses
                    </span>
                  </div>
                  <h3 className="mt-2 font-bold text-sm text-[var(--text-primary)]">{s.title}</h3>
                </div>
                <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--border-subtle)]">
                  <span className="text-[11px] text-[var(--text-muted)] tabular-nums">
                    {new Date(s.created_at).toLocaleDateString()}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleIssueSurveyToken(s)}
                    className="btn btn-secondary text-xs inline-flex items-center gap-1"
                  >
                    <SparklesIcon className="w-3.5 h-3.5" />
                    Generate Zero-Login Link
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {activeTab === 'portals' && (
        <div className="card p-5 space-y-4">
          <div className="flex items-center gap-2">
            <AuditIcon className="w-4 h-4 text-[var(--accent-primary)]" />
            <h3 className="text-sm font-bold">Generate Role-Scoped Stakeholder Micro-Portal</h3>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="gen-portal-type" className="block text-xs font-semibold mb-1">Portal Audience</label>
              <select
                id="gen-portal-type"
                value={portalType}
                onChange={(e) => setPortalType(e.target.value as any)}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-xs"
              >
                <option value="student">Student CO / Internship Portal</option>
                <option value="alumni">Alumni PEO &amp; Career Progression</option>
                <option value="employer">Industry Recruiter &amp; Employer Portal</option>
              </select>
            </div>
            <div>
              <label htmlFor="gen-dept-code" className="block text-xs font-semibold mb-1">Department Code</label>
              <input
                id="gen-dept-code"
                value={deptCode}
                onChange={(e) => setDeptCode(e.target.value.toUpperCase())}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-xs font-mono"
              />
            </div>
            <div>
              <label htmlFor="gen-valid-hours" className="block text-xs font-semibold mb-1">Token Validity (Hours)</label>
              <input
                id="gen-valid-hours"
                type="number"
                min={1}
                max={720}
                value={validHours}
                onChange={(e) => setValidHours(Number(e.target.value))}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-xs tabular-nums"
              />
            </div>
          </div>
          <div className="flex justify-end">
            <button type="button" onClick={handleIssuePortalToken} className="btn btn-primary text-xs">
              Issue Signed Stakeholder Portal URL
            </button>
          </div>
        </div>
      )}

      {activeTab === 'submissions' && (
        <div className="card p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold">Submitted Stakeholder Proofs &amp; Feedback</h3>
            <select
              aria-label="Filter submissions by portal type"
              value={subFilter}
              onChange={(e) => setSubFilter(e.target.value)}
              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1 text-xs"
            >
              <option value="ALL">All Portals</option>
              <option value="student">Student</option>
              <option value="alumni">Alumni</option>
              <option value="employer">Employer</option>
            </select>
          </div>
          {submissions.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)] py-6 text-center">
              No stakeholder portal submissions captured yet.
            </p>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-[var(--border-subtle)]">
              <table className="inst-table">
                <thead>
                  <tr>
                    <th>Portal</th>
                    <th>Submitter</th>
                    <th>Dept</th>
                    <th>Organization / Details</th>
                    <th>Proof</th>
                    <th>Submitted</th>
                  </tr>
                </thead>
                <tbody>
                  {submissions.map((sub) => (
                    <tr key={sub.id}>
                      <td><span className="badge badge-info text-[10px] uppercase">{sub.portal_type}</span></td>
                      <td>
                        <div className="font-semibold text-xs">{sub.submitter_name}</div>
                        <div className="text-[11px] text-[var(--text-muted)]">{sub.submitter_email}</div>
                      </td>
                      <td className="font-mono text-xs">{sub.department_code}</td>
                      <td className="text-xs">
                        {sub.payload?.organization || '—'}
                        {sub.payload?.skillReadinessRubric ? ` (Rubric ${sub.payload.skillReadinessRubric}/5)` : ''}
                      </td>
                      <td className="text-xs">
                        {sub.proof_url ? (
                          <a href={sub.proof_url} target="_blank" rel="noopener noreferrer" className="text-[var(--accent-primary)] underline">
                            View Proof ↗
                          </a>
                        ) : '—'}
                      </td>
                      <td className="text-xs tabular-nums">
                        {new Date(sub.submitted_at || sub.created_at || Date.now()).toLocaleDateString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      <AccessibleModal
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Launch Indirect Assessment Survey"
        subtitle="Create a Criterion 3 Likert survey ready for tokenized external sharing."
      >
        <form onSubmit={handleCreateSurvey} className="space-y-4">
          <div>
            <label htmlFor="survey-title-input" className="block text-xs font-semibold mb-1">Survey Title *</label>
            <input
              id="survey-title-input"
              required
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="e.g., 2025-26 Final Year Program Exit Survey"
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="survey-type-select" className="block text-xs font-semibold mb-1">Survey Category</label>
            <select
              id="survey-type-select"
              value={newType}
              onChange={(e) => setNewType(e.target.value)}
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm"
            >
              <option value="COURSE_EXIT">Course Exit Survey</option>
              <option value="PROGRAM_EXIT">Program Exit Survey</option>
              <option value="ALUMNI">Alumni Survey</option>
              <option value="EMPLOYER">Employer Survey</option>
            </select>
          </div>
          <div>
            <label htmlFor="survey-questions-textarea" className="block text-xs font-semibold mb-1">
              Questions (one per line)
            </label>
            <textarea
              id="survey-questions-textarea"
              rows={4}
              value={newQuestions}
              onChange={(e) => setNewQuestions(e.target.value)}
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-xs"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setCreateOpen(false)} className="btn btn-secondary text-xs">
              Cancel
            </button>
            <button type="submit" className="btn btn-primary text-xs">
              Create &amp; Publish Survey
            </button>
          </div>
        </form>
      </AccessibleModal>
    </div>
  );
}
