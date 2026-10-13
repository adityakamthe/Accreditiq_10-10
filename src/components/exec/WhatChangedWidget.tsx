import React, { useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts';
import { History, Filter, FileText, CheckCircle2, RotateCcw, ListTodo, Calendar, Award } from 'lucide-react';
import type { ChangeFeedItem, ChangesSummaryItem } from '@/hooks/useExecData';

interface WhatChangedProps {
  feedItems: ChangeFeedItem[] | undefined;
  summaryData: ChangesSummaryItem[] | undefined;
  isLoading: boolean;
  selectedType: string;
  onSelectType: (type: string) => void;
}

export default function WhatChangedWidget({
  feedItems,
  summaryData,
  isLoading,
  selectedType,
  onSelectType,
}: WhatChangedProps) {
  const [activeTab, setActiveTab] = useState<'chart' | 'feed'>('feed');

  const getEntityIcon = (type: string) => {
    switch (type) {
      case 'evidence':
        return <FileText className="w-3.5 h-3.5 text-blue-600" />;
      case 'narrative':
        return <Award className="w-3.5 h-3.5 text-indigo-600" />;
      case 'approval':
        return <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />;
      case 'return':
        return <RotateCcw className="w-3.5 h-3.5 text-red-600" />;
      case 'task':
        return <ListTodo className="w-3.5 h-3.5 text-amber-600" />;
      default:
        return <Calendar className="w-3.5 h-3.5 text-purple-600" />;
    }
  };

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <History className="w-4 h-4 text-blue-600" />
            <span>What Changed Since Last Visit</span>
          </h3>
          <p className="text-xs text-slate-500">
            Answers: What work was completed, modified, or returned across criteria?
          </p>
        </div>

        {/* View Toggle */}
        <div className="flex items-center gap-2">
          <div className="flex items-center bg-slate-100 p-0.5 rounded-lg border border-slate-200 text-xs">
            <button
              onClick={() => setActiveTab('feed')}
              className={`px-3 py-1 rounded-md font-semibold transition-all ${
                activeTab === 'feed' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              Activity Feed
            </button>
            <button
              onClick={() => setActiveTab('chart')}
              className={`px-3 py-1 rounded-md font-semibold transition-all ${
                activeTab === 'chart' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              Stacked Breakdown
            </button>
          </div>
        </div>
      </div>

      {/* Filter Chips */}
      <div className="flex items-center gap-1.5 flex-wrap text-xs pt-1">
        <Filter className="w-3 h-3 text-slate-400 mr-1" />
        {['all', 'evidence', 'narrative', 'approval', 'return', 'task'].map((t) => (
          <button
            key={t}
            onClick={() => onSelectType(t === 'all' ? '' : t)}
            className={`px-2.5 py-0.5 rounded-full capitalize text-[11px] font-semibold border transition-all ${
              (t === 'all' && !selectedType) || selectedType === t
                ? 'bg-blue-50 text-blue-700 border-blue-300 font-bold'
                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {/* Tab 1: Stacked Bar Chart */}
      {activeTab === 'chart' && (
        <div className="h-72 w-full pt-2">
          {summaryData && summaryData.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={summaryData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="date" tick={{ fontSize: 10, fill: '#94a3b8' }} />
                <YAxis tick={{ fontSize: 10, fill: '#94a3b8' }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#ffffff',
                    borderRadius: '8px',
                    boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)',
                    fontSize: '12px',
                    borderColor: '#e2e8f0',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '8px' }} />
                <Bar dataKey="evidence" name="Evidence Added" stackId="a" fill="#2563EB" />
                <Bar dataKey="narrative" name="Narrative Drafted" stackId="a" fill="#6366F1" />
                <Bar dataKey="approval" name="Approvals" stackId="a" fill="#15803D" />
                <Bar dataKey="return" name="Returns" stackId="a" fill="#DC2626" />
                <Bar dataKey="task" name="Tasks Closed" stackId="a" fill="#D97706" />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-full flex items-center justify-center text-xs text-slate-400">
              No change volume recorded in this time range.
            </div>
          )}
        </div>
      )}

      {/* Tab 2: Activity Feed List */}
      {activeTab === 'feed' && (
        <div className="max-h-80 overflow-y-auto space-y-2.5 pr-1 divide-y divide-slate-100">
          {feedItems && feedItems.length > 0 ? (
            feedItems.map((item) => (
              <div key={item.id} className="pt-2.5 first:pt-0 flex items-start gap-3">
                <div className="p-2 rounded-lg bg-slate-50 border border-slate-200 mt-0.5 flex-shrink-0">
                  {getEntityIcon(item.entity_type)}
                </div>
                <div className="flex-1 space-y-0.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="font-bold text-xs text-slate-900">{item.actor_name}</span>
                      <span className="text-[10px] text-slate-400">({item.actor_role})</span>
                      {item.criterion_id && (
                        <span className="px-1.5 py-0.2 rounded bg-slate-100 text-slate-700 font-mono text-[10px] font-bold">
                          {item.criterion_id}
                        </span>
                      )}
                    </div>
                    <span className="text-[10px] text-slate-400 font-mono">
                      {new Date(item.at).toLocaleDateString()} {new Date(item.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 leading-snug">{item.summary}</p>
                </div>
              </div>
            ))
          ) : (
            <div className="py-10 text-center text-xs text-slate-400">
              No change events matching current filters.
            </div>
          )}
        </div>
      )}
    </div>
  );
}
