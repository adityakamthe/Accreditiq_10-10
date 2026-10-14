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
  const [mentions, setMentions] = useState<string[]>([]);
  const [isRecording, setIsRecording] = useState(false);
  const [mediaRecorder, setMediaRecorder] = useState<MediaRecorder | null>(null);
  const [audioChunks, setAudioChunks] = useState<Blob[]>([]);
  const [mentionFilter, setMentionFilter] = useState<string | null>(null);
  const [contextFilter, setContextFilter] = useState<string | null>(null);
  const [slashFilter, setSlashFilter] = useState(false);
  const [availableUsers, setAvailableUsers] = useState<any[]>([]);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const SLASH_COMMANDS = [
    { cmd: '/task ', title: '/task <name>', desc: 'Assign a structured task action card' },
    { cmd: '/request ', title: '/request <doc>', desc: 'Request an evidence document upload' },
    { cmd: '/remind ', title: '/remind <text>', desc: 'Set a compliance deadline reminder' },
    { cmd: '/status', title: '/status', desc: 'Request an immediate progress status check' },
  ];

  const NBA_CRITERIA = [
    { id: 'C1', title: 'Criterion 1: Vision, Mission & PEOs' },
    { id: 'C2', title: 'Criterion 2: Program Curriculum & Teaching-Learning' },
    { id: 'C3', title: 'Criterion 3: Course Outcomes & Program Outcomes' },
    { id: 'C4', title: 'Criterion 4: Students Performance' },
    { id: 'C5', title: 'Criterion 5: Faculty Information & Contributions' },
    { id: 'C6', title: 'Criterion 6: Facilities & Technical Support' },
    { id: 'C7', title: 'Criterion 7: Continuous Improvement' },
    { id: 'C8', title: 'Criterion 8: First Year Academics' },
    { id: 'C9', title: 'Criterion 9: Student Support Systems' },
    { id: 'C10', title: 'Criterion 10: Governance, Institutional Support & Finance' },
  ];

  // Load colleagues for mention autocomplete
  useEffect(() => {
    const loadUsers = async () => {
      try {
        const token = localStorage.getItem('token') || localStorage.getItem('accessToken');
        const res = await fetch('/api/admin/users', {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) {
          const d = await res.json();
          setAvailableUsers(d.users || []);
        }
      } catch {}
    };
    loadUsers();
  }, []);

  // Sync draft when conversationId changes
  useEffect(() => {
    setText(drafts[conversationId] || '');
  }, [conversationId]);

  // Persist draft on change and detect @ or #
  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const val = e.target.value;
    setText(val);
    dispatch(setDraft({ conversationId, draft: val }));
    connectSocket.sendTyping(conversationId, val.length > 0);

    // Detect slash commands
    if (val.startsWith('/') && !val.includes(' ')) {
      setSlashFilter(true);
    } else {
      setSlashFilter(false);
    }

    // Detect @ or # near cursor
    const cursor = e.target.selectionStart;
    const textBefore = val.slice(0, cursor);
    const lastAt = textBefore.lastIndexOf('@');
    const lastHash = textBefore.lastIndexOf('#');

    if (lastAt !== -1 && cursor - lastAt <= 15 && !textBefore.slice(lastAt).includes(' ')) {
      setMentionFilter(textBefore.slice(lastAt + 1).toLowerCase());
      setContextFilter(null);
    } else if (lastHash !== -1 && cursor - lastHash <= 10 && !textBefore.slice(lastHash).includes(' ')) {
      setContextFilter(textBefore.slice(lastHash + 1).toLowerCase());
      setMentionFilter(null);
    } else {
      setMentionFilter(null);
      setContextFilter(null);
    }
  };

  const handleSelectSlash = (cmd: string) => {
    setText(cmd);
    setSlashFilter(false);
    setTimeout(() => textareaRef.current?.focus(), 50);
  };

  const handleSelectMention = (u: any) => {
    const atIdx = text.lastIndexOf('@');
    const newText = text.slice(0, atIdx) + `@${u.name} ` + text.slice(textareaRef.current?.selectionStart || text.length);
    setText(newText);
    setMentions((prev) => Array.from(new Set([...prev, u.id])));
    setMentionFilter(null);
    setTimeout(() => textareaRef.current?.focus(), 50);
  };

  const handleSelectCriterion = (c: any) => {
    const hashIdx = text.lastIndexOf('#');
    const newText = text.slice(0, hashIdx) + `#${c.id} ` + text.slice(textareaRef.current?.selectionStart || text.length);
    setText(newText);
    dispatch(
      setPreAttachedContext({
        type: 'criterion',
        id: c.id,
        title: c.title,
        deepLink: `/criteria/${c.id}`,
      })
    );
    setContextFilter(null);
    setTimeout(() => textareaRef.current?.focus(), 50);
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

    let requestCardPayload: any = undefined;
    let computedBody = bodyToSend;

    if (bodyToSend.startsWith('/task ')) {
      const taskText = bodyToSend.slice(6).trim();
      computedBody = `📋 Task Directive: ${taskText}`;
      requestCardPayload = {
        cardType: 'task_request',
        payload: { taskName: taskText, assignedBy: user?.name },
      };
    } else if (bodyToSend.startsWith('/remind ')) {
      const reminderText = bodyToSend.slice(8).trim();
      computedBody = `⏰ Compliance Reminder: ${reminderText}`;
      requestCardPayload = {
        cardType: 'deadline_reminder',
        payload: { reminder: reminderText },
      };
    } else if (bodyToSend.startsWith('/request ')) {
      const docName = bodyToSend.slice(9).trim();
      computedBody = `📁 Evidence Request: ${docName}`;
      requestCardPayload = {
        cardType: 'evidence_request',
        payload: { documentName: docName, criterion: preAttachedContext?.id || 'NBA Criterion' },
      };
    } else if (bodyToSend.trim() === '/status') {
      computedBody = `📊 Status Check: Progress update requested`;
      requestCardPayload = {
        cardType: 'status_check',
        payload: { prompt: 'Please confirm status and progress for this Criterion work.' },
      };
    }

    const payload: any = {
      body: computedBody,
      type: attachments.length > 0 ? 'file' : requestCardPayload ? 'card' : 'text',
      replyToId: replyTo?.id,
      priority,
      attachments,
      context: contextPayload,
      clientMsgId,
    };
    if (requestCardPayload) {
      payload.requestCard = requestCardPayload;
    }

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
    <div className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-2.5 relative">
      {/* @ Mention Autocomplete Menu */}
      {mentionFilter !== null && (
        <div className="absolute bottom-full left-2.5 right-2.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl shadow-xl p-1.5 mb-2 max-h-40 overflow-y-auto text-xs z-30">
          <p className="text-[10px] uppercase font-bold text-slate-400 px-2 py-0.5">Mention Colleague</p>
          {availableUsers
            .filter((u) => u.name?.toLowerCase().includes(mentionFilter))
            .slice(0, 6)
            .map((u) => (
              <div
                key={u.id}
                onClick={() => handleSelectMention(u)}
                className="px-2 py-1.5 hover:bg-indigo-50 dark:hover:bg-slate-700 rounded-lg cursor-pointer flex items-center justify-between"
              >
                <span className="font-semibold text-slate-800 dark:text-slate-200">{u.name}</span>
                <span className="text-[10px] uppercase text-slate-400">{u.role}</span>
              </div>
            ))}
        </div>
      )}

      {/* # Context Autocomplete Menu */}
      {contextFilter !== null && (
        <div className="absolute bottom-full left-2.5 right-2.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl shadow-xl p-1.5 mb-2 max-h-40 overflow-y-auto text-xs z-30">
          <p className="text-[10px] uppercase font-bold text-amber-500 px-2 py-0.5">Attach NBA Criterion</p>
          {NBA_CRITERIA
            .filter((c) => c.title.toLowerCase().includes(contextFilter) || c.id.toLowerCase().includes(contextFilter))
            .map((c) => (
              <div
                key={c.id}
                onClick={() => handleSelectCriterion(c)}
                className="px-2 py-1.5 hover:bg-amber-50 dark:hover:bg-slate-700 rounded-lg cursor-pointer flex items-center justify-between"
              >
                <span className="font-semibold text-slate-800 dark:text-slate-200">{c.title}</span>
                <span className="text-[10px] font-bold bg-amber-100 dark:bg-amber-900/60 text-amber-800 px-1 rounded">{c.id}</span>
              </div>
            ))}
        </div>
      )}

      {/* / Slash Command Autocomplete Menu */}
      {slashFilter && (
        <div className="absolute bottom-full left-2.5 right-2.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl shadow-xl p-1.5 mb-2 max-h-48 overflow-y-auto text-xs z-30">
          <p className="text-[10px] uppercase font-bold text-indigo-500 px-2 py-0.5">Quick Action Commands</p>
          {SLASH_COMMANDS.filter((s) => s.cmd.startsWith(text)).map((s) => (
            <div
              key={s.cmd}
              onClick={() => handleSelectSlash(s.cmd)}
              className="px-2 py-1.5 hover:bg-indigo-50 dark:hover:bg-slate-700 rounded-lg cursor-pointer flex items-center justify-between"
            >
              <div>
                <span className="font-bold text-indigo-600 dark:text-indigo-400 font-mono">{s.title}</span>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">{s.desc}</p>
              </div>
            </div>
          ))}
        </div>
      )}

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
