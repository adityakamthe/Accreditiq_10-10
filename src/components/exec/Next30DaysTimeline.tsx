import React from 'react';
import { Calendar, Clock, AlertCircle, FileCheck, CheckCircle2 } from 'lucide-react';

interface Next30DaysProps {
  items: Array<{
    id: string;
    date: string;
    type: 'task_deadline' | 'review_event' | 'document_expiry';
    title: string;
    criterion_id: string;
    owner: string;
    proof_status: string;
  }> | undefined;
  isLoading: boolean;
}

export default function Next30DaysTimeline({ items = [], isLoading }: Next30DaysProps) {
  if (isLoading) {
    return (
      <div className="bg-white border border-slate-200 rounded-2xl p-6 h-72 flex items-center justify-center animate-pulse">
        <div className="text-slate-400 text-xs font-semibold">Loading upcoming 30-day milestones...</div>
      </div>
    );
  }

  const getTypeBadge = (type: string) => {
    switch (type) {
      case 'task_deadline':
        return <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-50 text-blue-700">Task Deadline</span>;
      case 'review_event':
        return <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-purple-50 text-purple-700">Review Event</span>;
      case 'document_expiry':
        return <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-50 text-amber-700">Document Expiry</span>;
    }
  };

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Calendar className="w-4 h-4 text-blue-600" />
            <span>Next 30 Days Critical Calendar</span>
          </h3>
          <p className="text-xs text-slate-500">
            Answers: What is happening in the next 30 days across deadlines, reviews, and expiries?
          </p>
        </div>
        <span className="text-xs text-slate-400 font-semibold">{items.length} Upcoming Events</span>
      </div>

      {/* Timeline items */}
      <div className="space-y-3 pt-1">
        {items.map((item) => (
          <div
            key={item.id}
            className="p-3 rounded-xl border border-slate-200 hover:border-slate-300 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-2"
          >
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs font-extrabold text-slate-900">{item.date}</span>
                {getTypeBadge(item.type)}
                <span className="px-1.5 py-0.2 rounded bg-slate-100 text-slate-700 font-mono text-[10px] font-semibold">
                  {item.criterion_id}
                </span>
              </div>
              <h4 className="text-xs font-bold text-slate-900">{item.title}</h4>
              <div className="text-[11px] text-slate-500">
                Lead Owner: <strong>{item.owner}</strong> • Proof Status: <strong>{item.proof_status}</strong>
              </div>
            </div>

            <div className="flex items-center gap-1.5 text-xs text-slate-400">
              <Clock className="w-3.5 h-3.5" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
