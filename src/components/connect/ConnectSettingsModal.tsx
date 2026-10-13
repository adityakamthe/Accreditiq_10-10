/**
 * AccreditIQ Connect — Notification & Quiet Hours Settings Modal
 * 
 * Configures:
 * - Do Not Disturb (DND) with automatic duration timer
 * - Institutional Quiet Hours schedule (e.g. 22:00 - 07:00)
 * - Browser Web Push Notifications registration and VAPID handshake
 * - Push notification test dispatch
 */

import React, { useState, useEffect } from 'react';
import {
  Bell,
  Moon,
  Clock,
  Volume2,
  VolumeX,
  ShieldAlert,
  CheckCircle2,
  AlertCircle,
  X,
  Send,
  Smartphone,
} from 'lucide-react';

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

function urlB64ToUint8Array(base64String: string) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export default function ConnectSettingsModal({ isOpen, onClose }: Props) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testingPush, setTestingPush] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  // Settings State
  const [dndMode, setDndMode] = useState<'off' | '1h' | '4h' | '8h' | 'tomorrow'>('off');
  const [quietHoursEnabled, setQuietHoursEnabled] = useState(false);
  const [quietStart, setQuietStart] = useState('22:00');
  const [quietEnd, setQuietEnd] = useState('07:00');
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [pushEnabled, setPushEnabled] = useState(false);

  useEffect(() => {
    if (!isOpen) return;

    const loadSettings = async () => {
      try {
        const token = localStorage.getItem('token') || localStorage.getItem('accessToken');
        const res = await fetch('/api/connect/settings', {
          headers: { Authorization: `Bearer ${token}` },
        });

        if (res.ok) {
          const json = await res.json();
          const s = json.settings || {};
          if (s.quiet_hours) {
            setQuietHoursEnabled(!!s.quiet_hours.enabled);
            setQuietStart(s.quiet_hours.start || '22:00');
            setQuietEnd(s.quiet_hours.end || '07:00');
          }
          if (s.dnd_until && new Date(s.dnd_until) > new Date()) {
            setDndMode('1h');
          } else {
            setDndMode('off');
          }
        }

        // Check browser notification permission
        if ('Notification' in window && Notification.permission === 'granted') {
          setPushEnabled(true);
        }
      } catch (err) {
        console.error('Failed to load connect settings:', err);
      } finally {
        setLoading(false);
      }
    };

    loadSettings();
  }, [isOpen]);

  if (!isOpen) return null;

  // Subscribe to Web Push
  const enableBrowserPush = async () => {
    try {
      if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
        alert('Web push is not supported in this browser.');
        return;
      }

      const permission = await Notification.requestPermission();
      if (permission !== 'granted') {
        alert('Notification permission was denied.');
        return;
      }

      const token = localStorage.getItem('token') || localStorage.getItem('accessToken');
      const keyRes = await fetch('/api/connect/push/vapid-public-key', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const { publicKey } = await keyRes.json();

      const reg = await navigator.serviceWorker.register('/sw.js');
      await navigator.serviceWorker.ready;

      let sub = await reg.pushManager.getSubscription();
      if (!sub) {
        sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlB64ToUint8Array(publicKey),
        });
      }

      // Save subscription to backend
      const subJson = sub.toJSON();
      await fetch('/api/connect/push/subscribe', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          subscription: {
            endpoint: sub.endpoint,
            keys: subJson.keys,
          },
          device: navigator.userAgent,
        }),
      });

      setPushEnabled(true);
      setStatusMessage('Web Push notifications enabled for this device.');
    } catch (err) {
      console.error('Push registration error:', err);
      alert('Failed to register browser push notifications.');
    }
  };

  // Test Push Notification
  const handleTestPush = async () => {
    setTestingPush(true);
    try {
      const token = localStorage.getItem('token') || localStorage.getItem('accessToken');
      const res = await fetch('/api/connect/push/test', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        setStatusMessage('Test push notification dispatched! Check your desktop/device tray.');
      }
    } catch (err) {
      console.error('Failed to send test push:', err);
    } finally {
      setTestingPush(false);
    }
  };

  // Save Settings
  const handleSave = async () => {
    setSaving(true);
    try {
      let dndUntil: Date | null = null;
      const now = new Date();
      if (dndMode === '1h') dndUntil = new Date(now.getTime() + 60 * 60 * 1000);
      else if (dndMode === '4h') dndUntil = new Date(now.getTime() + 4 * 60 * 60 * 1000);
      else if (dndMode === '8h') dndUntil = new Date(now.getTime() + 8 * 60 * 60 * 1000);
      else if (dndMode === 'tomorrow') {
        const tomorrow = new Date();
        tomorrow.setDate(tomorrow.getDate() + 1);
        tomorrow.setHours(8, 0, 0, 0);
        dndUntil = tomorrow;
      }

      const token = localStorage.getItem('token') || localStorage.getItem('accessToken');
      const res = await fetch('/api/connect/settings', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          quiet_hours: {
            enabled: quietHoursEnabled,
            start: quietStart,
            end: quietEnd,
          },
          dnd_until: dndUntil ? dndUntil.toISOString() : null,
        }),
      });

      if (res.ok) {
        setStatusMessage('Settings updated successfully.');
        setTimeout(onClose, 800);
      }
    } catch (err) {
      console.error('Save settings error:', err);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Bell size={18} className="text-indigo-600" />
            <h3 className="font-bold text-sm text-slate-900 dark:text-slate-100">
              Notification & Focus Preferences
            </h3>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600">
            <X size={18} />
          </button>
        </div>

        {/* Content */}
        <div className="p-5 space-y-5 text-xs">
          {/* Status message */}
          {statusMessage && (
            <div className="p-2.5 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200 rounded-xl font-medium flex items-center gap-2">
              <CheckCircle2 size={14} />
              <span>{statusMessage}</span>
            </div>
          )}

          {/* Do Not Disturb (DND) */}
          <div>
            <div className="flex items-center gap-2 mb-2 font-bold text-slate-800 dark:text-slate-200">
              <Moon size={15} className="text-indigo-500" />
              <span>Do Not Disturb (DND)</span>
            </div>
            <p className="text-[11px] text-slate-500 mb-2">
              Temporarily mute notifications. Urgent priority directives will still break through.
            </p>
            <div className="grid grid-cols-5 gap-1.5">
              {(['off', '1h', '4h', '8h', 'tomorrow'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setDndMode(mode)}
                  className={`py-1.5 px-2 rounded-lg font-semibold text-[11px] border transition-all ${
                    dndMode === mode
                      ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300'
                      : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  {mode === 'off' ? 'Off' : mode === 'tomorrow' ? 'Morning' : mode}
                </button>
              ))}
            </div>
          </div>

          {/* Institutional Quiet Hours */}
          <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
            <div className="flex items-center justify-between mb-1.5">
              <div className="flex items-center gap-2 font-bold text-slate-800 dark:text-slate-200">
                <Clock size={15} className="text-indigo-500" />
                <span>Scheduled Quiet Hours</span>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={quietHoursEnabled}
                  onChange={(e) => setQuietHoursEnabled(e.target.checked)}
                  className="sr-only peer"
                />
                <div className="w-9 h-5 bg-slate-200 peer-focus:outline-none rounded-full peer dark:bg-slate-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-indigo-600"></div>
              </label>
            </div>
            <p className="text-[11px] text-slate-500 mb-2">
              Automatically silence routine messaging outside official hours.
            </p>

            {quietHoursEnabled && (
              <div className="flex items-center gap-3 bg-slate-50 dark:bg-slate-800/60 p-2.5 rounded-xl">
                <div>
                  <span className="text-[10px] text-slate-400 block mb-0.5">Start</span>
                  <input
                    type="time"
                    value={quietStart}
                    onChange={(e) => setQuietStart(e.target.value)}
                    className="p-1 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs"
                  />
                </div>
                <span className="text-slate-400 font-bold mt-3">to</span>
                <div>
                  <span className="text-[10px] text-slate-400 block mb-0.5">End</span>
                  <input
                    type="time"
                    value={quietEnd}
                    onChange={(e) => setQuietEnd(e.target.value)}
                    className="p-1 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Web Push Notifications */}
          <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
            <div className="flex items-center justify-between mb-1.5">
              <div className="flex items-center gap-2 font-bold text-slate-800 dark:text-slate-200">
                <Smartphone size={15} className="text-indigo-500" />
                <span>Browser Push Notifications</span>
              </div>
              {pushEnabled ? (
                <span className="text-emerald-600 font-bold text-[10px] bg-emerald-50 dark:bg-emerald-950 px-2 py-0.5 rounded">
                  Active
                </span>
              ) : (
                <button
                  type="button"
                  onClick={enableBrowserPush}
                  className="px-2.5 py-1 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-lg text-[11px] shadow-xs"
                >
                  Enable Push
                </button>
              )}
            </div>
            <p className="text-[11px] text-slate-500 mb-2">
              Receive alerts for @mentions, direct messages, and compliance deadlines even when the app tab is closed.
            </p>

            {pushEnabled && (
              <button
                type="button"
                onClick={handleTestPush}
                disabled={testingPush}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-lg font-medium text-[11px] transition-colors"
              >
                <Send size={12} />
                <span>{testingPush ? 'Dispatching test...' : 'Send Test Notification'}</span>
              </button>
            )}
          </div>

          {/* Sound Effects */}
          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
            <div className="flex items-center gap-2 font-bold text-slate-800 dark:text-slate-200">
              {soundEnabled ? (
                <Volume2 size={15} className="text-indigo-500" />
              ) : (
                <VolumeX size={15} className="text-slate-400" />
              )}
              <span>In-App Sounds</span>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={soundEnabled}
                onChange={(e) => setSoundEnabled(e.target.checked)}
                className="sr-only peer"
              />
              <div className="w-9 h-5 bg-slate-200 peer-focus:outline-none rounded-full peer dark:bg-slate-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-indigo-600"></div>
            </label>
          </div>

          {/* Save Footer */}
          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold shadow-md shadow-indigo-500/25 active:scale-95 transition-all"
            >
              {saving ? 'Saving...' : 'Save Preferences'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
