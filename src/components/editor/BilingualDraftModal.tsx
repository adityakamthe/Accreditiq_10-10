import React, { useState } from 'react';
import { API_BASE } from '@/config/api';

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
  onApplyDraft
}) => {
  const [sourceLanguage, setSourceLanguage] = useState<'marathi' | 'hindi' | 'auto'>('marathi');
  const [regionalNotes, setRegionalNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [draftResult, setDraftResult] = useState<{
    formalEnglishDraft: string;
    detectedKeyMetrics: string[];
    reviewPointers: string[];
  } | null>(null);

  if (!isOpen) return null;

  const handleTranslate = async () => {
    if (!regionalNotes.trim() || loading) return;
    setLoading(true);

    try {
      const token = localStorage.getItem('token') || localStorage.getItem('accessToken');
      const res = await fetch(`${API_BASE}/api/ai/bilingual-draft`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          regionalText: regionalNotes,
          sourceLanguage,
          criterionId
        })
      });

      const data = await res.json();
      if (data.success && data.data) {
        setDraftResult(data.data);
      }
    } catch (err) {
      console.error('Failed to translate bilingual draft:', err);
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
      <div className="bg-white rounded-xl shadow-2xl max-w-3xl w-full max-h-[90vh] flex flex-col overflow-hidden border border-slate-200">
        {/* Header */}
        <div className="bg-gradient-to-r from-blue-700 to-indigo-800 text-white p-5 flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold flex items-center gap-2">
              <span>🗣️ Marathi & Hindi Regional Voice-to-SAR Engine</span>
              <span className="text-xs bg-white/20 px-2 py-0.5 rounded font-mono uppercase">
                {criterionId}
              </span>
            </h3>
            <p className="text-xs text-blue-100">
              Draft your criterion observations in your native dialect; convert to formal NBA GAPC prose.
            </p>
          </div>
          <button
            onClick={onClose}
            className="text-white/80 hover:text-white bg-white/10 hover:bg-white/20 px-3 py-1.5 rounded-lg text-xs font-semibold"
          >
            ✕
          </button>
        </div>

        <div className="p-5 flex-1 overflow-y-auto space-y-4">
          {/* Controls */}
          <div className="flex items-center gap-3">
            <label className="text-xs font-bold text-slate-700">Source Language:</label>
            <div className="flex gap-2">
              {[
                { id: 'marathi', label: 'मराठी (Marathi)' },
                { id: 'hindi', label: 'हिन्दी (Hindi)' },
                { id: 'auto', label: 'Auto Detect' }
              ].map((lang) => (
                <button
                  key={lang.id}
                  type="button"
                  onClick={() => setSourceLanguage(lang.id as any)}
                  className={`px-3 py-1 text-xs rounded-full font-medium transition-colors ${
                    sourceLanguage === lang.id
                      ? 'bg-blue-600 text-white font-bold'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {lang.label}
                </button>
              ))}
            </div>
          </div>

          {/* Regional Text Input */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Enter Notes / Voice Transcript in Regional Language:
            </label>
            <textarea
              rows={4}
              value={regionalNotes}
              onChange={(e) => setRegionalNotes(e.target.value)}
              placeholder="उदा. आमच्या विभागाने विद्यार्थ्यांसाठी इन्फोसिस आणि टीसीएस यांच्यासोबत प्लेसमेंट ड्राइव्ह आयोजित केले होते, ज्यामध्ये ७५% विद्यार्थ्यांना ऑफर मिळाल्या..."
              className="w-full p-3 text-xs text-slate-900 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 font-sans"
            />
          </div>

          <div className="flex justify-end">
            <button
              onClick={handleTranslate}
              disabled={loading || !regionalNotes.trim()}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg transition-colors disabled:opacity-50 flex items-center gap-2"
            >
              {loading ? 'Synthesizing Formal NBA English Draft...' : '✨ Translate & Polish to NBA Prose'}
            </button>
          </div>

          {/* Result Preview */}
          {draftResult && (
            <div className="border border-blue-200 rounded-lg p-4 bg-blue-50/50 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-blue-800">
                  Formal NBA GAPC English Draft
                </span>
                <button
                  onClick={handleApply}
                  className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-lg transition-colors"
                >
                  ✓ Apply to Criterion Narrative
                </button>
              </div>

              <div className="p-3 bg-white border border-slate-200 rounded-lg text-xs leading-relaxed text-slate-800 font-sans">
                {draftResult.formalEnglishDraft}
              </div>

              {draftResult.detectedKeyMetrics && draftResult.detectedKeyMetrics.length > 0 && (
                <div>
                  <div className="text-[11px] font-bold text-slate-700 mb-1">
                    Detected Key Numerical Data:
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {draftResult.detectedKeyMetrics.map((met, i) => (
                      <span
                        key={i}
                        className="bg-blue-100 text-blue-800 font-mono text-[10px] px-2 py-0.5 rounded"
                      >
                        {met}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {draftResult.reviewPointers && draftResult.reviewPointers.length > 0 && (
                <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-lg text-xs">
                  <div className="font-bold text-amber-800 mb-0.5">Recommendations for Evaluator Approval:</div>
                  <ul className="list-disc list-inside space-y-0.5 text-amber-900 text-[11px]">
                    {draftResult.reviewPointers.map((p, i) => (
                      <li key={i}>{p}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default BilingualDraftModal;

