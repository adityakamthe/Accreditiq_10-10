import React, { useState } from 'react';
import { API_BASE } from '@/config/api';

interface ClaimVerificationModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialClaim?: string;
  criterionId?: string;
}

interface VerificationResult {
  verdict: 'ENTAILMENT' | 'CONTRADICTION' | 'NEUTRAL';
  confidence: number;
  explanation: string;
  evidenceExcerpt: string;
}

export default function ClaimVerificationModal({
  isOpen,
  onClose,
  initialClaim = '',
  criterionId = 'C1',
}: ClaimVerificationModalProps) {
  const [claimText, setClaimText] = useState(
    initialClaim || 'The Department of Electrical Engineering maintains a Student-Faculty Ratio of 15:1.'
  );
  const [evidenceText, setEvidenceText] = useState(
    "Institutional faculty records confirm 180 enrolled students and 12 regular faculty members, yielding an SFR of 15:1."
  );
  const [result, setResult] = useState<VerificationResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleVerify = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${API_BASE}/api/claims/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ claimText, evidenceText }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Verification failed');
      setResult(data.data);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const badgeStyles = {
    ENTAILMENT: { bg: '#DCFCE7', text: '#15803D', border: '#86EFAC', label: '✅ Entailment (Directly Verified)' },
    CONTRADICTION: { bg: '#FEE2E2', text: '#B91C1C', border: '#FCA5A5', label: '❌ Contradiction (Data Conflict)' },
    NEUTRAL: { bg: '#FEF3C7', text: '#B45309', border: '#FCD34D', label: '⚠️ Neutral (Unsupported Assertion)' },
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs animate-fade-in">
      <div className="card w-full max-w-2xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden border border-slate-200 bg-white text-slate-900">
        {/* Header */}
        <div className="p-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
            <h3 className="font-bold text-base text-slate-900">
              NLI Claim Entailment Verifier
            </h3>
            <span className="text-xs px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-mono font-medium">
              Groq G3 High-Speed NLI
            </span>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-700 text-lg font-bold p-1 rounded hover:bg-slate-200 transition-colors"
          >
            ✕
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-4 flex-1">
          <div>
            <label className="text-xs font-semibold text-slate-700 block mb-1">
              Institutional Claim (Hypothesis from SAR Narrative):
            </label>
            <textarea
              value={claimText}
              onChange={(e) => setClaimText(e.target.value)}
              rows={2}
              className="w-full bg-slate-50 border border-slate-200 rounded p-2.5 text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-blue-500 shadow-sm"
              placeholder="e.g. The Department of Electrical Engineering maintains a Student-Faculty Ratio of 15:1."
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-700 block mb-1">
              Evidence Context (Premise from Backblaze B2 Vault):
            </label>
            <textarea
              value={evidenceText}
              onChange={(e) => setEvidenceText(e.target.value)}
              rows={4}
              className="w-full bg-slate-50 border border-slate-200 rounded p-2.5 text-xs text-slate-800 font-mono focus:outline-none focus:ring-1 focus:ring-blue-500 shadow-sm"
              placeholder="Paste evidence excerpt or document text against which the claim must be validated."
            />
          </div>

          <div className="flex justify-end">
            <button
              onClick={handleVerify}
              disabled={loading || !claimText.trim() || !evidenceText.trim()}
              className="btn btn-primary text-xs flex items-center gap-1.5 disabled:opacity-50 shadow-sm"
            >
              {loading ? (
                <>
                  <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  Testing Natural Language Inference...
                </>
              ) : (
                <>🔍 Verify Claim Entailment</>
              )}
            </button>
          </div>

          {error && (
            <div className="p-3 rounded bg-red-50 border border-red-200 text-red-700 text-xs">
              {error}
            </div>
          )}

          {/* Result Card */}
          {result && !loading && (
            <div className="mt-4 p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-3 shadow-sm">
              <div className="flex items-center justify-between pb-3 border-b border-slate-200">
                <span
                  className="text-xs font-bold px-3 py-1 rounded border inline-block shadow-xs"
                  style={{
                    backgroundColor: badgeStyles[result.verdict].bg,
                    color: badgeStyles[result.verdict].text,
                    borderColor: badgeStyles[result.verdict].border,
                  }}
                >
                  {badgeStyles[result.verdict].label}
                </span>

                <span className="text-xs text-slate-500 font-mono">
                  Confidence: <strong className="text-slate-800">{Math.round(result.confidence * 100)}%</strong>
                </span>
              </div>

              <div>
                <span className="text-[11px] font-semibold text-slate-600 uppercase tracking-wider block mb-1">
                  Evaluator Rationale:
                </span>
                <p className="text-xs text-slate-700 leading-relaxed">
                  {result.explanation}
                </p>
              </div>

              {result.evidenceExcerpt && (
                <div className="p-2.5 rounded bg-white border border-slate-200">
                  <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider block mb-1">
                    Direct Supporting Excerpt:
                  </span>
                  <p className="text-xs font-mono text-emerald-700 italic">
                    "{result.evidenceExcerpt}"
                  </p>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-3 border-t border-slate-200 bg-slate-50 flex items-center justify-between text-xs text-slate-500">
          <span>G3 Natural Language Inference Guarantee</span>
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded bg-slate-200 hover:bg-slate-300 text-slate-800 font-semibold transition-colors shadow-xs"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
