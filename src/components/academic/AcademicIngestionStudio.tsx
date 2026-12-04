/**
 * AccreditIQ — Academic Ingestion Studio (OUT-01 Syllabus Book + OUT-03 Binary XLSX/CSV Marksheets)
 */

import React, { useState, useId } from 'react';
import AccessibleModal from '@/components/ui/AccessibleModal';
import AnimatedTabs from '@/components/ui/AnimatedTabs';
import { API_BASE } from '@/config/api';
import { apiFetch, getAuthHeaders } from '@/utils/apiClient';
import { Upload, BookOpen, FileSpreadsheet, CheckCircle2, AlertTriangle } from 'lucide-react';

interface AcademicIngestionStudioProps {
  isOpen: boolean;
  onClose: () => void;
  programId?: string;
  courseId?: string;
  onImported?: () => void;
}

export const AcademicIngestionStudio: React.FC<AcademicIngestionStudioProps> = ({
  isOpen,
  onClose,
  programId,
  courseId,
  onImported,
}) => {
  const [tab, setTab] = useState<'syllabus' | 'marksheet'>('syllabus');
  const [syllabusText, setSyllabusText] = useState('');
  const [syllabusFile, setSyllabusFile] = useState<File | null>(null);
  const [parsedCourses, setParsedCourses] = useState<any[]>([]);
  const [syllabusLoading, setSyllabusLoading] = useState(false);

  const [marksheetFile, setMarksheetFile] = useState<File | null>(null);
  const [csvText, setCsvText] = useState('');
  const [targetThreshold, setTargetThreshold] = useState(60);
  const [parsedMarksheet, setParsedMarksheet] = useState<any>(null);
  const [marksheetLoading, setMarksheetLoading] = useState(false);

  const [statusMsg, setStatusMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const sylTextId = useId();
  const sylFileId = useId();
  const msFileId = useId();
  const msThresholdId = useId();
  const msCsvId = useId();

  const handleParseSyllabus = async (e: React.FormEvent) => {
    e.preventDefault();
    setSyllabusLoading(true);
    setStatusMsg(null);
    try {
      let data: any;
      if (syllabusFile) {
        const form = new FormData();
        form.append('file', syllabusFile);
        const res = await fetch(`${API_BASE}/api/academic/syllabus/parse-book`, {
          method: 'POST',
          headers: getAuthHeaders(),
          body: form,
        });
        data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Syllabus parse failed');
      } else {
        data = await apiFetch('/api/academic/syllabus/parse-book', {
          method: 'POST',
          body: JSON.stringify({ syllabusText }),
        });
      }
      setParsedCourses(data.courses || []);
      setStatusMsg({
        type: 'success',
        text: `Segmented ${data.totalCoursesDetected ?? (data.courses || []).length} courses with COs and Bloom mappings.`,
      });
    } catch (err: any) {
      setStatusMsg({ type: 'error', text: err.message || 'Failed to parse syllabus book' });
    } finally {
      setSyllabusLoading(false);
    }
  };

  const handleCommitSyllabus = async () => {
    if (!programId || parsedCourses.length === 0) return;
    setSyllabusLoading(true);
    setStatusMsg(null);
    try {
      const res = await apiFetch('/api/academic/syllabus/commit', {
        method: 'POST',
        body: JSON.stringify({ programId, courses: parsedCourses }),
      });
      setStatusMsg({ type: 'success', text: res.message || `Committed ${parsedCourses.length} courses.` });
      onImported?.();
    } catch (err: any) {
      setStatusMsg({ type: 'error', text: err.message || 'Commit failed' });
    } finally {
      setSyllabusLoading(false);
    }
  };

  const handleParseMarksheet = async (e: React.FormEvent) => {
    e.preventDefault();
    setMarksheetLoading(true);
    setStatusMsg(null);
    try {
      let data: any;
      if (marksheetFile) {
        const form = new FormData();
        form.append('file', marksheetFile);
        form.append('targetThreshold', String(targetThreshold));
        const res = await fetch(`${API_BASE}/api/academic/marksheet/parse`, {
          method: 'POST',
          headers: getAuthHeaders(),
          body: form,
        });
        data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Marksheet parse failed');
      } else {
        data = await apiFetch('/api/academic/marksheet/parse', {
          method: 'POST',
          body: JSON.stringify({ csvText, targetThreshold }),
        });
      }
      setParsedMarksheet(data);
      setStatusMsg({
        type: 'success',
        text: `Parsed ${data.totalStudents} student rows across ${Object.keys(data.cohortSummary?.coAttainment || {}).length} COs.`,
      });
    } catch (err: any) {
      setStatusMsg({ type: 'error', text: err.message || 'Failed to parse marksheet' });
    } finally {
      setMarksheetLoading(false);
    }
  };

  const handleCommitMarksheet = async () => {
    if (!courseId || !parsedMarksheet?.students?.length) return;
    setMarksheetLoading(true);
    setStatusMsg(null);
    try {
      const res = await apiFetch('/api/academic/marksheet/commit', {
        method: 'POST',
        body: JSON.stringify({
          courseId,
          examType: 'internal_test_1',
          students: parsedMarksheet.students,
          cohortSummary: parsedMarksheet.cohortSummary,
        }),
      });
      setStatusMsg({ type: 'success', text: res.message || 'Student assessments saved with AES-256 PII encryption.' });
      onImported?.();
    } catch (err: any) {
      setStatusMsg({ type: 'error', text: err.message || 'Failed to commit assessments' });
    } finally {
      setMarksheetLoading(false);
    }
  };

  return (
    <AccessibleModal
      isOpen={isOpen}
      onClose={onClose}
      title="Academic Data & Curriculum Ingestion Studio"
      subtitle="Parse 200-page University Syllabus Books & Binary Excel (.xlsx/.csv) Student Marksheets"
      headerClassName="bg-slate-900 text-white"
      maxWidthClass="max-w-4xl"
    >
      <div className="p-6 space-y-5 min-w-0">
        <AnimatedTabs
          ariaLabel="Ingestion studio workflows"
          layoutNamespace="academic-ingest"
          activeTab={tab}
          onChange={setTab}
          tabs={[
            { id: 'syllabus', label: '200-Page Syllabus Parser (OUT-01)' },
            { id: 'marksheet', label: 'Excel / CSV Marksheet Importer (OUT-03)' },
          ]}
        />

        {statusMsg && (
          <div
            role={statusMsg.type === 'error' ? 'alert' : 'status'}
            aria-live="polite"
            className={`flex items-center gap-2 rounded-xl border p-3 text-xs font-medium ${
              statusMsg.type === 'error'
                ? 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200'
                : 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200'
            }`}
          >
            {statusMsg.type === 'error' ? (
              <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            <span>{statusMsg.text}</span>
          </div>
        )}

        {tab === 'syllabus' && (
          <form onSubmit={handleParseSyllabus} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="rounded-xl border border-dashed border-slate-300 p-4 bg-slate-50 dark:border-slate-700 dark:bg-slate-800/40">
                <label htmlFor={sylFileId} className="flex items-center gap-2 text-xs font-bold text-slate-800 mb-2 dark:text-slate-200">
                  <BookOpen className="h-4 w-4 text-blue-600" aria-hidden="true" />
                  <span>Upload University Syllabus PDF / TXT</span>
                </label>
                <input
                  id={sylFileId}
                  type="file"
                  accept=".pdf,.txt,.md"
                  onChange={(e) => setSyllabusFile(e.target.files?.[0] || null)}
                  className="block w-full text-xs text-slate-700 dark:text-slate-300"
                />
              </div>

              <div>
                <label htmlFor={sylTextId} className="block text-xs font-bold text-slate-700 mb-1 dark:text-slate-300">
                  Or Paste Syllabus Book Text
                </label>
                <textarea
                  id={sylTextId}
                  rows={4}
                  value={syllabusText}
                  onChange={(e) => setSyllabusText(e.target.value)}
                  placeholder="Course Code: 310241&#10;Course Name: Database Management Systems&#10;CO1: Understand..."
                  className="w-full rounded-lg border border-slate-300 p-2 text-xs font-mono dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-3">
              <button
                type="submit"
                disabled={syllabusLoading || (!syllabusFile && !syllabusText.trim())}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              >
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{syllabusLoading ? 'Segmenting...' : 'Parse Syllabus Book'}</span>
              </button>
              {parsedCourses.length > 0 && programId && (
                <button
                  type="button"
                  onClick={handleCommitSyllabus}
                  disabled={syllabusLoading}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
                >
                  <span>Commit {parsedCourses.length} Courses to Program</span>
                </button>
              )}
            </div>

            {parsedCourses.length > 0 && (
              <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
                <table className="min-w-full divide-y divide-slate-200 text-xs dark:divide-slate-800">
                  <caption className="sr-only">Parsed Courses from Syllabus Book</caption>
                  <thead className="bg-slate-100 dark:bg-slate-800">
                    <tr>
                      <th scope="col" className="px-3 py-2 text-left font-bold">Code</th>
                      <th scope="col" className="px-3 py-2 text-left font-bold">Title</th>
                      <th scope="col" className="px-3 py-2 text-left font-bold">Sem</th>
                      <th scope="col" className="px-3 py-2 text-left font-bold">COs Detected</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {parsedCourses.map((c, idx) => (
                      <tr key={idx}>
                        <td className="px-3 py-2 font-mono font-bold text-blue-700 dark:text-blue-400">{c.code}</td>
                        <td className="px-3 py-2 font-medium">{c.title}</td>
                        <td className="px-3 py-2 font-mono tabular-nums">{c.semester ?? '-'}</td>
                        <td className="px-3 py-2 font-mono tabular-nums">{c.courseOutcomes?.length ?? 0}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </form>
        )}

        {tab === 'marksheet' && (
          <form onSubmit={handleParseMarksheet} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="md:col-span-2 rounded-xl border border-dashed border-slate-300 p-4 bg-slate-50 dark:border-slate-700 dark:bg-slate-800/40">
                <label htmlFor={msFileId} className="flex items-center gap-2 text-xs font-bold text-slate-800 mb-2 dark:text-slate-200">
                  <FileSpreadsheet className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                  <span>Upload University Marksheet (.xlsx, .xls, or .csv)</span>
                </label>
                <input
                  id={msFileId}
                  type="file"
                  accept=".xlsx,.xls,.csv,.txt"
                  onChange={(e) => setMarksheetFile(e.target.files?.[0] || null)}
                  className="block w-full text-xs text-slate-700 dark:text-slate-300"
                />
              </div>

              <div>
                <label htmlFor={msThresholdId} className="block text-xs font-bold text-slate-700 mb-1 dark:text-slate-300">
                  Target Attainment Threshold (%)
                </label>
                <input
                  id={msThresholdId}
                  type="number"
                  min={1}
                  max={100}
                  value={targetThreshold}
                  onChange={(e) => setTargetThreshold(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-300 p-2 text-xs font-mono tabular-nums dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
            </div>

            <div>
              <label htmlFor={msCsvId} className="block text-xs font-bold text-slate-700 mb-1 dark:text-slate-300">
                Or Paste CSV Marksheet Rows (Roll No, Name, Q1a_CO1 [Max: 10]...)
              </label>
              <textarea
                id={msCsvId}
                rows={4}
                value={csvText}
                onChange={(e) => setCsvText(e.target.value)}
                placeholder="Roll No,Student Name,Q1a_CO1 [Max: 10],Q2_CO2 [Max: 10]&#10;101,Aarav Sharma,9,8"
                className="w-full rounded-lg border border-slate-300 p-2 text-xs font-mono dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>

            <div className="flex flex-wrap items-center justify-end gap-3">
              <button
                type="submit"
                disabled={marksheetLoading || (!marksheetFile && !csvText.trim())}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              >
                <span>{marksheetLoading ? 'Parsing...' : 'Preview CO Attainment'}</span>
              </button>
              {parsedMarksheet?.students?.length > 0 && courseId && (
                <button
                  type="button"
                  onClick={handleCommitMarksheet}
                  disabled={marksheetLoading}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
                >
                  <span>Commit {parsedMarksheet.students.length} Encrypted Records</span>
                </button>
              )}
            </div>

            {parsedMarksheet?.cohortSummary?.coAttainment && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {Object.entries(parsedMarksheet.cohortSummary.coAttainment).map(([co, stats]: [string, any]) => (
                  <div key={co} className="rounded-xl border border-slate-200 p-3 bg-slate-50 dark:border-slate-800 dark:bg-slate-800/40">
                    <span className="text-xs font-bold text-blue-700 dark:text-blue-400">{co}</span>
                    <p className="mt-1 text-xl font-black font-mono tabular-nums text-slate-900 dark:text-white">
                      {stats.attainedPercentage}%
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      Level {stats.nbaLevel} ({stats.attainedCount}/{stats.totalCount})
                    </p>
                  </div>
                ))}
              </div>
            )}
          </form>
        )}
      </div>
    </AccessibleModal>
  );
};

export default AcademicIngestionStudio;
