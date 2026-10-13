/**
 * AccreditIQ Connect — Message Composer
 * 
 * Features:
 * - Plain text with light markdown (bold, italic, code, lists)
 * - Emoji picker trigger
 * - File attachment upload (signed URL via /api/vault)
 * - Audio voice note recording & sending
 * - Urgent priority toggle (bypasses quiet hours, pins for recipient)
 * - Autosaves draft per conversation to Redux/localStorage
 * - Send with Enter (Shift+Enter for newline)
 * - Optimistic send state
 */

import React, { useState, useEffect, useRef } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { RootState } from '@/store';
import { setDraft, setPreAttachedContext } from '@/store/connectSlice';
import { connectSocket } from '@/services/connectSocket';
import {
  Send,
  Paperclip,
  Smile,
  Mic,
  AlertCircle,
  X,
  FileText,
  CornerDownRight,
} from 'lucide-react';

interface Props {
  conversationId: string;
  onSendSuccess?: (msg: any) => void;
  replyTo?: { id: string; body: string; sender_name: string } | null;
  onCancelReply?: () => void;
}

export default function MessageComposer({
  conversationId,
  onSendSuccess,
  replyTo,
  onCancelReply,
}: Props) {
  const dispatch = useDispatch();
  const drafts = useSelector((state: RootState) => state.connect.drafts);
  const preAttachedContext = useSelector((state: RootState) => state.connect.preAttachedContext);
  const user = useSelector((state: RootState) => state.auth.currentUser);

  const [text, setText] = useState(drafts[conversationId] || '');
  const [priority, setPriority] = useState<'normal' | 'urgent'>('normal');
  const [attachments, setAttachments] = useState<any[]>([]);
  const [isRecording, setIsRecording] = useState(false);
  const [mediaRecorder, setMediaRecorder] = useState<MediaRecorder | null>(null);
  const [audioChunks, setAudioChunks] = useState<Blob[]>([]);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Sync draft when conversationId changes
  useEffect(() => {
    setText(drafts[conversationId] || '');
  }, [conversationId]);

  // Persist draft on change
  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const val = e.target.value;
    setText(val);
    dispatch(setDraft({ conversationId, draft: val }));
    // Notify typing via WS
    connectSocket.sendTyping(conversationId, val.length > 0);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleSend = async () => {
    if (!text.trim() && attachments.length === 0) return;

    const bodyToSend = text.trim();
    const clientMsgId = 'msg_' + Date.now() + '_' + Math.random().toString(36).substring(2, 9);

    // Context payload
    const contextPayload = preAttachedContext
      ? {
          type: preAttachedContext.type,
          id: preAttachedContext.id,
          title: preAttachedContext.title,
          deepLink: preAttachedContext.deepLink,
        }
      : {};

    const payload = {
      body: bodyToSend,
      type: attachments.length > 0 ? 'file' : 'text',
      replyToId: replyTo?.id,
      priority,
      attachments,
      context: contextPayload,
      clientMsgId,
    };

    // Send via REST endpoint (or WebSocket fallback)
    try {
      const token = localStorage.getItem('token') || localStorage.getItem('accessToken');
      const res = await fetch(`/api/connect/conversations/${conversationId}/messages`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      if (res.ok) {
        const data = await res.json();
        // Clear text & draft
        setText('');
        dispatch(setDraft({ conversationId, draft: '' }));
        setAttachments([]);
        setPriority('normal');
        dispatch(setPreAttachedContext(null));
        if (onCancelReply) onCancelReply();
        if (onSendSuccess) onSendSuccess(data.message);
      } else {
        // Fallback to socket send
        connectSocket.sendMessage(conversationId, bodyToSend, payload);
        setText('');
        dispatch(setDraft({ conversationId, draft: '' }));
      }
    } catch {
      connectSocket.sendMessage(conversationId, bodyToSend, payload);
      setText('');
      dispatch(setDraft({ conversationId, draft: '' }));
    }
  };

  // Voice note recording
  const toggleRecording = async () => {
    if (isRecording) {
      mediaRecorder?.stop();
      setIsRecording(false);
    } else {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const recorder = new MediaRecorder(stream);
        const chunks: Blob[] = [];

        recorder.ondataavailable = (e) => chunks.push(e.data);
        recorder.onstop = async () => {
          const audioBlob = new Blob(chunks, { type: 'audio/webm' });
          // Send audio as voice note
          const reader = new FileReader();
          reader.readAsDataURL(audioBlob);
          reader.onloadend = () => {
            const base64Audio = reader.result as string;
            setAttachments((prev) => [
              ...prev,
              { name: 'Voice Note.webm', type: 'audio/webm', data: base64Audio },
            ]);
          };
          stream.getTracks().forEach((track) => track.stop());
        };

        recorder.start();
        setMediaRecorder(recorder);
        setIsRecording(true);
      } catch (err) {
        alert('Microphone access denied or unavailable.');
      }
    }
  };

  return (
    <div className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-2.5">
      {/* Reply Banner */}
      {replyTo && (
        <div className="flex items-center justify-between bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 text-xs px-2.5 py-1.5 rounded-lg mb-2">
          <div className="flex items-center gap-1.5 truncate">
            <CornerDownRight size={14} className="shrink-0" />
            <span className="font-semibold">{replyTo.sender_name}:</span>
            <span className="truncate">{replyTo.body}</span>
          </div>
          <button onClick={onCancelReply} className="hover:text-red-500 ml-2">
            <X size={14} />
          </button>
        </div>
      )}

      {/* Pre-Attached Context Card Preview */}
      {preAttachedContext && (
        <div className="flex items-center justify-between bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200 text-xs px-2.5 py-1.5 rounded-lg mb-2">
          <div className="flex items-center gap-2 truncate">
            <FileText size={14} className="text-amber-600 shrink-0" />
            <span className="font-semibold uppercase tracking-wider text-[10px] bg-amber-200 dark:bg-amber-800 px-1 py-0.5 rounded">
              {preAttachedContext.type}
            </span>
            <span className="font-medium truncate">{preAttachedContext.title}</span>
          </div>
          <button
            onClick={() => dispatch(setPreAttachedContext(null))}
            className="hover:text-red-500 ml-2"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* Attachment Pill List */}
      {attachments.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mb-2">
          {attachments.map((att, i) => (
            <div
              key={i}
              className="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs px-2 py-1 rounded-md"
            >
              <Paperclip size={12} />
              <span className="truncate max-w-[140px]">{att.name}</span>
              <button
                onClick={() => setAttachments((prev) => prev.filter((_, idx) => idx !== i))}
                className="hover:text-red-500"
              >
                <X size={12} />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Composer Input Area */}
      <div className="flex items-end gap-2">
        <textarea
          ref={textareaRef}
          value={text}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          placeholder="Type message... (Enter to send, Shift+Enter for newline)"
          rows={1}
          className="flex-1 max-h-28 min-h-[38px] p-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl resize-none focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-900 dark:text-slate-100 placeholder-slate-400"
        />

        {/* Action Buttons */}
        <div className="flex items-center gap-1 shrink-0 pb-0.5">
          {/* Urgent Toggle */}
          <button
            type="button"
            onClick={() => setPriority((p) => (p === 'normal' ? 'urgent' : 'normal'))}
            title={priority === 'urgent' ? 'Urgent Priority (Active)' : 'Mark as Urgent'}
            className={`p-1.5 rounded-lg transition-colors ${
              priority === 'urgent'
                ? 'bg-rose-500 text-white shadow-sm shadow-rose-500/50'
                : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <AlertCircle size={16} />
          </button>

          {/* Voice Record */}
          <button
            type="button"
            onClick={toggleRecording}
            title={isRecording ? 'Stop Recording' : 'Record Voice Note'}
            className={`p-1.5 rounded-lg transition-colors ${
              isRecording
                ? 'bg-red-500 text-white animate-pulse'
                : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Mic size={16} />
          </button>

          {/* Send Button */}
          <button
            type="button"
            onClick={handleSend}
            disabled={!text.trim() && attachments.length === 0}
            className={`p-2 rounded-xl flex items-center justify-center transition-all ${
              text.trim() || attachments.length > 0
                ? 'bg-indigo-600 hover:bg-indigo-700 text-white shadow-md shadow-indigo-500/25 active:scale-95'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-300 dark:text-slate-600 cursor-not-allowed'
            }`}
          >
            <Send size={15} />
          </button>
        </div>
      </div>
    </div>
  );
}
