/**
 * AccreditIQ Connect — Poll Card View
 * 
 * Interactive in-chat voting:
 * - Option selection with live percentage bars
 * - Voting records via /api/connect/polls/:id/vote
 */

import React, { useState } from 'react';
import { useSelector } from 'react-redux';
import { RootState } from '@/store';
import { BarChart3, Check } from 'lucide-react';

interface Props {
  poll: {
    id: string;
    question: string;
    options: { id: number; text: string }[];
    expires_at?: string;
    votes?: { user_id: string; option_index: number }[];
  };
}

export default function PollCardView({ poll }: Props) {
  const currentUser = useSelector((state: RootState) => state.auth.currentUser);
  const [votes, setVotes] = useState(poll.votes || []);
  const [submitting, setSubmitting] = useState(false);

  const totalVotes = votes.length;
  const myVote = votes.find((v) => v.user_id === currentUser?.id)?.option_index;

  const handleVote = async (optionIndex: number) => {
    if (submitting) return;
    setSubmitting(true);
    try {
      const token = localStorage.getItem('token') || localStorage.getItem('accessToken');
      const res = await fetch(`/api/connect/polls/${poll.id}/vote`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ optionIndex }),
      });

      if (res.ok) {
        setVotes((prev) => {
          const filtered = prev.filter((v) => v.user_id !== currentUser?.id);
          return [...filtered, { user_id: currentUser?.id || '', option_index: optionIndex }];
        });
      }
    } catch (err) {
      console.error('Vote error:', err);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-3 my-2 shadow-xs text-xs">
      <div className="flex items-center gap-1.5 font-bold text-slate-800 dark:text-slate-200 mb-2">
        <BarChart3 size={15} className="text-indigo-600" />
        <span>{poll.question}</span>
      </div>

      <div className="space-y-1.5">
        {poll.options?.map((opt) => {
          const optVotes = votes.filter((v) => v.option_index === opt.id).length;
          const pct = totalVotes > 0 ? Math.round((optVotes / totalVotes) * 100) : 0;
          const isSelected = myVote === opt.id;

          return (
            <button
              key={opt.id}
              disabled={submitting}
              onClick={() => handleVote(opt.id)}
              className={`w-full text-left relative overflow-hidden rounded-lg border p-2 transition-all ${
                isSelected
                  ? 'border-indigo-500 bg-indigo-50/50 dark:bg-indigo-950/40 text-indigo-950 dark:text-indigo-200'
                  : 'border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-900/50 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {/* Progress bar background fill */}
              <div
                className="absolute inset-y-0 left-0 bg-indigo-200/40 dark:bg-indigo-700/20 transition-all duration-300"
                style={{ width: `${pct}%` }}
              />

              <div className="relative flex items-center justify-between text-xs font-medium">
                <span className="flex items-center gap-1.5">
                  {isSelected && <Check size={12} className="text-indigo-600 font-bold" />}
                  <span>{opt.text}</span>
                </span>
                <span className="font-bold text-[11px] text-slate-500 dark:text-slate-400">
                  {pct}% ({optVotes})
                </span>
              </div>
            </button>
          );
        })}
      </div>

      <div className="mt-2 text-[10px] text-slate-400 text-right">
        Total votes: {totalVotes}
      </div>
    </div>
  );
}
