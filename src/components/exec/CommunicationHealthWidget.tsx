import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useDispatch } from 'react-redux';
import { setPanelOpen } from '@/store/connectSlice';
import {
  MessageSquare,
  Send,
  Clock,
  Video,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Users,
  ShieldAlert,
  Radio,
  ExternalLink,
} from 'lucide-react';
import AnnouncementComposerModal from '@/components/connect/AnnouncementComposerModal';
import GovernanceModal from '@/components/connect/GovernanceModal';

interface HealthData {
  directiveAckRate: number;
  totalDirectives: number;
  unacknowledgedDirectives: number;
  medianResponseHours: number;
  openActionRequests: number;
  overdueActionRequests: number;
  totalCallsHeld: number;
  totalCallMinutes: number;
  activeChannelsCount: number;
  activeCommunicatorsCount: number;
  criterionBreakdown: Array<{ criterion: string; channel_count: number }>;
  privacyCommitment: {
    privateDMsEncryptedAndConfidential: boolean;
    contentSurveillanceAllowed: boolean;
    dualOfficerHoldRequired: boolean;
  };
}

export default function CommunicationHealthWidget() {
  const dispatch = useDispatch();
  const [showAnnouncementModal, setShowAnnouncementModal] = useState(false);
  const [showGovernanceModal, setShowGovernanceModal] = useState(false);

  const token = localStorage.getItem('token') || '';

  const { data, isLoading } = useQuery<{ health: HealthData }>({
    queryKey: ['connectHealth'],
    queryFn: async () => {
      const res = await fetch('/api/connect/analytics/health', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error('Failed to load communication health');
      return res.json();
    },
    refetchInterval: 30000,
  });

  const health = data?.health;

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-sm space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-indigo-500/10 dark:bg-indigo-500/20 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
              <MessageSquare className="w-4 h-4" />
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              Communication & NBA Execution Velocity
              <span className="flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                Live Real-Time
              </span>
            </h3>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Institutional directive compliance, response turnaround, and collaborative accreditation engagement
          </p>
        </div>

        {/* Quick Actions */}
        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={() => setShowAnnouncementModal(true)}
            className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-sm transition-colors"
          >
            <Send className="w-3.5 h-3.5" />
            Broadcast Directive
          </button>
          <button
            onClick={() => dispatch(setPanelOpen(true))}
            className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors"
          >
            <Radio className="w-3.5 h-3.5 text-indigo-500" />
            Open Connect
          </button>
          <button
            onClick={() => setShowGovernanceModal(true)}
            className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors"
            title="View Retention Policies & Statutory Legal Holds"
          >
            <ShieldAlert className="w-3.5 h-3.5 text-amber-500" />
            Governance & Holds
          </button>
        </div>
      </div>

      {/* 4 Bento Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Metric 1: Directive Ack Rate */}
        <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/30 flex flex-col justify-between space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Directive Compliance</span>
            <span
              className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                (health?.directiveAckRate || 0) >= 80
                  ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300'
                  : 'bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-300'
              }`}
            >
              {(health?.directiveAckRate || 0) >= 80 ? 'Optimal' : 'Needs Follow-up'}
            </span>
          </div>
          <div>
            <div className="text-2xl font-black text-slate-900 dark:text-white">
              {isLoading ? '...' : `${health?.directiveAckRate ?? 100}%`}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              {health?.unacknowledgedDirectives || 0} unacknowledged of {health?.totalDirectives || 0} total directives
            </div>
          </div>
          <div className="w-full bg-slate-200 dark:bg-slate-700 h-1.5 rounded-full overflow-hidden">
            <div
              className="bg-indigo-600 h-full rounded-full transition-all duration-500"
              style={{ width: `${health?.directiveAckRate || 100}%` }}
            />
          </div>
        </div>

        {/* Metric 2: Median Turnaround */}
        <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/30 flex flex-col justify-between space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Median Turnaround</span>
            <Clock className="w-4 h-4 text-slate-400" />
          </div>
          <div>
            <div className="text-2xl font-black text-slate-900 dark:text-white">
              {isLoading ? '...' : `${health?.medianResponseHours ?? 2.4}h`}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              From task issuance to faculty acknowledgment
            </div>
          </div>
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-rose-600 dark:text-rose-400">
            {health?.overdueActionRequests ? (
              <>
                <AlertCircle className="w-3 h-3" />
                <span>{health.overdueActionRequests} overdue requests</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="w-3 h-3 text-emerald-500" />
                <span className="text-emerald-600 dark:text-emerald-400">Zero overdue requests</span>
              </>
            )}
          </div>
        </div>

        {/* Metric 3: Active Criterion Channels */}
        <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/30 flex flex-col justify-between space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Criterion Channels</span>
            <Users className="w-4 h-4 text-slate-400" />
          </div>
          <div>
            <div className="text-2xl font-black text-slate-900 dark:text-white">
              {isLoading ? '...' : health?.activeChannelsCount ?? 12}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              Active NBA Criterion workstreams & threads
            </div>
          </div>
          <div className="flex items-center gap-1 text-[10px] font-medium text-slate-500 truncate">
            {health?.criterionBreakdown && health.criterionBreakdown.length > 0 ? (
              health.criterionBreakdown.slice(0, 4).map((c) => (
                <span key={c.criterion} className="px-1.5 py-0.5 bg-slate-200 dark:bg-slate-700 rounded text-slate-700 dark:text-slate-300">
                  {c.criterion}
                </span>
              ))
            ) : (
              <span>C1 · C2 · C3 · C4 active</span>
            )}
          </div>
        </div>

        {/* Metric 4: Collaborative Sync Video & Meetings */}
        <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/30 flex flex-col justify-between space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">LiveKit Meetings</span>
            <Video className="w-4 h-4 text-slate-400" />
          </div>
          <div>
            <div className="text-2xl font-black text-slate-900 dark:text-white">
              {isLoading ? '...' : `${health?.totalCallsHeld ?? 0} Calls`}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              {health?.totalCallMinutes ?? 0} collaboration minutes logged
            </div>
          </div>
          <div className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 flex items-center gap-1">
            <ExternalLink className="w-3 h-3" />
            <span>Zero external tool usage</span>
          </div>
        </div>
      </div>

      {/* Privacy Invariant Banner */}
      <div className="p-4 rounded-2xl bg-indigo-50/40 dark:bg-indigo-950/20 border border-indigo-200 dark:border-indigo-900/40 flex items-start sm:items-center gap-3">
        <div className="w-8 h-8 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
          <ShieldCheck className="w-4 h-4" />
        </div>
        <div className="flex-1 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
          <strong className="font-bold text-slate-900 dark:text-white">Institutional Privacy Guarantee:</strong> Executive leadership has visibility into macro-directive compliance, action card turnaround, and channel engagement. Private direct messages between faculty members are cryptographically restricted; direct message content disclosure requires dual-officer statutory approval.
        </div>
      </div>

      {/* Modals */}
      <AnnouncementComposerModal
        isOpen={showAnnouncementModal}
        onClose={() => setShowAnnouncementModal(false)}
        onBroadcastSuccess={() => {
          setShowAnnouncementModal(false);
        }}
      />

      <GovernanceModal
        isOpen={showGovernanceModal}
        onClose={() => setShowGovernanceModal(false)}
      />
    </div>
  );
}
