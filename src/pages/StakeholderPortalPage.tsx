import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { API_BASE } from '@/config/api';
import { CheckCircleIcon, LockIcon, SparklesIcon } from '@/components/ui/Icon';

interface PortalContext {
  portalType: 'student' | 'alumni' | 'employer';
  departmentCode: string;
  expiresAt?: string;
  courses: Array<{ code: string; name: string; semester?: number }>;
  activeSurveys: Array<{ id: string; title: string; survey_type: string }>;
}

export default function StakeholderPortalPage() {
  const { portalType = 'student', token = '' } = useParams<{ portalType: string; token: string }>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [ctx, setCtx] = useState<PortalContext | null>(null);

  const [submitterName, setSubmitterName] = useState('');
  const [submitterEmail, setSubmitterEmail] = useState('');
  const [proofUrl, setProofUrl] = useState('');
  const [notes, setNotes] = useState('');
  const [orgName, setOrgName] = useState('');
  const [roleOrTrack, setRoleOrTrack] = useState('');
  const [rubricScore, setRubricScore] = useState(4);
  const [submitting, setSubmitting] = useState(false);
  const [submittedRecord, setSubmittedRecord] = useState<any | null>(null);

  useEffect(() => {
    if (!token) return;
    setLoading(true);
    fetch(`${API_BASE}/api/surveys/portal/${encodeURIComponent(portalType)}/${encodeURIComponent(token)}`)
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok || !data.success) {
          throw new Error(data.error || 'Portal token is invalid or expired.');
        }
        setCtx({
          portalType: data.portalType,
          departmentCode: data.departmentCode,
          expiresAt: data.expiresAt,
          courses: data.courses || [],
          activeSurveys: data.activeSurveys || [],
        });
      })
      .catch((err: any) => setError(err.message || 'Unable to load portal context.'))
      .finally(() => setLoading(false));
  }, [portalType, token]);

  const portalMeta: Record<string, { title: string; subtitle: string; payloadLabel: string }> = {
    student: {
      title: 'Student Outcomes & Internship Evidence Portal',
      subtitle: 'Inspect mapped department Course Outcomes and submit internship, capstone, or certification proofs for NBA Criterion 3 & 4.',
      payloadLabel: 'Internship / Certification Organization & Track',
    },
    alumni: {
      title: 'Alumni Career Progression & PEO Survey Portal',
      subtitle: 'Record current placement, higher studies progression, and Program Educational Objectives (PEO) achievement.',
      payloadLabel: 'Current Employer / University & Designation',
    },
    employer: {
      title: 'Industry Recruiter & Employer Feedback Portal',
      subtitle: 'Submit graduate skill readiness rubrics, MoU collaboration updates, and curriculum alignment observations.',
      payloadLabel: 'Recruiting Company & MoU / Hiring Domain',
    },
  };

  const meta = portalMeta[portalType] || portalMeta.student;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ctx) return;
    setSubmitting(true);
    setError(null);
    try {
      const payload = {
        organization: orgName,
        trackOrDesignation: roleOrTrack,
        skillReadinessRubric: rubricScore,
        notes,
        portalType: ctx.portalType,
      };
      const res = await fetch(
        `${API_BASE}/api/surveys/portal/${encodeURIComponent(portalType)}/${encodeURIComponent(token)}/submit`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            submitterName,
            submitterEmail,
            proofUrl: proofUrl || undefined,
            payload,
          }),
        },
      );
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Portal submission failed.');
      }
      setSubmittedRecord(data.submission);
    } catch (err: any) {
      setError(err.message || 'Failed to submit portal record.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] py-8 px-4 sm:px-6">
      <div className="max-w-4xl mx-auto space-y-6">
        <header className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-500/10 px-3 py-1 text-xs font-semibold text-indigo-600 dark:text-indigo-300 uppercase tracking-wide">
              <LockIcon className="w-3.5 h-3.5" />
              {portalType} Portal · Dept {ctx?.departmentCode || '—'}
            </span>
            {ctx?.expiresAt && (
              <span className="text-xs text-[var(--text-muted)] tabular-nums">
                Expires {new Date(ctx.expiresAt).toLocaleDateString()}
              </span>
            )}
          </div>
          <h1 className="text-2xl font-bold tracking-tight">{meta.title}</h1>
          <p className="mt-1.5 text-sm text-[var(--text-secondary)]">{meta.subtitle}</p>
        </header>

        {loading && (
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-8 text-center text-sm text-[var(--text-secondary)]">
            Validating signed stakeholder portal session…
          </div>
        )}

        {error && !loading && (
          <div role="alert" className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-5 text-sm text-rose-700 dark:text-rose-300">
            {error}
          </div>
        )}

        {ctx && !loading && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Context Column */}
            <aside className="lg:col-span-5 min-w-0 space-y-4">
              <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-5 shadow-sm">
                <h2 className="text-sm font-bold uppercase tracking-wider text-[var(--text-muted)] mb-3">
                  Department Courses &amp; CO Scope ({ctx.courses.length})
                </h2>
                {ctx.courses.length === 0 ? (
                  <p className="text-xs text-[var(--text-secondary)]">
                    No active course definitions synced for {ctx.departmentCode} yet.
                  </p>
                ) : (
                  <ul className="space-y-2 max-h-64 overflow-y-auto pr-1">
                    {ctx.courses.map((c) => (
                      <li
                        key={c.code}
                        className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-xs"
                      >
                        <div className="font-semibold font-mono text-[var(--accent-primary)]">{c.code}</div>
                        <div className="text-[var(--text-primary)] truncate">{c.name}</div>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-5 shadow-sm">
                <h2 className="text-sm font-bold uppercase tracking-wider text-[var(--text-muted)] mb-2">
                  Active Indirect Surveys ({ctx.activeSurveys.length})
                </h2>
                {ctx.activeSurveys.length === 0 ? (
                  <p className="text-xs text-[var(--text-secondary)]">No open Likert questionnaires right now.</p>
                ) : (
                  <ul className="space-y-2 text-xs">
                    {ctx.activeSurveys.map((s) => (
                      <li key={s.id} className="rounded-lg bg-[var(--bg-canvas)] px-3 py-2 border border-[var(--border-subtle)]">
                        <div className="font-semibold">{s.title}</div>
                        <div className="text-[11px] text-[var(--text-muted)]">{s.survey_type}</div>
                      </li>
                    ))}
                  </ul>
                )}
                <div className="mt-3 text-[11px] text-[var(--text-muted)]">
                  Staff member? <Link to="/login" className="text-[var(--accent-primary)] underline">Sign in to Workspace</Link>
                </div>
              </section>
            </aside>

            {/* Submission Column */}
            <section className="lg:col-span-7 min-w-0">
              {submittedRecord ? (
                <div
                  aria-live="polite"
                  className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-6 space-y-3"
                >
                  <div className="flex items-center gap-2 text-lg font-semibold text-emerald-700 dark:text-emerald-300">
                    <CheckCircleIcon className="w-5 h-5" />
                    Submission Verified &amp; Logged
                  </div>
                  <p className="text-sm text-[var(--text-secondary)]">
                    Reference ID <code className="font-mono">{submittedRecord.id}</code> stored for {ctx.departmentCode} NBA Criterion review.
                  </p>
                </div>
              ) : (
                <form
                  onSubmit={handleSubmit}
                  className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-6 shadow-sm space-y-4"
                >
                  <h2 className="text-base font-bold">Submit Verified {portalType} Record</h2>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="portal-name" className="block text-xs font-semibold mb-1">
                        Full Name *
                      </label>
                      <input
                        id="portal-name"
                        required
                        value={submitterName}
                        onChange={(e) => setSubmitterName(e.target.value)}
                        placeholder="Aarav Deshmukh"
                        className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                      />
                    </div>
                    <div>
                      <label htmlFor="portal-email" className="block text-xs font-semibold mb-1">
                        Email Address *
                      </label>
                      <input
                        id="portal-email"
                        type="email"
                        required
                        value={submitterEmail}
                        onChange={(e) => setSubmitterEmail(e.target.value)}
                        placeholder="stakeholder@organization.org"
                        className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="portal-org" className="block text-xs font-semibold mb-1">
                        {meta.payloadLabel} *
                      </label>
                      <input
                        id="portal-org"
                        required
                        value={orgName}
                        onChange={(e) => setOrgName(e.target.value)}
                        placeholder="Organization / University"
                        className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                      />
                    </div>
                    <div>
                      <label htmlFor="portal-role" className="block text-xs font-semibold mb-1">
                        Role / Domain / Program Track
                      </label>
                      <input
                        id="portal-role"
                        value={roleOrTrack}
                        onChange={(e) => setRoleOrTrack(e.target.value)}
                        placeholder="Systems Engineering / M.Tech / Cloud"
                        className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="portal-proof" className="block text-xs font-semibold mb-1">
                        Supporting Document / Certificate URL
                      </label>
                      <input
                        id="portal-proof"
                        type="url"
                        value={proofUrl}
                        onChange={(e) => setProofUrl(e.target.value)}
                        placeholder="https://…"
                        className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                      />
                    </div>
                    <div>
                      <label htmlFor="portal-rubric" className="block text-xs font-semibold mb-1">
                        Outcome / Readiness Rating (1–5)
                      </label>
                      <select
                        id="portal-rubric"
                        value={rubricScore}
                        onChange={(e) => setRubricScore(Number(e.target.value))}
                        className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                      >
                        <option value={5}>5 — Exceeds Expectations</option>
                        <option value={4}>4 — Strong Attainment</option>
                        <option value={3}>3 — Satisfactory</option>
                        <option value={2}>2 — Needs Curriculum Emphasis</option>
                        <option value={1}>1 — Significant Gap</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label htmlFor="portal-notes" className="block text-xs font-semibold mb-1">
                      Detailed Observations / Proof Summary
                    </label>
                    <textarea
                      id="portal-notes"
                      rows={3}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Summarize achievements, skill alignment, or feedback for Peer Team verification…"
                      className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                    />
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={submitting}
                      className="btn btn-primary px-5 py-2.5 text-sm font-semibold inline-flex items-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                    >
                      <SparklesIcon className="w-4 h-4" />
                      {submitting ? 'Recording…' : 'Submit to Department Vault'}
                    </button>
                  </div>
                </form>
              )}
            </section>
          </div>
        )}
      </div>
    </main>
  );
}
