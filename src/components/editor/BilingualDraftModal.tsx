import React, { useState, useId } from 'react';
import AccessibleModal from '@/components/ui/AccessibleModal';
import { apiFetch } from '@/utils/apiClient';
import { Sparkles, Check } from 'lucide-react';

interface BilingualDraftProps {
  isOpen: boolean;
  criterionId: string;
  onClose: () => void;
  onApplyDraft: (draft: string) => void;
}

export const BilingualDraftModal: React.FC<BilingualDraftProps> = ({
  isOpen,
  criterionId,
  onClose,
  onApplyDraft,
}) => {
  const notesInputId = useId();
  const [sourceLanguage, setSourceLanguage] = useState<'marathi' | 'hindi' | 'auto'>('marathi');
  const [regionalNotes, setRegionalNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [draftResult, setDraftResult] = useState<{
    formalEnglishDraft: string;
    detectedKeyMetrics: string[];
    reviewPointers: string[];
  } | null>(null);

  const handleTranslate = async () => {
    if (!regionalNotes.trim() || loading) return;
    setLoading(true);
    setErrorMsg(null);

    try {
      const res = await apiFetch<{
        data: {
          formalEnglishDraft: string;
          detectedKeyMetrics: string[];
          reviewPointers: string[];
        };
      }>('/api/ai/bilingual-draft', {
        method: 'POST',
        body: JSON.stringify({
          regionalText: regionalNotes,
          sourceLanguage,
          criterionId,
        }),
      });

      if (res.success && res.data) {
        setDraftResult(res.data);
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to translate bilingual draft');
    } finally {
      setLoading(false);
    }
  };

  const handleApply = () => {
    if (!draftResult) return;
    onApplyDraft(draftResult.formalEnglishDraft);
    onClose();
  };

  return (
    <AccessibleModal
      isOpen={isOpen}
      onClose={onClose}
      title="Marathi & Hindi Regional Voice-to-SAR Engine"
      subtitle="Draft criterion observations in Marathi or Hindi; convert to formal NBA GAPC English prose."
      headerClassName="bg-gradient-to-r from-blue-700 to-indigo-800 text-white"
      maxWidthClass="max-w-3xl"
      headerBadge={
        <span className="text-xs bg-white/20 px-2 py-0.5 rounded font-mono uppercase">
          {criterionId}
        </span>
      }
    >
      <div className="p-6 space-y-4">
        {/* Source Language Selector */}
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-xs font-bold text-slate-700 dark:text-slate-300">Source Language:</span>
          <div role="radiogroup" aria-label="Source regional language" className="flex flex-wrap gap-2">
            {[
              { id: 'marathi', label: 'मराठी (Marathi)' },
              { id: 'hindi', label: 'हिन्दी (Hindi)' },
              { id: 'auto', label: 'Auto Detect' },
            ].map((lang) => {
              const selected = sourceLanguage === lang.id;
              return (
                <button
                  key={lang.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => setSourceLanguage(lang.id as any)}
                  className={`px-3 py-1.5 text-xs rounded-full font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                    selected
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                  }`}
                >
                  {lang.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Regional Text Input */}
        <div>
          <label htmlFor={notesInputId} className="block text-xs font-bold text-slate-700 mb-1.5 dark:text-slate-300">
            Enter Notes / Voice Transcript in Regional Language
          </label>
          <textarea
            id={notesInputId}
            rows={4}
            value={regionalNotes}
            onChange={(e) => setRegionalNotes(e.target.value)}
            placeholder="उदा. आमच्या विभागाने विद्यार्थ्यांसाठी इन्फोसिस आणि टीसीएस यांच्यासोबत प्लेसमेंट ड्राइव्ह आयोजित केले होते, ज्यामध्ये ७५% विद्यार्थ्यांना ऑफर मिळाल्या..."
            className="w-full p-3 text-xs text-slate-900 border border-slate-300 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
        </div>

        <div className="flex justify-end">
          <button
            type="button"
            onClick={handleTranslate}
            disabled={loading || !regionalNotes.trim()}
            className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg transition-colors disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 active:scale-[0.98]"
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{loading ? 'Synthesizing Formal NBA English Draft...' : 'Translate & Polish to NBA Prose'}</span>
          </button>
        </div>

        {errorMsg && (
          <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800 dark:bg-rose-950/40 dark:border-rose-900 dark:text-rose-200">
            {errorMsg}
          </div>
        )}

        {draftResult && (
          <div aria-live="polite" className="border border-blue-200 rounded-xl p-4 bg-blue-50/50 space-y-3 dark:border-blue-900 dark:bg-blue-950/30">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-blue-800 dark:text-blue-300">
                Formal NBA GAPC English Draft
              </span>
              <button
                type="button"
                onClick={handleApply}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
              >
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Apply to Criterion Narrative</span>
              </button>
            </div>

            <p className="text-xs leading-relaxed text-slate-900 bg-white p-3 rounded-lg border border-blue-100 dark:bg-slate-900 dark:text-slate-100 dark:border-slate-800">
              {draftResult.formalEnglishDraft}
            </p>

            {draftResult.detectedKeyMetrics.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {draftResult.detectedKeyMetrics.map((m, i) => (
                  <span key={i} className="rounded-full bg-indigo-100 px-2.5 py-0.5 text-xs font-medium text-indigo-800 dark:bg-indigo-900/40 dark:text-indigo-200">
                    {m}
                  </span>
                ))}
              </div>
            )}

            {draftResult.reviewPointers.length > 0 && (
              <ul className="list-disc pl-4 space-y-1 text-xs text-slate-700 dark:text-slate-300">
                {draftResult.reviewPointers.map((ptr, i) => <li key={i}>{ptr}</li>)}
              </ul>
            )}
          </div>
        )}
      </div>
    </AccessibleModal>
  );
};

export default BilingualDraftModal;
