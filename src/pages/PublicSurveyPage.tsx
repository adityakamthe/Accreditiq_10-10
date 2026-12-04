import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { API_BASE } from '@/config/api';
import { CheckCircleIcon, SparklesIcon, LockIcon } from '@/components/ui/Icon';

interface SurveyQuestion {
  id: string;
  text: string;
  coMapping?: string;
}

interface PublicSurveyData {
  id: string;
  title: string;
  description?: string;
  survey_type: string;
  questions: SurveyQuestion[];
}

export default function PublicSurveyPage() {
  const { token } = useParams<{ token: string }>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [survey, setSurvey] = useState<PublicSurveyData | null>(null);
  const [targetRole, setTargetRole] = useState<string>('Stakeholder');
  const [expiresAt, setExpiresAt] = useState<string | null>(null);
  const [ratings, setRatings] = useState<Record<string, number>>({});
  const [comments, setComments] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<{
    overallAverageLikert?: number;
    indirectAttainmentPct?: number;
  } | null>(null);

  useEffect(() => {
    if (!token) return;
    setLoading(true);
    fetch(`${API_BASE}/api/surveys/public/${encodeURIComponent(token)}`)
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok || !data.success) {
          throw new Error(data.error || 'Survey link is invalid or expired.');
        }
        setSurvey(data.survey);
        setTargetRole(data.targetRole || 'Stakeholder');
        setExpiresAt(data.expiresAt || null);
        const defaults: Record<string, number> = {};
        for (const q of data.survey?.questions || []) {
          defaults[q.id] = 4;
        }
        setRatings(defaults);
      })
      .catch((err: any) => setError(err.message || 'Unable to load survey.'))
      .finally(() => setLoading(false));
  }, [token]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !survey) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch(`${API_BASE}/api/surveys/public/${encodeURIComponent(token)}/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ratings, comments }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to record survey response.');
      }
      setResult({
        overallAverageLikert: data.overallAverageLikert,
        indirectAttainmentPct: data.indirectAttainmentPct,
      });
    } catch (err: any) {
      setError(err.message || 'Submission failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const likertLabels: Record<number, string> = {
    1: 'Strongly Disagree',
    2: 'Disagree',
    3: 'Neutral',
    4: 'Agree',
    5: 'Strongly Agree',
  };

  return (
    <main className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] py-8 px-4 sm:px-6">
      <div className="max-w-3xl mx-auto space-y-6">
        <header className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-500/10 px-3 py-1 text-xs font-semibold text-[var(--accent-primary)]">
              <LockIcon className="w-3.5 h-3.5" />
              NBA Criterion 3 Indirect Assessment · {targetRole}
            </span>
            {expiresAt && (
              <span className="text-xs text-[var(--text-muted)] tabular-nums">
                Link valid until {new Date(expiresAt).toLocaleString()}
              </span>
            )}
          </div>
          <h1 className="text-2xl font-bold tracking-tight">
            {survey ? survey.title : 'Accreditation Stakeholder Survey'}
          </h1>
          {survey?.description && (
            <p className="mt-1.5 text-sm text-[var(--text-secondary)]">{survey.description}</p>
          )}
        </header>

        {loading && (
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-8 text-center text-sm text-[var(--text-secondary)]">
            Verifying cryptographic survey token…
          </div>
        )}

        {error && !loading && (
          <div
            role="alert"
            className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-5 text-sm text-rose-700 dark:text-rose-300"
          >
            {error}
          </div>
        )}

        {result && (
          <section
            aria-live="polite"
            className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-6 space-y-3"
          >
            <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-300 font-semibold text-lg">
              <CheckCircleIcon className="w-5 h-5" />
              Response Recorded in Indirect Attainment Ledger
            </div>
            <p className="text-sm text-[var(--text-secondary)]">
              Thank you for contributing directly to NBA GAPC outcome evaluation. Your Likert ratings have been aggregated into Criterion 3.3 indirect attainment.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-4">
                <div className="text-xs text-[var(--text-muted)] uppercase tracking-wider">Cohort Avg Likert</div>
                <div className="text-2xl font-bold tabular-nums mt-1">
                  {result.overallAverageLikert !== undefined ? `${result.overallAverageLikert.toFixed(2)} / 5.00` : 'Recorded'}
                </div>
              </div>
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-4">
                <div className="text-xs text-[var(--text-muted)] uppercase tracking-wider">Indirect Attainment</div>
                <div className="text-2xl font-bold tabular-nums mt-1">
                  {result.indirectAttainmentPct !== undefined ? `${result.indirectAttainmentPct.toFixed(1)}%` : 'Updated'}
                </div>
              </div>
            </div>
          </section>
        )}

        {survey && !loading && !result && (
          <form onSubmit={handleSubmit} className="space-y-4">
            {(survey.questions || []).map((q, idx) => (
              <fieldset
                key={q.id}
                className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-5 shadow-sm"
              >
                <legend className="text-sm font-semibold text-[var(--text-primary)] leading-snug">
                  <span className="tabular-nums text-[var(--accent-primary)] mr-2">{idx + 1}.</span>
                  {q.text}
                  {q.coMapping && (
                    <span className="ml-2 inline-block rounded bg-slate-500/10 px-2 py-0.5 text-[11px] font-mono text-[var(--text-secondary)]">
                      {q.coMapping}
                    </span>
                  )}
                </legend>
                <div className="mt-4 grid grid-cols-5 gap-2" role="radiogroup" aria-label={q.text}>
                  {[1, 2, 3, 4, 5].map((score) => {
                    const selected = ratings[q.id] === score;
                    return (
                      <button
                        key={score}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        onClick={() => setRatings((prev) => ({ ...prev, [q.id]: score }))}
                        className={`rounded-xl border px-2 py-2.5 text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                          selected
                            ? 'border-[var(--accent-primary)] bg-blue-600 text-white font-semibold'
                            : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:border-blue-400'
                        }`}
                      >
                        <div className="text-base font-bold tabular-nums">{score}</div>
                        <div className="text-[10px] leading-tight hidden sm:block mt-0.5">{likertLabels[score]}</div>
                      </button>
                    );
                  })}
                </div>
              </fieldset>
            ))}

            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-5 shadow-sm space-y-2">
              <label htmlFor="survey-comments" className="block text-sm font-semibold">
                Qualitative Observations &amp; Suggestions (Optional)
              </label>
              <textarea
                id="survey-comments"
                rows={3}
                value={comments}
                onChange={(e) => setComments(e.target.value)}
                placeholder="Share curriculum relevance, lab readiness, or outcome feedback…"
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
              />
            </div>

            <div className="flex items-center justify-end gap-3">
              <button
                type="submit"
                disabled={submitting}
                className="btn btn-primary px-6 py-2.5 text-sm font-semibold inline-flex items-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
              >
                <SparklesIcon className="w-4 h-4" />
                {submitting ? 'Submitting Survey…' : 'Submit Stakeholder Evaluation'}
              </button>
            </div>
          </form>
        )}
      </div>
    </main>
  );
}
