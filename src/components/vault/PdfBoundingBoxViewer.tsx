import React, { useState, useId } from 'react';
import AccessibleModal from '@/components/ui/AccessibleModal';
import { apiFetch } from '@/utils/apiClient';

interface PdfBoundingBoxViewerProps {
  evidenceId: string;
  evidenceName: string;
  criterionId?: string;
  subcriterionCode?: string;
  onLinkComplete?: () => void;
  onClose?: () => void;
}

export const PdfBoundingBoxViewer: React.FC<PdfBoundingBoxViewerProps> = ({
  evidenceId,
  evidenceName,
  criterionId,
  subcriterionCode = '5.1',
  onLinkComplete,
  onClose,
}) => {
  const pageId = useId();
  const yminId = useId();
  const xminId = useId();
  const ymaxId = useId();
  const xmaxId = useId();
  const clauseId = useId();
  const noteId = useId();

  const [pageNumber, setPageNumber] = useState<number>(1);
  const [ymin, setYmin] = useState<number>(100);
  const [xmin, setXmin] = useState<number>(50);
  const [ymax, setYmax] = useState<number>(450);
  const [xmax, setXmax] = useState<number>(550);
  const [extractedText, setExtractedText] = useState<string>('Faculty Appointment Order & AICTE Pay Scale Verification Record');
  const [notes, setNotes] = useState<string>('Highlighted clause verifying Assistant Professor cadre approval');
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const derivedCriterion = criterionId || `C${(subcriterionCode || '5').split('.')[0]}`;

  const handleSaveCoordinateAnchor = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setSuccessMsg(null);
    setErrorMsg(null);

    try {
      const data = await apiFetch('/api/vault/evidence/link-coordinates', {
        method: 'POST',
        body: JSON.stringify({
          evidenceFileId: evidenceId,
          criterionId: derivedCriterion,
          subcriterionCode,
          pageNumber: Number(pageNumber),
          box: [Number(ymin), Number(xmin), Number(ymax), Number(xmax)],
          label: extractedText || notes,
          notes,
        }),
      });

      if (data.success) {
        setSuccessMsg('PDF coordinate bounding box anchored to sub-criterion successfully!');
        if (onLinkComplete) onLinkComplete();
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to save coordinate anchor');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AccessibleModal
      isOpen={true}
      onClose={onClose || (() => {})}
      title="Deep PDF Coordinate Linking Anchor"
      subtitle={`File: ${evidenceName} (Target: ${derivedCriterion} · Sub-criterion ${subcriterionCode})`}
      headerClassName="bg-slate-900 text-white"
    >
      <div className="grid grid-cols-1 md:grid-cols-2 flex-1 overflow-hidden">
        {/* Interactive Simulated Document Page with Bounding Box Overlay */}
        <div className="p-6 bg-slate-100 flex flex-col items-center justify-center border-r border-slate-200 dark:bg-slate-950 dark:border-slate-800">
          <div className="text-xs font-bold text-slate-600 mb-3 uppercase tracking-wider dark:text-slate-300">
            Document Preview (Page {pageNumber})
          </div>

          <div className="relative w-72 h-96 bg-white border border-slate-300 rounded-lg shadow-md p-4 overflow-hidden select-none dark:bg-slate-900 dark:border-slate-700">
            <div className="space-y-2 opacity-30" aria-hidden="true">
              <div className="h-3 bg-slate-800 rounded w-3/4 dark:bg-slate-400" />
              <div className="h-2 bg-slate-600 rounded w-full dark:bg-slate-500" />
              <div className="h-2 bg-slate-600 rounded w-5/6 dark:bg-slate-500" />
              <div className="h-2 bg-slate-600 rounded w-4/5 dark:bg-slate-500" />
              <div className="h-2 bg-slate-600 rounded w-full dark:bg-slate-500" />
              <div className="h-2 bg-slate-600 rounded w-2/3 dark:bg-slate-500" />
            </div>

            <div
              className="absolute border-2 border-dashed border-blue-600 bg-blue-500/20 rounded flex items-center justify-center pointer-events-none transition-all duration-200"
              style={{
                top: `${Math.max(0, Math.min(80, (ymin / 800) * 100))}%`,
                left: `${Math.max(0, Math.min(80, (xmin / 600) * 100))}%`,
                width: `${Math.max(20, Math.min(80, ((xmax - xmin) / 600) * 100))}%`,
                height: `${Math.max(15, Math.min(60, ((ymax - ymin) / 800) * 100))}%`,
              }}
            >
              <span className="text-xs bg-blue-600 text-white font-mono px-1.5 py-0.5 rounded shadow-sm">
                Sub-{subcriterionCode}
              </span>
            </div>
          </div>
        </div>

        {/* Coordinate Inputs Form */}
        <form onSubmit={handleSaveCoordinateAnchor} className="p-6 flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider dark:text-slate-200">
              Coordinate Precision Anchor
            </h3>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor={pageId} className="block text-xs font-semibold text-slate-700 mb-1 dark:text-slate-300">
                  Page Number
                </label>
                <input
                  id={pageId}
                  type="number"
                  min={1}
                  value={pageNumber}
                  onChange={(e) => setPageNumber(Number(e.target.value))}
                  className="w-full p-2 text-xs border border-slate-300 rounded-lg font-mono tabular-nums dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  required
                />
              </div>
              <div>
                <span className="block text-xs font-semibold text-slate-700 mb-1 dark:text-slate-300">
                  Sub-Criterion
                </span>
                <div className="w-full p-2 text-xs border border-slate-200 bg-slate-100 rounded-lg font-mono dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                  {derivedCriterion} · {subcriterionCode}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor={yminId} className="block text-xs font-mono text-slate-600 mb-1 dark:text-slate-400">Y-Min (Top)</label>
                <input
                  id={yminId}
                  type="number"
                  value={ymin}
                  onChange={(e) => setYmin(Number(e.target.value))}
                  className="w-full p-2 text-xs border border-slate-300 rounded-lg font-mono tabular-nums dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  required
                />
              </div>
              <div>
                <label htmlFor={xminId} className="block text-xs font-mono text-slate-600 mb-1 dark:text-slate-400">X-Min (Left)</label>
                <input
                  id={xminId}
                  type="number"
                  value={xmin}
                  onChange={(e) => setXmin(Number(e.target.value))}
                  className="w-full p-2 text-xs border border-slate-300 rounded-lg font-mono tabular-nums dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  required
                />
              </div>
              <div>
                <label htmlFor={ymaxId} className="block text-xs font-mono text-slate-600 mb-1 dark:text-slate-400">Y-Max (Bottom)</label>
                <input
                  id={ymaxId}
                  type="number"
                  value={ymax}
                  onChange={(e) => setYmax(Number(e.target.value))}
                  className="w-full p-2 text-xs border border-slate-300 rounded-lg font-mono tabular-nums dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  required
                />
              </div>
              <div>
                <label htmlFor={xmaxId} className="block text-xs font-mono text-slate-600 mb-1 dark:text-slate-400">X-Max (Right)</label>
                <input
                  id={xmaxId}
                  type="number"
                  value={xmax}
                  onChange={(e) => setXmax(Number(e.target.value))}
                  className="w-full p-2 text-xs border border-slate-300 rounded-lg font-mono tabular-nums dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  required
                />
              </div>
            </div>

            <div>
              <label htmlFor={clauseId} className="block text-xs font-semibold text-slate-700 mb-1 dark:text-slate-300">
                Extracted Clause / Text
              </label>
              <textarea
                id={clauseId}
                rows={2}
                value={extractedText}
                onChange={(e) => setExtractedText(e.target.value)}
                className="w-full p-2 text-xs border border-slate-300 rounded-lg dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>

            <div>
              <label htmlFor={noteId} className="block text-xs font-semibold text-slate-700 mb-1 dark:text-slate-300">
                Evaluator Reference Note
              </label>
              <input
                id={noteId}
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full p-2 text-xs border border-slate-300 rounded-lg dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>

            {successMsg && (
              <div role="status" aria-live="polite" className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-lg font-medium dark:bg-emerald-950/40 dark:border-emerald-800 dark:text-emerald-200">
                {successMsg}
              </div>
            )}
            {errorMsg && (
              <div role="alert" className="p-3 bg-rose-50 border border-rose-200 text-rose-800 text-xs rounded-lg font-medium dark:bg-rose-950/40 dark:border-rose-800 dark:text-rose-200">
                {errorMsg}
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 active:scale-[0.98]"
          >
            {submitting ? 'Anchoring...' : 'Save Coordinate Anchor'}
          </button>
        </form>
      </div>
    </AccessibleModal>
  );
};

export default PdfBoundingBoxViewer;
