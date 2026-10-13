/**
 * AccreditIQ Connect — Live Acknowledgement Tracker Modal
 * 
 * Provides leaders with:
 * - Real-time statistics (read count, acknowledged count, pending count)
 * - List of acknowledged members with timestamps
 * - 1-Click "Remind Non-Responders" action notifying only unacknowledged members
 */

import React, { useState, useEffect } from 'react';
import {
  CheckCircle2,
  Clock,
  Bell,
  X,
  Users,
  AlertCircle,
  Send,
} from 'lucide-react';

interface Props {
  announcementId: string;
  isOpen: boolean;
  onClose: () => void;
}

export default function AckTrackerModal({
  announcementId,
  isOpen,
  onClose,
}: Props) {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [reminding, setReminding] = useState(false);
  const [remindResult, setRemindResult] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const fetchTracker = async () => {
      try {
        const token = localStorage.getItem('token') || localStorage.getItem('accessToken');
        const res = await fetch(`/api/connect/announcements/${announcementId}/tracker`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) {
          const json = await res.json();
          setData(json);
        }
      } catch (err) {
        console.error('Failed to load tracker:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchTracker();
  }, [isOpen, announcementId]);

  if (!isOpen) return null;

  const handleRemind = async () => {
    setReminding(true);
    setRemindResult(null);
    try {
      const token = localStorage.getItem('token') || localStorage.getItem('accessToken');
      const res = await fetch(`/api/connect/announcements/${announcementId}/remind`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const json = await res.json();
        setRemindResult(`Reminder dispatched to ${json.remindedCount} non-responders.`);
      }
    } catch (err) {
      console.error('Failed to send reminders:', err);
    } finally {
      setReminding(false);
    }
  };

  const ackCount = data?.stats?.total_acknowledged || 0;
  const readCount = data?.stats?.total_read || 0;

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-lg bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div>
            <h3 className="font-bold text-sm text-slate-900 dark:text-slate-100">
              Live Acknowledgement Tracker
            </h3>
            <p className="text-xs text-slate-500">Official Directive Compliance Audit</p>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600">
            <X size={18} />
          </button>
        </div>

        {/* Content */}
        <div className="p-5 space-y-4 text-xs">
          {/* Stat Cards */}
          <div className="grid grid-cols-2 gap-3">
            <div className="bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-xl p-3">
              <span className="text-emerald-700 dark:text-emerald-300 font-semibold block text-[11px]">
                Acknowledged
              </span>
              <span className="text-2xl font-extrabold text-emerald-900 dark:text-emerald-100">
                {ackCount}
              </span>
            </div>

            <div className="bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 rounded-xl p-3">
              <span className="text-blue-700 dark:text-blue-300 font-semibold block text-[11px]">
                Seen / Read
              </span>
              <span className="text-2xl font-extrabold text-blue-900 dark:text-blue-100">
                {readCount}
              </span>
            </div>
          </div>

          {/* Remind Non-Responders Banner */}
          <div className="bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl p-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Bell size={16} className="text-amber-500" />
              <div>
                <p className="font-bold text-slate-800 dark:text-slate-200">
                  Notify Unacknowledged Staff
                </p>
                <p className="text-[11px] text-slate-500">
                  Sends high-priority notification to members who have not responded.
                </p>
              </div>
            </div>
            <button
              onClick={handleRemind}
              disabled={reminding}
              className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg font-bold shrink-0 transition-all shadow-xs"
            >
              {reminding ? 'Reminding...' : 'Remind All'}
            </button>
          </div>

          {remindResult && (
            <div className="p-2.5 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200 rounded-xl font-medium flex items-center gap-2">
              <CheckCircle2 size={14} />
              <span>{remindResult}</span>
            </div>
          )}

          {/* Members List */}
          <div>
            <h4 className="font-bold text-slate-700 dark:text-slate-300 mb-2 uppercase text-[10px] tracking-wider">
              Acknowledged Responses
            </h4>
            <div className="max-h-48 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 p-1">
              {data?.acknowledged_members?.length === 0 ? (
                <div className="p-4 text-center text-slate-400">
                  No responses recorded yet
                </div>
              ) : (
                data?.acknowledged_members?.map((m: any) => (
                  <div key={m.id} className="p-2 flex items-center justify-between">
                    <div>
                      <p className="font-semibold text-slate-800 dark:text-slate-200">{m.name}</p>
                      <p className="text-[10px] text-slate-400">
                        {new Date(m.ack_at).toLocaleString()}
                      </p>
                    </div>
                    <span className="text-emerald-600 font-bold text-[10px] bg-emerald-50 dark:bg-emerald-950 px-1.5 py-0.5 rounded">
                      ACKNOWLEDGED
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
