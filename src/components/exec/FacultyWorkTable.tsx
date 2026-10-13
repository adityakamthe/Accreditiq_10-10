import React, { useState } from 'react';
import { Users, Mail, Heart, Clock, ArrowRight, ShieldCheck, AlertCircle, X } from 'lucide-react';
import type { FacultyWorkItem } from '@/hooks/useExecData';

interface FacultyWorkTableProps {
  faculty: FacultyWorkItem[] | undefined;
  isLoading: boolean;
  onSendMessage: (user: FacultyWorkItem, mode: 'message' | 'appreciate' | 'request_update') => void;
}

export default function FacultyWorkTable({
  faculty = [],
  isLoading,
  onSendMessage,
}: FacultyWorkTableProps) {
  const [selectedUser, setSelectedUser] = useState<FacultyWorkItem | null>(null);

  if (isLoading) {
    return (
      <div className="bg-white border border-slate-200 rounded-2xl p-6 h-80 flex items-center justify-center animate-pulse">
        <div className="text-slate-400 text-xs font-semibold">Loading faculty workload and activity...</div>
      </div>
    );
  }

  const getStatusChip = (status: FacultyWorkItem['status_chip']) => {
    switch (status) {
      case 'on_track':
        return <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">On Track</span>;
      case 'at_risk':
        return <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800">At Risk</span>;
      case 'blocked':
        return <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-100 text-red-800">Blocked</span>;
    }
  };

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Users className="w-4 h-4 text-blue-600" />
            <span>Faculty Contributors & Workload Distribution</span>
          </h3>
          <p className="text-xs text-slate-500">
            Answers: Who is doing the work, who is behind, and who needs leadership intervention?
          </p>
        </div>
        <span className="text-xs text-slate-400 font-semibold">
          {faculty.length} Faculty Members Scoped
        </span>
      </div>

      {/* Table */}
      <div className="overflow-x-auto border border-slate-200 rounded-xl">
        <table className="w-full text-xs text-left">
          <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200">
            <tr>
              <th className="p-3">Faculty Member</th>
              <th className="p-3">Role</th>
              <th className="p-3">Assigned Criteria</th>
              <th className="p-3 text-right">Completion</th>
              <th className="p-3 text-center">Open Tasks</th>
              <th className="p-3 text-center">Overdue</th>
              <th className="p-3 text-center">Status</th>
              <th className="p-3 text-right">Executive Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {faculty.map((f) => (
              <tr key={f.user_id} className="hover:bg-slate-50/80 transition-colors">
                <td className="p-3">
                  <div className="font-bold text-slate-900">{f.name}</div>
                  <div className="text-[11px] text-slate-400 font-mono">{f.email}</div>
                </td>
                <td className="p-3 uppercase text-[10px] font-bold text-slate-500">{f.role}</td>
                <td className="p-3">
                  <div className="flex items-center gap-1 flex-wrap">
                    {f.assigned_criteria.map((c) => (
                      <span key={c} className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 font-mono text-[10px] font-semibold">
                        {c}
                      </span>
                    ))}
                  </div>
                </td>
                <td className="p-3 text-right font-bold text-slate-900">{f.completion_pct}%</td>
                <td className="p-3 text-center font-semibold text-slate-700">{f.open_tasks}</td>
                <td className="p-3 text-center font-bold">
                  {f.overdue_tasks > 0 ? (
                    <span className="text-red-600 bg-red-50 px-1.5 py-0.5 rounded">{f.overdue_tasks}</span>
                  ) : (
                    <span className="text-slate-400">0</span>
                  )}
                </td>
                <td className="p-3 text-center">{getStatusChip(f.status_chip)}</td>
                <td className="p-3 text-right">
                  <div className="flex items-center justify-end gap-1.5">
                    <button
                      onClick={() => onSendMessage(f, 'appreciate')}
                      className="p-1.5 rounded-lg bg-pink-50 text-pink-700 hover:bg-pink-100 transition-colors"
                      title="Appreciate contribution"
                    >
                      <Heart className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => onSendMessage(f, 'request_update')}
                      className="p-1.5 rounded-lg bg-amber-50 text-amber-700 hover:bg-amber-100 transition-colors"
                      title="Request update"
                    >
                      <Clock className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => onSendMessage(f, 'message')}
                      className="p-1.5 rounded-lg bg-blue-50 text-blue-700 hover:bg-blue-100 transition-colors"
                      title="Direct message"
                    >
                      <Mail className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
