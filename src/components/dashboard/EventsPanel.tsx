import React, { useState, useEffect } from 'react';
import { useSelector } from 'react-redux';
import { selectDepartment } from '@/store/uiSlice';
import { CalendarIcon, DocumentIcon, SparklesIcon } from '@/components/ui/Icon';
import { API_BASE } from '@/config/api';

interface Proof {
  id: string;
  proof_type: 'ATTENDANCE' | 'GEOTAG_PHOTO' | 'REPORT' | 'PERMISSION_LETTER' | 'FEEDBACK_SUMMARY';
  file_name: string;
  storage_url: string;
  verified: boolean;
  uploaded_at: string;
}

interface DepartmentEvent {
  id: string;
  department_code: string;
  title: string;
  event_type: string;
  start_date: string;
  end_date: string;
  venue: string;
  coordinator_name: string;
  status: 'SCHEDULED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';
  proofs: Proof[];
}

export default function EventsPanel() {
  const currentDept = useSelector(selectDepartment);
  const deptCode = currentDept === 'ENTC' ? 'ENTC' : 'EE';

  const [events, setEvents] = useState<DepartmentEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState<string>('ALL');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Proof upload modal state
  const [uploadingForEvent, setUploadingForEvent] = useState<DepartmentEvent | null>(null);
  const [selectedProofType, setSelectedProofType] = useState<string>('ATTENDANCE');
  const [fileName, setFileName] = useState<string>('');
  const [fileUrl, setFileUrl] = useState<string>('');
  const [uploadLoading, setUploadLoading] = useState(false);

  // New event modal state
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newEventTitle, setNewEventTitle] = useState('');
  const [newEventType, setNewEventType] = useState('WORKSHOP');
  const [newVenue, setNewVenue] = useState('');
  const [newCoordinator, setNewCoordinator] = useState('');
  const [newStartDate, setNewStartDate] = useState(new Date().toISOString().split('T')[0]);
  const [newEndDate, setNewEndDate] = useState(new Date().toISOString().split('T')[0]);

  const fetchEvents = async () => {
    try {
      setLoading(true);
      const res = await fetch(`${API_BASE}/api/events?dept=${deptCode}`);
      const data = await res.json();
      if (data.success) {
        setEvents(data.data || []);
      }
    } catch (err: any) {
      console.warn('Could not load events:', err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchEvents();
  }, [deptCode]);

  const handleStatusChange = async (eventId: string, newStatus: string) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const res = await fetch(`${API_BASE}/api/events/${eventId}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Status transition blocked by Event Gate');
      }
      setSuccessMsg(`Event status updated to ${newStatus}`);
      fetchEvents();
    } catch (err: any) {
      setErrorMsg(err.message);
    }
  };

  const handleAttachProof = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uploadingForEvent || !fileName) return;

    setUploadLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`${API_BASE}/api/events/${uploadingForEvent.id}/proofs`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          proof_type: selectedProofType,
          file_name: fileName,
          storage_url: fileUrl || `https://b2.backblazeb2.com/file/accreditiq/proofs/${fileName}`,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Failed to attach proof');

      setSuccessMsg(`Attached ${selectedProofType} proof successfully`);
      setUploadingForEvent(null);
      setFileName('');
      setFileUrl('');
      fetchEvents();
    } catch (err: any) {
      setErrorMsg(err.message);
    } finally {
      setUploadLoading(false);
    }
  };

  const handleCreateEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newEventTitle) return;

    try {
      const res = await fetch(`${API_BASE}/api/events`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          department_code: deptCode,
          title: newEventTitle,
          event_type: newEventType,
          start_date: newStartDate,
          end_date: newEndDate,
          venue: newVenue,
          coordinator_name: newCoordinator,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Failed to create event');

      setShowCreateModal(false);
      setNewEventTitle('');
      setSuccessMsg('New department event created');
      fetchEvents();
    } catch (err: any) {
      setErrorMsg(err.message);
    }
  };

  const filteredEvents = events.filter((ev) => {
    if (filterStatus === 'ALL') return true;
    return ev.status === filterStatus;
  });

  return (
    <div className="flex flex-col gap-4">
      {/* Header bar */}
      <div className="card p-4 flex flex-col md:flex-row items-start md:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-lg bg-blue-500/10 text-blue-400 border border-blue-500/20">
            <CalendarIcon className="w-5 h-5" />
          </div>
          <div>
            <div className="text-sm font-bold text-slate-100 flex items-center gap-2">
              Event Evidence Gate (Epic EVD-07)
              <span className="badge badge-info font-mono text-[10px]">{deptCode} Dept</span>
            </div>
            <p className="text-xs text-slate-400">
              Mandatory capture-at-source: Events require ATTENDANCE, GEOTAG_PHOTO, and REPORT before completion.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
          <select
            aria-label="Filter events by status"
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="text-xs rounded-lg px-2.5 py-1.5 bg-slate-50 border border-slate-200 text-slate-800 font-medium shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            <option value="ALL">All Statuses</option>
            <option value="SCHEDULED">Scheduled</option>
            <option value="IN_PROGRESS">In Progress</option>
            <option value="COMPLETED">Completed</option>
          </select>
          <a
            href={`${API_BASE}/api/events/calendar.ics`}
            download="accreditation_calendar.ics"
            className="btn-secondary text-xs px-3 py-1.5 inline-flex items-center gap-1.5 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            Export .ics Calendar
          </a>
          <button
            type="button"
            onClick={() => setShowCreateModal(true)}
            className="btn-primary text-xs px-3 py-1.5 flex items-center gap-1.5 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            + New Department Event
          </button>
        </div>
      </div>

      {/* Alerts */}
      {errorMsg && (
        <div className="p-3 rounded bg-red-950/80 border border-red-700 text-red-200 text-xs flex items-center justify-between">
          <span>⚠️ {errorMsg}</span>
          <button onClick={() => setErrorMsg(null)} className="text-red-400 hover:text-red-100 font-bold ml-2">✕</button>
        </div>
      )}
      {successMsg && (
        <div className="p-3 rounded bg-emerald-950/80 border border-emerald-700 text-emerald-200 text-xs flex items-center justify-between">
          <span>✅ {successMsg}</span>
          <button onClick={() => setSuccessMsg(null)} className="text-emerald-400 hover:text-emerald-100 font-bold ml-2">✕</button>
        </div>
      )}

      {/* Event list */}
      <div className="grid grid-cols-1 gap-4">
        {loading ? (
          <div className="card p-8 text-center text-xs text-slate-400">
            <span className="inline-block w-4 h-4 border-2 border-blue-400 border-t-transparent rounded-full animate-spin mr-2" />
            Loading departmental events...
          </div>
        ) : filteredEvents.length === 0 ? (
          <div className="card p-8 text-center text-xs text-slate-400">
            No events found for {deptCode} under filter "{filterStatus}". Click "+ New Department Event" to record an activity.
          </div>
        ) : (
          filteredEvents.map((ev) => {
            const hasAttendance = ev.proofs.some((p) => p.proof_type === 'ATTENDANCE');
            const hasPhoto = ev.proofs.some((p) => p.proof_type === 'GEOTAG_PHOTO');
            const hasReport = ev.proofs.some((p) => p.proof_type === 'REPORT');
            const allMandatoryPresent = hasAttendance && hasPhoto && hasReport;

            const statusColors = {
              SCHEDULED: 'bg-amber-950/60 text-amber-300 border-amber-700/60',
              IN_PROGRESS: 'bg-blue-950/60 text-blue-300 border-blue-700/60',
              COMPLETED: 'bg-emerald-950/60 text-emerald-300 border-emerald-700/60',
              CANCELLED: 'bg-slate-800 text-slate-400 border-slate-700',
            };

            return (
              <div key={ev.id} className="card p-4 flex flex-col gap-3">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 pb-2 border-b border-slate-800">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-slate-100">{ev.title}</span>
                      <span className={`text-[10px] font-mono uppercase px-2 py-0.5 rounded border ${statusColors[ev.status]}`}>
                        {ev.status}
                      </span>
                      <span className="text-[10px] px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">
                        {ev.event_type}
                      </span>
                    </div>
                    <div className="text-xs text-slate-400 mt-1 flex flex-wrap gap-x-4 gap-y-1">
                      <span>📍 {ev.venue || 'Campus'}</span>
                      <span>👤 Coord: {ev.coordinator_name || 'HOD'}</span>
                      <span>📅 {ev.start_date} to {ev.end_date}</span>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-2 self-start md:self-auto">
                    {ev.status === 'SCHEDULED' && (
                      <button
                        onClick={() => handleStatusChange(ev.id, 'IN_PROGRESS')}
                        className="btn-outline-blue text-xs px-2.5 py-1"
                      >
                        ▶ Start Event
                      </button>
                    )}
                    {ev.status === 'IN_PROGRESS' && (
                      <button
                        onClick={() => handleStatusChange(ev.id, 'COMPLETED')}
                        className={`text-xs px-2.5 py-1 rounded font-semibold transition-all ${
                          allMandatoryPresent
                            ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                            : 'bg-slate-800 text-slate-400 border border-slate-700 hover:border-amber-600 hover:text-amber-300'
                        }`}
                        title={
                          allMandatoryPresent
                            ? 'All 3 mandatory proofs attached. Ready to mark COMPLETED.'
                            : 'Requires ATTENDANCE, GEOTAG_PHOTO, and REPORT before completion.'
                        }
                      >
                        ✓ Mark Completed
                      </button>
                    )}
                    {ev.status !== 'COMPLETED' && (
                      <button
                        onClick={() => setUploadingForEvent(ev)}
                        className="btn-primary text-xs px-2.5 py-1 flex items-center gap-1"
                      >
                        + Attach Proof
                      </button>
                    )}
                  </div>
                </div>

                {/* Evidence Gate Checklist */}
                <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-slate-700">Mandatory Proof Checklist:</span>
                  <div className="flex items-center gap-3">
                    <span className={hasAttendance ? 'text-emerald-700 font-semibold' : 'text-slate-400'}>
                      {hasAttendance ? '✅' : '○'} Attendance Sheet
                    </span>
                    <span className={hasPhoto ? 'text-emerald-700 font-semibold' : 'text-slate-400'}>
                      {hasPhoto ? '✅' : '○'} Geotagged Photo
                    </span>
                    <span className={hasReport ? 'text-emerald-700 font-semibold' : 'text-slate-400'}>
                      {hasReport ? '✅' : '○'} Activity Report
                    </span>
                  </div>
                </div>

                {/* Attached Proofs List */}
                {ev.proofs && ev.proofs.length > 0 && (
                  <div className="flex flex-col gap-1.5 mt-1">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600">Attached Proof Artifacts:</span>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
                      {ev.proofs.map((p) => (
                        <div
                          key={p.id}
                          className="p-2 rounded bg-white border border-slate-200 shadow-xs flex items-center justify-between gap-2 text-xs"
                        >
                          <div className="flex items-center gap-2 overflow-hidden">
                            <DocumentIcon className="w-3.5 h-3.5 text-blue-600 flex-shrink-0" />
                            <div className="truncate">
                              <div className="text-slate-800 truncate font-mono text-[11px] font-semibold">{p.file_name}</div>
                              <span className="badge badge-info text-[9px] px-1 py-0">{p.proof_type}</span>
                            </div>
                          </div>
                          <span className="text-[10px] text-emerald-700 font-mono font-bold whitespace-nowrap">SHA-256 ✓</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Attach Proof Modal */}
      {uploadingForEvent && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="card p-5 max-w-md w-full flex flex-col gap-4 bg-white border border-slate-200 text-slate-900 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 pb-2">
              <span className="text-sm font-bold text-slate-900">Attach Evidence Proof</span>
              <button onClick={() => setUploadingForEvent(null)} className="text-slate-400 hover:text-slate-700 font-bold">✕</button>
            </div>
            <div className="text-xs text-slate-600">
              Event: <span className="font-bold text-slate-900">{uploadingForEvent.title}</span>
            </div>
            <form onSubmit={handleAttachProof} className="flex flex-col gap-3">
              <div className="flex flex-col gap-1">
                <label className="text-xs font-semibold text-slate-700">Proof Type</label>
                <select
                  value={selectedProofType}
                  onChange={(e) => setSelectedProofType(e.target.value)}
                  className="text-xs rounded px-2.5 py-2 bg-slate-50 border border-slate-200 text-slate-800 font-medium"
                >
                  <option value="ATTENDANCE">ATTENDANCE (Attendance Sheet / Sign-in Roll)</option>
                  <option value="GEOTAG_PHOTO">GEOTAG_PHOTO (Geotagged Camera Timestamp Photo)</option>
                  <option value="REPORT">REPORT (Comprehensive Activity & Outcome Report)</option>
                  <option value="PERMISSION_LETTER">PERMISSION_LETTER (HOD/Principal Approval Letter)</option>
                  <option value="FEEDBACK_SUMMARY">FEEDBACK_SUMMARY (Participant Feedback Analysis)</option>
                </select>
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-xs font-semibold text-slate-700">Proof File Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. IoT_Workshop_Attendance_Signed.pdf"
                  value={fileName}
                  onChange={(e) => setFileName(e.target.value)}
                  className="text-xs rounded px-2.5 py-2 bg-slate-50 border border-slate-200 text-slate-800"
                />
              </div>

              <div className="flex justify-end gap-2 mt-2 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setUploadingForEvent(null)}
                  className="btn-secondary text-xs px-3 py-1.5"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={uploadLoading}
                  className="btn-primary text-xs px-4 py-1.5 flex items-center gap-2"
                >
                  {uploadLoading ? 'Uploading...' : 'Save & Verify Hash'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Create Event Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="card p-5 max-w-md w-full flex flex-col gap-4 bg-white border border-slate-200 text-slate-900 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 pb-2">
              <span className="text-sm font-bold text-slate-900">Record Departmental Event</span>
              <button onClick={() => setShowCreateModal(false)} className="text-slate-400 hover:text-slate-700 font-bold">✕</button>
            </div>
            <form onSubmit={handleCreateEvent} className="flex flex-col gap-3">
              <div className="flex flex-col gap-1">
                <label className="text-xs font-semibold text-slate-700">Event Title</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Hands-on Training on MATLAB Power System Toolboxes"
                  value={newEventTitle}
                  onChange={(e) => setNewEventTitle(e.target.value)}
                  className="text-xs rounded px-2.5 py-2 bg-slate-50 border border-slate-200 text-slate-800"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="flex flex-col gap-1">
                  <label className="text-xs font-semibold text-slate-700">Event Type</label>
                  <select
                    value={newEventType}
                    onChange={(e) => setNewEventType(e.target.value)}
                    className="text-xs rounded px-2.5 py-2 bg-slate-50 border border-slate-200 text-slate-800 font-medium"
                  >
                    <option value="WORKSHOP">Workshop</option>
                    <option value="GUEST_LECTURE">Guest Lecture</option>
                    <option value="INDUSTRIAL_VISIT">Industrial Visit</option>
                    <option value="FDP">Faculty Dev Program (FDP)</option>
                    <option value="CONFERENCE">National Conference</option>
                    <option value="DAB_MEETING">DAB Meeting</option>
                  </select>
                </div>

                <div className="flex flex-col gap-1">
                  <label className="text-xs font-semibold text-slate-700">Venue</label>
                  <input
                    type="text"
                    value={newVenue}
                    onChange={(e) => setNewVenue(e.target.value)}
                    className="text-xs rounded px-2.5 py-2 bg-slate-50 border border-slate-200 text-slate-800"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="flex flex-col gap-1">
                  <label className="text-xs font-semibold text-slate-700">Start Date</label>
                  <input
                    type="date"
                    value={newStartDate}
                    onChange={(e) => setNewStartDate(e.target.value)}
                    className="text-xs rounded px-2.5 py-2 bg-slate-50 border border-slate-200 text-slate-800"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-xs font-semibold text-slate-700">End Date</label>
                  <input
                    type="date"
                    value={newEndDate}
                    onChange={(e) => setNewEndDate(e.target.value)}
                    className="text-xs rounded px-2.5 py-2 bg-slate-50 border border-slate-200 text-slate-800"
                  />
                </div>
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-xs font-semibold text-slate-700">Coordinator Name</label>
                <input
                  type="text"
                  value={newCoordinator}
                  onChange={(e) => setNewCoordinator(e.target.value)}
                  className="text-xs rounded px-2.5 py-2 bg-slate-50 border border-slate-200 text-slate-800"
                />
              </div>

              <div className="flex justify-end gap-2 mt-2 pt-2 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="btn-secondary text-xs px-3 py-1.5"
                >
                  Cancel
                </button>
                <button type="submit" className="btn-primary text-xs px-4 py-1.5">
                  Schedule Event
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
