/**
 * AccreditIQ Connect — Announcement Composer Modal
 * 
 * Leadership Broadcast Creator:
 * - Scoped by permission (Group, College, Department)
 * - Dynamic live recipient count preview
 * - Mandatory acknowledgement option with deadline
 * - Official records with SHA-256 tamper hash
 */

import React, { useState, useEffect } from 'react';
import { useSelector } from 'react-redux';
import { RootState } from '@/store';
import {
  Megaphone,
  Users,
  AlertCircle,
  Calendar,
  X,
  Send,
  Shield,
  CheckCircle,
} from 'lucide-react';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onBroadcastSuccess?: () => void;
}

export default function AnnouncementComposerModal({
  isOpen,
  onClose,
  onBroadcastSuccess,
}: Props) {
  const user = useSelector((state: RootState) => state.auth.currentUser);
  const role = user?.role?.toLowerCase() || 'faculty';

  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [scopeType, setScopeType] = useState<'group' | 'college' | 'department'>('group');
  const [scopeId, setScopeId] = useState<string>('');
  const [priority, setPriority] = useState<'normal' | 'urgent'>('urgent');
  const [requiresAck, setRequiresAck] = useState(true);
  const [ackDeadline, setAckDeadline] = useState('');
  const [recipientCount, setRecipientCount] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Fetch live recipient count preview whenever scope changes
  useEffect(() => {
    if (!isOpen) return;

    const fetchPreview = async () => {
      try {
        const token = localStorage.getItem('token') || localStorage.getItem('accessToken');
        const res = await fetch(
          `/api/connect/announcements/preview-scope?type=${scopeType}&id=${scopeId}`,
          { headers: { Authorization: `Bearer ${token}` } }
        );
        if (res.ok) {
          const data = await res.json();
          setRecipientCount(data.recipientCount);
        }
      } catch (err) {
        console.error('Failed to preview scope:', err);
      }
    };

    fetchPreview();
  }, [isOpen, scopeType, scopeId]);

  if (!isOpen) return null;

  const handleBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !body.trim()) return;

    setSubmitting(true);
    try {
      const token = localStorage.getItem('token') || localStorage.getItem('accessToken');
      const res = await fetch('/api/connect/announcements', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          title: title.trim(),
          body: body.trim(),
          scope: { type: scopeType, id: scopeId || undefined },
          priority,
          requiresAck,
          ackDeadline: ackDeadline ? new Date(ackDeadline).toISOString() : undefined,
        }),
      });

      if (res.ok) {
        if (onBroadcastSuccess) onBroadcastSuccess();
        onClose();
      } else {
        const err = await res.json();
        alert(err.error || 'Failed to broadcast announcement');
      }
    } catch (err) {
      console.error('Broadcast error:', err);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-lg bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="px-5 py-4 bg-gradient-to-r from-indigo-700 to-indigo-800 text-white flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Megaphone size={18} />
            <h3 className="font-bold text-sm">Official Institutional Announcement</h3>
          </div>
          <button onClick={onClose} className="text-white/80 hover:text-white">
            <X size={18} />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleBroadcast} className="p-5 space-y-4 text-xs">
          {/* Scope Picker */}
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1.5">
              Broadcast Scope
            </label>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setScopeType('group')}
                className={`py-2 px-3 rounded-xl border text-center font-semibold transition-all ${
                  scopeType === 'group'
                    ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 shadow-xs'
                    : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
                }`}
              >
                All 9 Colleges
              </button>
              <button
                type="button"
                onClick={() => setScopeType('college')}
                className={`py-2 px-3 rounded-xl border text-center font-semibold transition-all ${
                  scopeType === 'college'
                    ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 shadow-xs'
                    : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
                }`}
              >
                Target College
              </button>
              <button
                type="button"
                onClick={() => setScopeType('department')}
                className={`py-2 px-3 rounded-xl border text-center font-semibold transition-all ${
                  scopeType === 'department'
                    ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 shadow-xs'
                    : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
                }`}
              >
                Department
              </button>
            </div>
          </div>

          {/* Recipient Count Banner */}
          <div className="bg-indigo-50/70 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-900 rounded-xl px-3 py-2 flex items-center justify-between text-indigo-900 dark:text-indigo-200">
            <div className="flex items-center gap-1.5">
              <Users size={14} className="text-indigo-600" />
              <span>Recipients in Scope:</span>
            </div>
            <span className="font-bold text-sm">
              {recipientCount !== null ? recipientCount : 'Calculating...'}
            </span>
          </div>

          {/* Title */}
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
              Notice Title
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Mandatory Pre-Audit Submission Deadline"
              className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-900 dark:text-slate-100"
            />
          </div>

          {/* Body */}
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
              Announcement Directive
            </label>
            <textarea
              required
              rows={4}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Provide the official directive, affected criteria, and required actions..."
              className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-900 dark:text-slate-100 resize-none"
            />
          </div>

          {/* Acknowledgement Options */}
          <div className="bg-slate-50 dark:bg-slate-800/60 p-3 rounded-xl space-y-2 border border-slate-200 dark:border-slate-700/60">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={requiresAck}
                onChange={(e) => setRequiresAck(e.target.checked)}
                className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              />
              <span className="font-bold text-slate-800 dark:text-slate-200">
                Require Mandatory Acknowledgement Tracker
              </span>
            </label>

            {requiresAck && (
              <div className="pl-6 pt-1 flex items-center gap-2">
                <Calendar size={14} className="text-slate-400" />
                <span className="text-slate-500 text-[11px]">Due By:</span>
                <input
                  type="datetime-local"
                  value={ackDeadline}
                  onChange={(e) => setAckDeadline(e.target.value)}
                  className="bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 px-2 py-1 rounded-lg text-xs"
                />
              </div>
            )}
          </div>

          {/* Submit */}
          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="flex items-center gap-1.5 px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold shadow-md shadow-indigo-500/25 active:scale-95 transition-all"
            >
              <Send size={14} />
              <span>{submitting ? 'Broadcasting...' : 'Broadcast Notice'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
