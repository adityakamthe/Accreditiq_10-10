import React from 'react';
import { Award, FileCheck2, CheckCircle, AlertTriangle, Calendar, Users, Clock } from 'lucide-react';
import type { ExecOverviewData } from '@/hooks/useExecData';

interface KpiStripProps {
  kpis: ExecOverviewData['kpis'];
  onTileClick: (kpiKey: string) => void;
}

// Mini SVG Sparkline Component
function Sparkline({ data, color }: { data: number[]; color: string }) {
  if (!data || data.length < 2) {
    return <div className="h-6 w-16 bg-slate-100 rounded" />;
  }

  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min || 1;
  const width = 64;
  const height = 24;

  const points = data
    .map((val, idx) => {
      const x = (idx / (data.length - 1)) * width;
      const y = height - ((val - min) / range) * (height - 4) - 2;
      return `${x},${y}`;
    })
    .join(' ');

  return (
    <svg width={width} height={height} className="overflow-visible">
      <polyline
        fill="none"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={points}
      />
    </svg>
  );
}

export default function KpiStrip({ kpis, onTileClick }: KpiStripProps) {
  const tiles = [
    {
      key: 'readiness',
      title: 'Readiness Index',
      value: `${kpis.readiness.value}%`,
      sparkline: kpis.readiness.sparkline,
      color: '#2563EB',
      icon: Award,
      desc: 'Cumulative criteria completion',
    },
    {
      key: 'evidence',
      title: 'Evidence Health',
      value: `${kpis.evidence_completeness.value}%`,
      sparkline: kpis.evidence_completeness.sparkline,
      color: '#059669',
      icon: FileCheck2,
      desc: 'Verified documents uploaded',
    },
    {
      key: 'approved',
      title: 'Criteria Approved',
      value: `${kpis.criteria_approved.value}`,
      unit: kpis.criteria_approved.unit,
      sparkline: kpis.criteria_approved.sparkline,
      color: '#15803D',
      icon: CheckCircle,
      desc: 'Approved by Coordinator/HOD',
    },
    {
      key: 'overdue_tasks',
      title: 'Overdue Tasks',
      value: `${kpis.overdue_tasks.value}`,
      sparkline: kpis.overdue_tasks.sparkline,
      color: kpis.overdue_tasks.value > 0 ? '#DC2626' : '#15803D',
      icon: AlertTriangle,
      desc: 'Tasks past deadline',
    },
    {
      key: 'events_proof',
      title: 'Events with Proof',
      value: `${kpis.events_closed_proof.value}`,
      sparkline: kpis.events_closed_proof.sparkline,
      color: '#7C3AED',
      icon: Calendar,
      desc: 'Workshops/Guest talks verified',
    },
    {
      key: 'active_faculty',
      title: 'Active Faculty',
      value: `${kpis.faculty_active_week.value}`,
      sparkline: kpis.faculty_active_week.sparkline,
      color: '#0284C7',
      icon: Users,
      desc: 'Active past 7 days',
    },
    {
      key: 'deadline',
      title: 'Days to Deadline',
      value: `${kpis.days_to_deadline.value}`,
      unit: 'days',
      sparkline: kpis.days_to_deadline.sparkline,
      color: '#D97706',
      icon: Clock,
      desc: 'Until SAR final portal filing',
    },
  ];

  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
      {tiles.map((tile) => {
        const Icon = tile.icon;
        return (
          <div
            key={tile.key}
            onClick={() => onTileClick(tile.key)}
            className="p-3.5 bg-white border border-slate-200 rounded-xl hover:border-slate-300 hover:shadow-sm transition-all cursor-pointer flex flex-col justify-between group"
          >
            <div>
              <div className="flex items-center justify-between text-slate-400 group-hover:text-blue-600 transition-colors mb-1.5">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 truncate">
                  {tile.title}
                </span>
                <Icon className="w-3.5 h-3.5 flex-shrink-0" />
              </div>
              <div className="flex items-baseline gap-1">
                <span className="text-xl font-extrabold text-slate-900 tracking-tight">
                  {tile.value}
                </span>
                {tile.unit && (
                  <span className="text-[10px] font-semibold text-slate-400">
                    {tile.unit}
                  </span>
                )}
              </div>
            </div>

            {/* Sparkline & Subtitle */}
            <div className="mt-3 flex items-center justify-between pt-2 border-t border-slate-100">
              <span className="text-[10px] text-slate-400 truncate max-w-[70px]">
                {tile.desc}
              </span>
              <Sparkline data={tile.sparkline} color={tile.color} />
            </div>
          </div>
        );
      })}
    </div>
  );
}
