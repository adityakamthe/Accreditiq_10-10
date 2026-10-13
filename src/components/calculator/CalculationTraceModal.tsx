import React, { useState, useEffect } from 'react';
import { API_BASE } from '@/config/api';

interface CalculationResult {
  value: number;
  rawValue?: number;
  steps: string[];
  warnings: string[];
  [key: string]: any;
}

interface CalculationTraceModalProps {
  isOpen: boolean;
  onClose: () => void;
  calculatorType: string;
  title: string;
}

export default function CalculationTraceModal({
  isOpen,
  onClose,
  calculatorType,
  title,
}: CalculationTraceModalProps) {
  const [params, setParams] = useState<Record<string, any>>({});
  const [result, setResult] = useState<CalculationResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Initialize sensible defaults for the selected calculator
  useEffect(() => {
    if (!isOpen) return;

    let initial: Record<string, any> = {};
    if (calculatorType === 'sfr') {
      initial = { u1: 60, u2: 60, u3: 60, f: 9, maxMarks: 20 };
    } else if (calculatorType === 'fsi') {
      initial = { f1: 8, f2: 9, f3: 9, rf: 9, maxMarks: 25 };
    } else if (calculatorType === 'cad_phd') {
      initial = {
        professors: [1, 1, 1],
        associateProfs: [2, 2, 2],
        assistantProfs: [6, 6, 6],
        cadreRequired: 9,
        phdCount: [3, 4, 4],
        regularFaculty: [9, 9, 9],
      };
    } else if (calculatorType === 'placement_index') {
      initial = {
        years: [
          { x: 45, y: 5, n: 60 },
          { x: 48, y: 4, n: 60 },
          { x: 50, y: 6, n: 60 },
        ],
        maxMarks: 40,
      };
    } else if (calculatorType === 'fret') {
      initial = { baseCount: 10, retainedCounts: [9, 8, 8], maxMarks: 25 };
    } else {
      initial = { directAttainment: 74.5, indirectAttainment: 78.0 };
    }

    setParams(initial);
    calculate(calculatorType, initial);
  }, [isOpen, calculatorType]);

  async function calculate(type: string, payload: Record<string, any>) {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${API_BASE}/api/calculator/${type}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Calculation failed');
      setResult(data);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs animate-fade-in">
      <div className="card w-full max-w-2xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden border border-slate-200 bg-white text-slate-900">
        {/* Modal Header */}
        <div className="p-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-blue-600 animate-pulse" />
            <h3 className="font-bold text-base text-slate-900">{title}</h3>
            <span className="text-xs px-2 py-0.5 rounded bg-blue-100 text-blue-800 font-mono font-medium">
              Deterministic Math Engine
            </span>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-700 text-lg font-bold p-1 rounded hover:bg-slate-200 transition-colors"
          >
            ✕
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-5 overflow-y-auto space-y-4 flex-1">
          {/* Quick parameter tuner */}
          <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-600 mb-2">
              Formula Parameters
            </div>
            {calculatorType === 'sfr' && (
              <div className="grid grid-cols-4 gap-2 text-xs">
                <div>
                  <label className="text-slate-600 font-medium block mb-1">UG1 (Students)</label>
                  <input
                    type="number"
                    value={params.u1 ?? 60}
                    onChange={(e) => {
                      const updated = { ...params, u1: Number(e.target.value) };
                      setParams(updated);
                      calculate('sfr', updated);
                    }}
                    className="w-full bg-white border border-slate-200 rounded p-1.5 text-slate-900 font-medium shadow-xs"
                  />
                </div>
                <div>
                  <label className="text-slate-600 font-medium block mb-1">UG2 (Students)</label>
                  <input
                    type="number"
                    value={params.u2 ?? 60}
                    onChange={(e) => {
                      const updated = { ...params, u2: Number(e.target.value) };
                      setParams(updated);
                      calculate('sfr', updated);
                    }}
                    className="w-full bg-white border border-slate-200 rounded p-1.5 text-slate-900 font-medium shadow-xs"
                  />
                </div>
                <div>
                  <label className="text-slate-600 font-medium block mb-1">UG3 (Students)</label>
                  <input
                    type="number"
                    value={params.u3 ?? 60}
                    onChange={(e) => {
                      const updated = { ...params, u3: Number(e.target.value) };
                      setParams(updated);
                      calculate('sfr', updated);
                    }}
                    className="w-full bg-white border border-slate-200 rounded p-1.5 text-slate-900 font-medium shadow-xs"
                  />
                </div>
                <div>
                  <label className="text-slate-600 font-medium block mb-1">Faculty (F)</label>
                  <input
                    type="number"
                    value={params.f ?? 9}
                    onChange={(e) => {
                      const updated = { ...params, f: Number(e.target.value) };
                      setParams(updated);
                      calculate('sfr', updated);
                    }}
                    className="w-full bg-white border border-slate-200 rounded p-1.5 text-slate-900 font-medium shadow-xs"
                  />
                </div>
              </div>
            )}

            {calculatorType === 'fsi' && (
              <div className="grid grid-cols-4 gap-2 text-xs">
                <div>
                  <label className="text-slate-600 font-medium block mb-1">F1 (Faculty CAY)</label>
                  <input
                    type="number"
                    value={params.f1 ?? 8}
                    onChange={(e) => {
                      const updated = { ...params, f1: Number(e.target.value) };
                      setParams(updated);
                      calculate('fsi', updated);
                    }}
                    className="w-full bg-white border border-slate-200 rounded p-1.5 text-slate-900 font-medium shadow-xs"
                  />
                </div>
                <div>
                  <label className="text-slate-600 font-medium block mb-1">F2 (Faculty CAYm1)</label>
                  <input
                    type="number"
                    value={params.f2 ?? 9}
                    onChange={(e) => {
                      const updated = { ...params, f2: Number(e.target.value) };
                      setParams(updated);
                      calculate('fsi', updated);
                    }}
                    className="w-full bg-white border border-slate-200 rounded p-1.5 text-slate-900 font-medium shadow-xs"
                  />
                </div>
                <div>
                  <label className="text-slate-600 font-medium block mb-1">F3 (Faculty CAYm2)</label>
                  <input
                    type="number"
                    value={params.f3 ?? 9}
                    onChange={(e) => {
                      const updated = { ...params, f3: Number(e.target.value) };
                      setParams(updated);
                      calculate('fsi', updated);
                    }}
                    className="w-full bg-white border border-slate-200 rounded p-1.5 text-slate-900 font-medium shadow-xs"
                  />
                </div>
                <div>
                  <label className="text-slate-600 font-medium block mb-1">Required (RF)</label>
                  <input
                    type="number"
                    value={params.rf ?? 9}
                    onChange={(e) => {
                      const updated = { ...params, rf: Number(e.target.value) };
                      setParams(updated);
                      calculate('fsi', updated);
                    }}
                    className="w-full bg-white border border-slate-200 rounded p-1.5 text-slate-900 font-medium shadow-xs"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Loading or Error */}
          {loading && (
            <div className="p-4 text-center text-sm text-blue-700 flex items-center justify-center gap-2">
              <span className="inline-block w-4 h-4 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
              Computing deterministic audit marks...
            </div>
          )}

          {error && (
            <div className="p-3 rounded bg-red-50 border border-red-200 text-red-700 text-xs">
              {error}
            </div>
          )}

          {/* Result Score Card */}
          {result && !loading && (
            <div className="space-y-4">
              <div className="flex items-center justify-between p-4 rounded-lg bg-blue-50 border border-blue-200">
                <div>
                  <div className="text-xs uppercase font-bold text-blue-800">Awarded Marks</div>
                  <div className="text-3xl font-black text-blue-700 tabular-nums">
                    {result.value}
                  </div>
                </div>
                {result.sfrRatio && (
                  <div className="text-right">
                    <div className="text-xs uppercase font-semibold text-slate-500">SFR Ratio</div>
                    <div className="text-xl font-bold text-slate-800 tabular-nums">{result.sfrRatio}:1</div>
                  </div>
                )}
                {result.fsiRatio && (
                  <div className="text-right">
                    <div className="text-xs uppercase font-semibold text-slate-500">Avg Faculty (AF)</div>
                    <div className="text-xl font-bold text-slate-800 tabular-nums">{result.af}</div>
                  </div>
                )}
              </div>

              {/* Step-by-Step Mathematical Trace */}
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-slate-600 mb-2">
                  Auditor Mathematical Trace
                </div>
                <div className="space-y-1.5 font-mono text-xs">
                  {result.steps?.map((step, idx) => (
                    <div
                      key={idx}
                      className="p-2 rounded bg-slate-50 border border-slate-200 text-slate-800 flex items-start gap-2"
                    >
                      <span className="text-blue-700 font-bold select-none">{idx + 1}.</span>
                      <span>{step}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Compliance Warnings */}
              {result.warnings && result.warnings.length > 0 && (
                <div>
                  <div className="text-xs font-bold uppercase tracking-wider text-amber-800 mb-2">
                    NBA Regulatory Warnings & Conditions
                  </div>
                  <div className="space-y-1.5 text-xs">
                    {result.warnings.map((w, idx) => (
                      <div
                        key={idx}
                        className="p-2.5 rounded bg-amber-50 border border-amber-200 text-amber-900 flex items-center gap-2"
                      >
                        <span className="text-amber-600 font-bold">⚠️</span>
                        <span>{w}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="p-3 border-t border-slate-200 bg-slate-50 flex items-center justify-between text-xs text-slate-500">
          <span>Tier-II UG Engineering GAPC V4.0 Compliance</span>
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
