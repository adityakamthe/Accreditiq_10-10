import React, { useState } from 'react';
import { API_BASE } from '@/config/api';

interface PdfBoundingBoxViewerProps {
  evidenceId: string;
  evidenceName: string;
  subcriterionCode?: string;
  onLinkComplete?: () => void;
  onClose?: () => void;
}

export const PdfBoundingBoxViewer: React.FC<PdfBoundingBoxViewerProps> = ({
  evidenceId,
  evidenceName,
  subcriterionCode = '5.1',
  onLinkComplete,
  onClose
}) => {
  const [pageNumber, setPageNumber] = useState<number>(1);
  const [ymin, setYmin] = useState<number>(100);
  const [xmin, setXmin] = useState<number>(50);
  const [ymax, setYmax] = useState<number>(450);
  const [xmax, setXmax] = useState<number>(550);
  const [extractedText, setExtractedText] = useState<string>('Faculty Appointment Order & AICTE Pay Scale Verification Record');
  const [notes, setNotes] = useState<string>('Highlighted clause verifying Assistant Professor cadre approval');
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const handleSaveCoordinateAnchor = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setSuccessMsg(null);

    try {
      const token = localStorage.getItem('token') || localStorage.getItem('accessToken');
      const res = await fetch(`${API_BASE}/api/vault/evidence/link-coordinates`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          evidenceId,
          subcriterionCode,
          pageNumber: Number(pageNumber),
          boundingBox: [Number(ymin), Number(xmin), Number(ymax), Number(xmax)],
          extractedText,
          notes
        })
      });

      const data = await res.json();
      if (data.success) {
        setSuccessMsg('PDF coordinate bounding box anchored to sub-criterion successfully!');
        if (onLinkComplete) onLinkComplete();
      }
    } catch (err) {
      console.error('Failed to link coordinates:', err);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
      <div className="bg-white rounded-xl shadow-2xl max-w-4xl w-full max-h-[90vh] flex flex-col overflow-hidden border border-slate-200">
        {/* Header */}
        <div className="bg-slate-900 text-white p-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-xl">📍</span>
            <div>
              <h3 className="text-sm font-bold">Deep PDF Coordinate Linking Anchor</h3>
              <p className="text-xs text-slate-300">File: {evidenceName} (Target: Subcriterion {subcriterionCode})</p>
            </div>
          </div>
          {onClose && (
            <button
              onClick={onClose}
              className="text-slate-400 hover:text-white px-2 py-1 text-xs rounded bg-slate-800"
            >
              ✕ Close
            </button>
          )}
        </div>

        {/* Body */}
        <div className="grid grid-cols-1 md:grid-cols-2 flex-1 overflow-hidden">
          {/* Left: Interactive Simulated Document Page with Bounding Box Overlay */}
          <div className="p-4 bg-slate-100 flex flex-col items-center justify-center border-r border-slate-200 overflow-hidden">
            <div className="text-[11px] font-bold text-slate-500 mb-2 uppercase tracking-wider">
              Document Preview (Page {pageNumber})
            </div>

            {/* Visual Simulated Document Canvas */}
            <div className="relative w-72 h-96 bg-white border border-slate-300 rounded shadow-md p-4 overflow-hidden select-none">
              {/* Fake Document Lines */}
              <div className="space-y-2 opacity-30">
                <div className="h-3 bg-slate-800 rounded w-3/4"></div>
                <div className="h-2 bg-slate-600 rounded w-full"></div>
                <div className="h-2 bg-slate-600 rounded w-5/6"></div>
                <div className="h-2 bg-slate-600 rounded w-4/5"></div>
                <div className="h-2 bg-slate-600 rounded w-full"></div>
                <div className="h-2 bg-slate-600 rounded w-2/3"></div>
                <div className="h-2 bg-slate-600 rounded w-full"></div>
                <div className="h-2 bg-slate-600 rounded w-5/6"></div>
              </div>

              {/* Bounding Box Box Overlay */}
              <div
                className="absolute border-2 border-dashed border-blue-600 bg-blue-500/20 rounded flex items-center justify-center pointer-events-none transition-all duration-300"
                style={{
                  top: `${Math.min(80, (ymin / 800) * 100)}%`,
                  left: `${Math.min(80, (xmin / 600) * 100)}%`,
                  width: `${Math.max(20, Math.min(80, ((xmax - xmin) / 600) * 100))}%`,
                  height: `${Math.max(15, Math.min(60, ((ymax - ymin) / 800) * 100))}%`
                }}
              >
                <span className="text-[9px] bg-blue-600 text-white font-mono px-1 rounded shadow-xs">
                  Sub-{subcriterionCode} Anchor
                </span>
              </div>
            </div>
          </div>

          {/* Right: Coordinate Inputs Form */}
          <form onSubmit={handleSaveCoordinateAnchor} className="p-5 flex flex-col justify-between overflow-y-auto space-y-4">
            <div className="space-y-3">
              <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                Coordinate Precision Anchor
              </h4>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700">Page Number</label>
                  <input
                    type="number"
                    min="1"
                    value={pageNumber}
                    onChange={(e) => setPageNumber(Number(e.target.value))}
                    className="w-full p-2 text-xs border border-slate-300 rounded"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700">Sub-Criterion</label>
                  <input
                    type="text"
                    value={subcriterionCode}
                    readOnly
                    className="w-full p-2 text-xs border border-slate-200 bg-slate-100 rounded font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-mono text-slate-600">Y-Min (Top)</label>
                  <input
                    type="number"
                    value={ymin}
                    onChange={(e) => setYmin(Number(e.target.value))}
                    className="w-full p-2 text-xs border border-slate-300 rounded font-mono"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-mono text-slate-600">X-Min (Left)</label>
                  <input
                    type="number"
                    value={xmin}
                    onChange={(e) => setXmin(Number(e.target.value))}
                    className="w-full p-2 text-xs border border-slate-300 rounded font-mono"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-mono text-slate-600">Y-Max (Bottom)</label>
                  <input
                    type="number"
                    value={ymax}
                    onChange={(e) => setYmax(Number(e.target.value))}
                    className="w-full p-2 text-xs border border-slate-300 rounded font-mono"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-mono text-slate-600">X-Max (Right)</label>
                  <input
                    type="number"
                    value={xmax}
                    onChange={(e) => setXmax(Number(e.target.value))}
                    className="w-full p-2 text-xs border border-slate-300 rounded font-mono"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700">Extracted Clause / Text</label>
                <textarea
                  rows={2}
                  value={extractedText}
                  onChange={(e) => setExtractedText(e.target.value)}
                  className="w-full p-2 text-xs border border-slate-300 rounded"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700">Evaluator Reference Note</label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full p-2 text-xs border border-slate-300 rounded"
                />
              </div>

              {successMsg && (
                <div className="p-2.5 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded font-medium">
                  ✓ {successMsg}
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg transition-colors shadow-xs"
            >
              {submitting ? 'Anchoring...' : 'Save Coordinate Anchor'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};

export default PdfBoundingBoxViewer;

