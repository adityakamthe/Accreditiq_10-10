/**
 * AccreditIQ Connect — Docked Picture-in-Picture Call Bar
 * 
 * Floats at the bottom right of the screen when a call is minimized,
 * allowing users to freely navigate the entire NBA platform while maintaining
 * live audio and meeting presence.
 */

import React, { useState, useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { RootState } from '@/store';
import { setActiveCall, setMinimizedCall } from '@/store/connectSlice';
import {
  Mic,
  MicOff,
  PhoneOff,
  Maximize2,
  Users,
  Clock,
} from 'lucide-react';

export default function CallBar() {
  const dispatch = useDispatch();
  const activeCall = useSelector((state: RootState) => state.connect.activeCall);
  const minimizedCall = useSelector((state: RootState) => state.connect.minimizedCall);

  const [isMicOn, setIsMicOn] = useState(true);
  const [durationSec, setDurationSec] = useState(0);

  useEffect(() => {
    if (!activeCall) return;
    const timer = setInterval(() => {
      setDurationSec((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [activeCall]);

  if (!activeCall || !minimizedCall) return null;

  const handleEndCall = async () => {
    try {
      const token = localStorage.getItem('token') || localStorage.getItem('accessToken');
      await fetch(`/api/connect/calls/${activeCall.callId}/end`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
    } catch {}
    dispatch(setActiveCall(null));
    dispatch(setMinimizedCall(false));
  };

  const formatDuration = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  return (
    <div
      className="fixed z-50 bottom-6 right-28 h-12 bg-slate-900/95 text-white rounded-2xl shadow-2xl border border-slate-700/80 px-4 flex items-center gap-3.5 backdrop-blur-md animate-in slide-in-from-bottom duration-200"
      style={{
        boxShadow: '0 10px 30px rgba(0,0,0,0.35), 0 0 20px rgba(79,70,229,0.25)',
      }}
    >
      {/* Pulse & Title */}
      <div className="flex items-center gap-2">
        <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
        <span className="font-bold text-xs max-w-[150px] truncate">
          {activeCall.title || 'Live Session'}
        </span>
      </div>

      {/* Duration */}
      <span className="text-[11px] text-slate-400 font-mono">
        {formatDuration(durationSec)}
      </span>

      <div className="h-4 w-px bg-slate-700" />

      {/* Controls */}
      <div className="flex items-center gap-1.5">
        <button
          onClick={() => setIsMicOn((p) => !p)}
          title={isMicOn ? 'Mute Mic' : 'Unmute Mic'}
          className={`p-1.5 rounded-lg transition-colors ${
            isMicOn ? 'hover:bg-slate-800 text-slate-300' : 'bg-rose-600 text-white'
          }`}
        >
          {isMicOn ? <Mic size={15} /> : <MicOff size={15} />}
        </button>

        <button
          onClick={() => dispatch(setMinimizedCall(false))}
          title="Expand Call (Full View)"
          className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-300 hover:text-white transition-colors"
        >
          <Maximize2 size={15} />
        </button>

        <button
          onClick={handleEndCall}
          title="End Call"
          className="p-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white transition-colors ml-1"
        >
          <PhoneOff size={15} />
        </button>
      </div>
    </div>
  );
}
