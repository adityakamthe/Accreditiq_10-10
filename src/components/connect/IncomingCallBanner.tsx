/**
 * AccreditIQ Connect — Incoming Call Ringing Banner
 * 
 * Pops up across all tabs when an institutional call or huddle is initiated.
 */

import React from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { RootState } from '@/store';
import { setActiveCall, setIncomingCall } from '@/store/connectSlice';
import { Phone, PhoneOff, Video, Users } from 'lucide-react';

export default function IncomingCallBanner() {
  const dispatch = useDispatch();
  const incomingCall = useSelector((state: RootState) => state.connect.incomingCall);

  if (!incomingCall) return null;

  const handleJoin = async () => {
    try {
      const token = localStorage.getItem('token') || localStorage.getItem('accessToken');
      const res = await fetch(`/api/connect/calls/${incomingCall.callId}/token`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        dispatch(
          setActiveCall({
            callId: incomingCall.callId,
            conversationId: incomingCall.conversationId,
            kind: incomingCall.kind,
            livekitRoom: incomingCall.livekitRoom,
            token: data.token,
            title: `${incomingCall.callerName}'s Call`,
          })
        );
      }
    } catch (err) {
      console.error('Join call error:', err);
    }
  };

  const handleDecline = () => {
    dispatch(setIncomingCall(null));
  };

  return (
    <div
      className="fixed z-50 top-6 right-6 w-80 bg-slate-900/95 text-white rounded-2xl shadow-2xl border border-slate-700/80 p-4 backdrop-blur-md animate-in slide-in-from-top duration-200"
      style={{
        boxShadow: '0 20px 40px rgba(0,0,0,0.4), 0 0 25px rgba(99,102,241,0.3)',
      }}
    >
      <div className="flex items-center gap-3 mb-3">
        <div className="w-10 h-10 rounded-xl bg-indigo-600/30 border border-indigo-500/50 flex items-center justify-center text-indigo-400 relative">
          <Phone size={18} className="animate-bounce" />
          <span className="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-emerald-500 animate-ping" />
        </div>
        <div className="flex-1 min-w-0">
          <h4 className="font-bold text-xs truncate">{incomingCall.callerName}</h4>
          <p className="text-[10px] text-slate-400 capitalize">
            Incoming {incomingCall.kind} • {incomingCall.callerRole}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 text-xs">
        <button
          onClick={handleDecline}
          className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold transition-colors"
        >
          <PhoneOff size={14} className="text-rose-400" />
          <span>Decline</span>
        </button>

        <button
          onClick={handleJoin}
          className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold shadow-md shadow-emerald-600/30 transition-all active:scale-95"
        >
          <Phone size={14} />
          <span>Join</span>
        </button>
      </div>
    </div>
  );
}
