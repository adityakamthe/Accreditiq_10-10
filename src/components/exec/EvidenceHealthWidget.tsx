import React from 'react';
import { FileCheck2, AlertCircle, Clock, ShieldCheck } from 'lucide-react';

interface EvidenceHealthProps {
  criteria: Array<{
    criterion_id: string;
    title: string;
    verified: number;
    pending: number;
    missing: number;
    expiring_90_days: number;
    total_required: number;
  }> | undefined;
  expiringDocuments: Array<{
    id: string;
    criterion_id: string;
    file_name: string;
    expiry_date: string;
    days_left: number;
    owner: string;
  }> | undefined;
  isLoading: boolean;
}

export default function EvidenceHealthWidget({
  criteria = [],
  expiringDocuments = [],
  isLoading,
}: EvidenceHealthProps) {
  if (isLoading) {
    return (
      <div className="bg-white border border-slate-200 rounded-2xl p-6 h-80 flex items-center justify-center animate-pulse">
        <div className="text-slate-400 text-xs font-semibold">Loading evidence vault health...</div>
      </div>
    );
  }

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <FileCheck2 className="w-4 h-4 text-emerald-600" />
            <span>Evidence Health & Document Expiry</span>
          </h3>
          <p className="text-xs text-slate-500">
            Answers: Is evidence physically verified, pending, missing, or expiring within 90 days?
          </p>
        </div>
      </div>

      {/* Stacked Bars per Criterion */}
      <div className="space-y-2.5 pt-1">
        {criteria.map((c) => {
          const verifiedPct = (c.verified / c.total_required) * 100;
          const pendingPct = (c.pending / c.total_required) * 100;
          const missingPct = (c.missing / c.total_required) * 100;

          return (
            <div key={c.criterion_id} className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-900">
                  {c.criterion_id} — <span className="font-normal text-slate-600">{c.title}</span>
                </span>
                <span className="text-[11px] text-slate-500 font-mono">
                  {c.verified} verified / {c.total_required} required
                </span>
              </div>
              <div className="w-full h-3 bg-slate-100 rounded-md overflow-hidden flex border border-slate-200">
                <div
                  className="bg-emerald-600 h-full transition-all duration-700"
                  style={{ width: `${verifiedPct}%` }}
                  title={`${c.verified} Verified`}
                />
                <div
                  className="bg-amber-400 h-full transition-all duration-700"
                  style={{ width: `${pendingPct}%` }}
                  title={`${c.pending} Pending Review`}
                />
                <div
                  className="bg-red-500 h-full transition-all duration-700"
                  style={{ width: `${missingPct}%` }}
                  title={`${c.missing} Missing Evidence`}
                />
              </div>
            </div>
          );
        })}
      </div>

      {/* Expiring Documents Callout */}
      {expiringDocuments.length > 0 && (
        <div className="mt-4 pt-4 border-t border-slate-100 space-y-2">
          <h4 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-amber-600" />
            <span>Expiring Documents Within 90 Days ({expiringDocuments.length})</span>
          </h4>
          <div className="space-y-1.5">
            {expiringDocuments.map((doc) => (
              <div
                key={doc.id}
                className="p-2.5 rounded-lg border border-amber-200 bg-amber-50/60 flex items-center justify-between text-xs"
              >
                <div className="space-y-0.5">
                  <div className="font-bold text-slate-900">{doc.file_name}</div>
                  <div className="text-[11px] text-slate-500">
                    Criterion: <strong>{doc.criterion_id}</strong> • Owner: <strong>{doc.owner}</strong>
                  </div>
                </div>
                <div className="text-right">
                  <span className="px-2 py-0.5 rounded bg-amber-200 text-amber-900 font-bold text-[10px]">
                    Expires in {doc.days_left}d ({doc.expiry_date})
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
