import { useState, useRef, useEffect } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { selectCurrentUser, selectIsAdmin, logout, setActiveScope, selectActiveScope } from '@/store/authSlice';
import { toggleSidebar, setDepartment, setAcademicYear, selectDepartment, selectAcademicYear } from '@/store/uiSlice';
import { selectUserNotifications, selectUnreadCount, markAllRead, markRead } from '@/store/notificationsSlice';
import { SparklesIcon } from '@/components/ui/Icon';
import { Settings } from 'lucide-react';
import ConnectSettingsModal from '@/components/connect/ConnectSettingsModal';
import { API_BASE } from '@/config/api';

const TYPE_ICON: Record<string, string> = {
  criteria_assigned: '📋',
  role_changed:      '🔑',
  doc_approved:      '✅',
  doc_rejected:      '❌',
  general:           '🔔',
};

function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1)  return 'just now';
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

interface OrgCollege {
  id: string;
  name: string;
  code: string;
  departments: { id: string; name: string; code: string; activeCycle?: string }[];
}

export default function TopBar() {
  const user         = useSelector(selectCurrentUser);
  const isAdmin      = useSelector(selectIsAdmin);
  const activeScope  = useSelector(selectActiveScope);
  const dispatch     = useDispatch();
  const department   = useSelector(selectDepartment);
  const academicYear = useSelector(selectAcademicYear);

  const [colleges, setColleges] = useState<OrgCollege[]>([]);
  const [cycles, setCycles] = useState<string[]>(['2024-25', '2023-24', '2022-23']);
  const [selectedColId, setSelectedColId] = useState<string>('');

  const normRole = (user?.role || '').toLowerCase();
  const canSwitchScope = ['director', 'coordinator', 'principal'].includes(normRole);

  // Fetch dynamic org hierarchy
  useEffect(() => {
    async function loadOrgData() {
      try {
        const token = localStorage.getItem('accreditiq_token');
        const res = await fetch(`${API_BASE}/api/org/tree`, {
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
        });
        if (res.ok) {
          const data = await res.json();
          if (data.success && data.colleges) {
            setColleges(data.colleges);
            if (data.colleges.length > 0) {
              const initialCol = data.colleges.find((c: OrgCollege) => c.id === activeScope?.collegeId) || data.colleges[0];
              setSelectedColId(initialCol.id);
            }
          }
        }
      } catch (err) {
        console.error('Failed to load org hierarchy in TopBar:', err);
      }
    }
    loadOrgData();
  }, [activeScope?.collegeId]);

  // Current active college
  const currentCollege = colleges.find((c) => c.id === selectedColId) || colleges[0];
  const availableDepartments = currentCollege?.departments || [];

  // Notification state — scoped to current user
  const notifications = useSelector(user ? selectUserNotifications(user.id) : () => []);
  const unreadCount   = useSelector(user ? selectUnreadCount(user.id) : () => 0);

  const [bellOpen, setBellOpen] = useState(false);
  const [showConnectSettings, setShowConnectSettings] = useState(false);
  const bellRef = useRef<HTMLDivElement>(null);

  // Close panel on outside click
  useEffect(() => {
    function handler(e: MouseEvent) {
      if (bellRef.current && !bellRef.current.contains(e.target as Node)) {
        setBellOpen(false);
      }
    }
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  function handleCollegeChange(colId: string) {
    setSelectedColId(colId);
    const col = colleges.find((c) => c.id === colId);
    if (col && col.departments.length > 0) {
      const firstDept = col.departments[0];
      dispatch(setDepartment(firstDept.name));
      dispatch(setActiveScope({
        collegeId: col.id,
        collegeName: col.name,
        departmentId: firstDept.id,
        departmentName: firstDept.name,
        academicYear,
      }));
    }
  }

  function handleDepartmentChange(deptName: string) {
    dispatch(setDepartment(deptName));
    const dept = availableDepartments.find((d) => d.name === deptName);
    if (dept && currentCollege) {
      dispatch(setActiveScope({
        collegeId: currentCollege.id,
        collegeName: currentCollege.name,
        departmentId: dept.id,
        departmentName: dept.name,
        academicYear,
      }));
    }
  }

  return (
    <header className="sticky top-0 z-30 h-14 bg-white border-b border-slate-200 flex items-center px-4 gap-3 shadow-sm">
      {/* Hamburger */}
      <button
        onClick={() => dispatch(toggleSidebar())}
        className="p-1.5 rounded hover:bg-slate-100 text-slate-600 hover:text-slate-900 transition-colors flex-shrink-0"
        aria-label="Toggle sidebar"
      >
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
        </svg>
      </button>

      {/* Brand */}
      <div className="flex items-center gap-2 flex-shrink-0">
        <img
          src="/logo.jpeg"
          alt="AccreditIQ"
          className="w-7 h-7 rounded object-cover shadow-sm"
        />
        <span className="text-slate-900 font-bold text-base tracking-tight">AccreditIQ</span>
        <span className="hidden lg:block text-slate-300 text-lg">|</span>
        <span className="hidden lg:block text-slate-500 text-xs">NBA SAR · GAPC V4.0</span>
      </div>

      {/* Persistent Scope Switcher (Breadcrumb with Dropdowns) */}
      <div className="hidden md:flex items-center gap-1.5 text-xs text-slate-600 border-l border-slate-200 pl-3 ml-2">
        {canSwitchScope && colleges.length > 1 ? (
          <select
            value={selectedColId}
            onChange={(e) => handleCollegeChange(e.target.value)}
            className="bg-slate-50 border border-slate-200 text-slate-800 text-xs rounded px-2 py-1 font-semibold focus:outline-none focus:border-blue-600"
          >
            {colleges.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        ) : (
          <span className="font-semibold text-slate-700 truncate max-w-[150px]">
            {currentCollege?.name || user?.institution || 'Campus'}
          </span>
        )}

        <span className="text-slate-400 font-bold">/</span>

        {canSwitchScope && availableDepartments.length > 0 ? (
          <select
            value={department}
            onChange={(e) => handleDepartmentChange(e.target.value)}
            className="bg-slate-50 border border-slate-200 text-slate-800 text-xs rounded px-2 py-1 font-semibold focus:outline-none focus:border-blue-600 max-w-[170px]"
          >
            {availableDepartments.map((d) => (
              <option key={d.id} value={d.name}>
                {d.name}
              </option>
            ))}
          </select>
        ) : (
          <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 font-bold border border-blue-200">
            {department || user?.department || 'Department'}
          </span>
        )}
      </div>

      <div className="flex-1" />

      {/* Academic year cycle selector */}
      <select
        value={academicYear}
        onChange={(e) => dispatch(setAcademicYear(e.target.value))}
        className="hidden sm:block bg-slate-50 border border-slate-200 text-slate-800 text-xs rounded px-2.5 py-1.5 focus:outline-none focus:border-blue-600 shadow-sm font-medium"
        aria-label="Academic Year"
      >
        {cycles.map((y) => <option key={y} value={y}>{y}</option>)}
      </select>

      {/* AI Assistant */}
      <button
        className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 bg-blue-50 border border-blue-200 text-blue-700 text-xs font-semibold rounded hover:bg-blue-100 transition-colors shadow-sm"
        aria-label="AI Assistant"
      >
        <SparklesIcon className="w-3.5 h-3.5 text-blue-600" />
        <span className="hidden md:inline">AI Assistant</span>
      </button>

      {/* ── Notification Bell + Panel ── */}
      <div className="relative" ref={bellRef}>
        <button
          onClick={() => setBellOpen((p) => !p)}
          className="relative p-1.5 rounded hover:bg-slate-100 text-slate-600 hover:text-slate-900 transition-colors"
          aria-label="Notifications"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
          </svg>
          {unreadCount > 0 && (
            <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full text-[9px] font-bold flex items-center justify-center bg-red-600 text-white">
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          )}
        </button>

        {/* Notification dropdown panel */}
        {bellOpen && (
          <div
            className="absolute right-0 mt-2 w-80 rounded-xl shadow-xl overflow-hidden z-50 bg-white border border-slate-200"
            style={{ top: '100%' }}
          >
            {/* Panel header */}
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 bg-slate-50">
              <span className="text-sm font-semibold text-slate-900">Notifications</span>
              <div className="flex items-center gap-2">
                {unreadCount > 0 && user && (
                  <button
                    onClick={() => dispatch(markAllRead(user.id))}
                    className="text-[11px] font-medium text-blue-600 hover:text-blue-800"
                  >
                    Mark all read
                  </button>
                )}
                <button
                  onClick={() => setShowConnectSettings(true)}
                  title="Notification & Quiet Hours Preferences"
                  className="p-1 rounded text-slate-400 hover:text-slate-600 hover:bg-slate-200 transition-colors"
                >
                  <Settings size={14} />
                </button>
              </div>
            </div>

            {/* Notification list */}
            <div className="overflow-y-auto" style={{ maxHeight: 320 }}>
              {notifications.length === 0 ? (
                <div className="px-4 py-8 text-center">
                  <div className="text-2xl mb-2">🔔</div>
                  <p className="text-xs text-slate-500">No notifications yet</p>
                </div>
              ) : (
                notifications.map((n) => (
                  <div
                    key={n.id}
                    onClick={() => dispatch(markRead(n.id))}
                    className="flex gap-3 px-4 py-3 cursor-pointer transition-colors border-b border-slate-100 hover:bg-slate-50"
                    style={{
                      background: n.read ? 'transparent' : 'rgba(37,99,235,0.05)',
                    }}
                  >
                    <span className="text-base flex-shrink-0 mt-0.5">{TYPE_ICON[n.type] ?? '🔔'}</span>
                    <div className="flex-1 min-w-0">
                      <p className={`text-xs leading-relaxed ${n.read ? 'text-slate-500' : 'text-slate-900 font-medium'}`}>
                        {n.message}
                      </p>
                      <p className="text-[10px] mt-1 text-slate-400">{timeAgo(n.timestamp)}</p>
                    </div>
                    {!n.read && (
                      <div className="w-2 h-2 rounded-full flex-shrink-0 mt-1.5 bg-blue-600" />
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>

      {/* User Profile */}
      {user && (
        <div className="flex items-center gap-2 pl-2 border-l border-slate-200">
          <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-600 to-indigo-700 flex items-center justify-center text-white text-xs font-bold flex-shrink-0 shadow-sm">
            {user.avatarInitials}
          </div>
          <div className="hidden sm:flex flex-col leading-tight">
            <span className="text-slate-900 text-xs font-semibold">{user.name}</span>
            <span className={`text-[10px] font-medium ${isAdmin ? 'text-blue-700' : 'text-emerald-700'}`}>
              {user.roleGroup}
            </span>
          </div>
          <button
            onClick={() => dispatch(logout())}
            title="Logout"
            className="ml-1 p-1.5 rounded hover:bg-slate-100 text-slate-500 hover:text-red-600 transition-colors"
            aria-label="Logout"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
            </svg>
          </button>
        </div>
      )}

      {showConnectSettings && (
        <ConnectSettingsModal
          isOpen={showConnectSettings}
          onClose={() => setShowConnectSettings(false)}
        />
      )}
    </header>
  );
}
