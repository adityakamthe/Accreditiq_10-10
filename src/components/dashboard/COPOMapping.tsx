import React, { useState, useEffect } from 'react';
import { API_BASE } from '@/config/api';
import AnimatedTabs from '@/components/ui/AnimatedTabs';
import AcademicIngestionStudio from '@/components/academic/AcademicIngestionStudio';
import ProgramArticulationMatrixView from '@/components/academic/ProgramArticulationMatrixView';

const POs = ['PO1', 'PO2', 'PO3', 'PO4', 'PO5', 'PO6', 'PO7', 'PO8', 'PO9', 'PO10', 'PO11', 'PO12'];

interface Program {
  id: string;
  name: string;
  code: string;
  courses: Array<{
    id: string;
    code: string;
    title: string;
    semester: number;
    academic_year: string;
  }>;
}

interface CourseOutcome {
  id: string;
  co_number: string;
  statement: string;
  bloom_level: string;
}

interface MatrixEntry {
  id?: string;
  co_id: string;
  co_number: string;
  target_code: string;
  mapping_level: number;
  justification?: string;
  is_locked?: boolean;
}

function cellBg(val: number): string {
  if (val === 3) return '#DCFCE7';
  if (val === 2) return '#FEF3C7';
  if (val === 1) return '#DBEAFE';
  return 'transparent';
}

function cellColor(val: number): string {
  if (val === 3) return '#15803D';
  if (val === 2) return '#B45309';
  if (val === 1) return '#1D4ED8';
  return 'var(--text-muted)';
}

export default function COPOMapping() {
  const [programs, setPrograms] = useState<Program[]>([]);
  const [selectedCourseId, setSelectedCourseId] = useState<string>('');
  const [courseDetails, setCourseDetails] = useState<any>(null);
  const [cos, setCos] = useState<CourseOutcome[]>([]);
  const [matrixMap, setMatrixMap] = useState<Record<string, Record<string, { level: number; justification: string }>>>({});
  const [isLocked, setIsLocked] = useState(false);
  const [attainment, setAttainment] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [aiGenerating, setAiGenerating] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [workspaceView, setWorkspaceView] = useState<'course' | 'table331'>('course');
  const [ingestionOpen, setIngestionOpen] = useState(false);

  const selectedProgramId =
    programs.find((p) => p.courses?.some((c) => c.id === selectedCourseId))?.id || programs[0]?.id || '';

  // 1. Fetch programs and courses on mount
  useEffect(() => {
    fetch(`${API_BASE}/api/academic/programs`)
      .then((r) => r.json())
      .then((res) => {
        if (res.success && res.data.length > 0) {
          setPrograms(res.data);
          // Pick first course
          const firstCourse = res.data[0]?.courses?.[0];
          if (firstCourse) {
            setSelectedCourseId(firstCourse.id);
          }
        }
      })
      .catch((err) => console.error('Failed to load programs:', err));
  }, []);

  // 2. Fetch course matrix and details when selectedCourseId changes
  useEffect(() => {
    if (!selectedCourseId) return;
    setLoading(true);
    setStatusMessage(null);

    Promise.all([
      fetch(`${API_BASE}/api/academic/courses/${selectedCourseId}`).then((r) => r.json()),
      fetch(`${API_BASE}/api/academic/courses/${selectedCourseId}/attainment`).then((r) => r.json()),
    ])
      .then(([courseRes, attRes]) => {
        if (courseRes.success) {
          setCourseDetails(courseRes.data.course);
          setCos(courseRes.data.cos);
          setIsLocked(courseRes.data.is_locked);

          // Build nested map: co_number -> target_code -> { level, justification }
          const map: Record<string, Record<string, { level: number; justification: string }>> = {};
          courseRes.data.matrix.forEach((m: MatrixEntry) => {
            if (!map[m.co_number]) map[m.co_number] = {};
            map[m.co_number][m.target_code] = {
              level: m.mapping_level,
              justification: m.justification || '',
            };
          });
          setMatrixMap(map);
        }

        if (attRes.success) {
          setAttainment(attRes.data);
        }
      })
      .catch((err) => console.error('Failed to load course details:', err))
      .finally(() => setLoading(false));
  }, [selectedCourseId]);

  // Handle cell click (cycle level: 0 -> 1 -> 2 -> 3 -> 0)
  const handleCellClick = (coNumber: string, po: string) => {
    if (isLocked) return;
    const currentLevel = matrixMap[coNumber]?.[po]?.level || 0;
    const nextLevel = (currentLevel + 1) % 4;

    setMatrixMap((prev) => ({
      ...prev,
      [coNumber]: {
        ...(prev[coNumber] || {}),
        [po]: {
          level: nextLevel,
          justification: prev[coNumber]?.[po]?.justification || `Manual update to level ${nextLevel}`,
        },
      },
    }));
  };

  // AI Grounding handler
  const handleAiGenerate = async () => {
    if (!selectedCourseId || isLocked) return;
    setAiGenerating(true);
    setStatusMessage('Generating Bloom-grounded correlations using AI Gateway...');

    try {
      const res = await fetch(`${API_BASE}/api/academic/courses/${selectedCourseId}/generate-ai`, {
        method: 'POST',
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'AI generation failed');

      if (data.data?.matrix) {
        setMatrixMap((prev) => {
          const updated = { ...prev };
          data.data.matrix.forEach((item: any) => {
            const coNum = item.co_number || item.co;
            if (!updated[coNum]) updated[coNum] = {};
            if (item.mappings) {
              Object.entries(item.mappings).forEach(([po, val]: [string, any]) => {
                updated[coNum][po] = {
                  level: typeof val === 'number' ? val : val.score || 0,
                  justification: val.justification || '',
                };
              });
            }
          });
          return updated;
        });
        setStatusMessage('AI correlation generation complete! Review and adjust levels.');
      }
    } catch (err: any) {
      setStatusMessage('Error: ' + err.message);
    } finally {
      setAiGenerating(false);
    }
  };

  // Save or Lock Matrix
  const handleSaveMatrix = async (lock: boolean = false) => {
    if (!selectedCourseId) return;
    setStatusMessage('Saving matrix...');

    // Convert matrixMap back into array of updates
    const updates: any[] = [];
    cos.forEach((co) => {
      POs.forEach((po) => {
        const cell = matrixMap[co.co_number]?.[po];
        updates.push({
          co_id: co.id,
          target_code: po,
          mapping_level: cell?.level || 0,
          justification: cell?.justification || '',
        });
      });
    });

    try {
      const res = await fetch(`${API_BASE}/api/academic/courses/${selectedCourseId}/matrix`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ updates, lock }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save matrix');

      if (lock) setIsLocked(true);
      setStatusMessage(lock ? '🔒 Matrix locked & approved by DAB!' : '✅ Matrix saved successfully.');
    } catch (err: any) {
      setStatusMessage('Error: ' + err.message);
    }
  };

  return (
    <div className="flex flex-col gap-4 min-w-0">
      {/* Mode Switcher & Ingestion Launcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <AnimatedTabs
          ariaLabel="CO-PO Workspace View"
          layoutNamespace="copo-view"
          activeTab={workspaceView}
          onChange={setWorkspaceView}
          tabs={[
            { id: 'course', label: 'Course CO-PO Matrix' },
            { id: 'table331', label: 'Master Table 3.3.1 (Program)' },
          ]}
        />
        <button
          type="button"
          onClick={() => setIngestionOpen(true)}
          className="btn-secondary text-xs px-3 py-1.5 inline-flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
        >
          <span>Import Syllabus Book / .XLSX Marksheet</span>
        </button>
      </div>

      {workspaceView === 'table331' ? (
        selectedProgramId ? (
          <ProgramArticulationMatrixView programId={selectedProgramId} />
        ) : (
          <div className="card p-6 text-xs text-slate-500">Select or create a program to compute Table 3.3.1.</div>
        )
      ) : (
        <>
      {/* Course Selector & Actions Bar */}
      <div className="card p-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <label className="text-xs font-semibold text-slate-700">Select Course:</label>
            <select
              value={selectedCourseId}
              onChange={(e) => setSelectedCourseId(e.target.value)}
              className="bg-slate-50 border border-slate-200 text-slate-800 text-xs rounded px-3 py-1.5 focus:outline-none focus:ring-1 focus:ring-blue-500 font-medium shadow-sm"
            >
              {programs.map((prog) => (
                <optgroup key={prog.id} label={`${prog.code} — ${prog.name}`}>
                  {prog.courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.code} — {c.title} (Sem {c.semester})
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>

            {isLocked && (
              <span className="badge badge-success flex items-center gap-1 text-xs">
                🔒 DAB Approved & Locked
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleAiGenerate}
              disabled={aiGenerating || isLocked}
              className="btn btn-secondary text-xs flex items-center gap-1.5 disabled:opacity-50"
            >
              {aiGenerating ? (
                <>
                  <span className="inline-block w-3.5 h-3.5 border-2 border-blue-400 border-t-transparent rounded-full animate-spin" />
                  Generating...
                </>
              ) : (
                <>✨ AI Assist: Suggest Correlations</>
              )}
            </button>

            <button
              onClick={() => handleSaveMatrix(false)}
              disabled={isLocked || loading}
              className="btn btn-secondary text-xs disabled:opacity-50"
            >
              Save Draft
            </button>

            <button
              onClick={() => handleSaveMatrix(true)}
              disabled={isLocked || loading}
              className="btn btn-primary text-xs disabled:opacity-50"
            >
              Submit to DAB & Lock
            </button>
          </div>
        </div>

        {statusMessage && (
          <div className="mt-3 text-xs p-2 rounded bg-blue-950/40 border border-blue-800/60 text-blue-300">
            {statusMessage}
          </div>
        )}
      </div>

      {/* CO-PO Table */}
      <div className="card">
        <div className="card-header flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-slate-100">
              CO-PO Articulation Matrix ({courseDetails?.code || 'Course'})
            </span>
            <span className="text-xs text-slate-400">
              Click any cell to cycle correlation (0 $\rightarrow$ 1 $\rightarrow$ 2 $\rightarrow$ 3)
            </span>
          </div>
          <div className="flex items-center gap-3 text-xs font-normal" style={{ color: 'var(--text-muted)' }}>
            <span className="flex items-center gap-1">
              <span className="w-3 h-3 rounded inline-block" style={{ backgroundColor: '#DCFCE7', border: '1px solid #86EFAC' }} />
              High (3)
            </span>
            <span className="flex items-center gap-1">
              <span className="w-3 h-3 rounded inline-block" style={{ backgroundColor: '#FEF3C7', border: '1px solid #FCD34D' }} />
              Medium (2)
            </span>
            <span className="flex items-center gap-1">
              <span className="w-3 h-3 rounded inline-block" style={{ backgroundColor: '#DBEAFE', border: '1px solid #93C5FD' }} />
              Low (1)
            </span>
            <span className="flex items-center gap-1">
              <span className="w-3 h-3 rounded inline-block bg-slate-800 border border-slate-700" />
              None (0)
            </span>
          </div>
        </div>

        <div className="overflow-auto p-0">
          <table className="inst-table">
            <thead>
              <tr>
                <th style={{ minWidth: 280 }}>Course Outcome (CO Statement & Bloom Level)</th>
                {POs.map((po) => (
                  <th key={po} className="text-center" style={{ minWidth: 46 }}>
                    {po}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {cos.map((co) => (
                <tr key={co.id}>
                  <td className="text-xs">
                    <div className="font-bold flex items-center gap-1.5" style={{ color: 'var(--accent)' }}>
                      <span>{co.co_number}</span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 font-mono">
                        {co.bloom_level}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-300 line-clamp-2 mt-0.5" title={co.statement}>
                      {co.statement}
                    </div>
                  </td>
                  {POs.map((po) => {
                    const cell = matrixMap[co.co_number]?.[po];
                    const val = cell?.level || 0;
                    return (
                      <td
                        key={po}
                        onClick={() => handleCellClick(co.co_number, po)}
                        title={cell?.justification || `Level ${val}`}
                        className={`text-center font-bold select-none cursor-pointer hover:opacity-80 transition-opacity ${
                          isLocked ? 'cursor-not-allowed' : ''
                        }`}
                        style={{
                          backgroundColor: cellBg(val),
                          color: cellColor(val),
                        }}
                      >
                        {val > 0 ? val : '–'}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Attainment summary */}
      <div className="card">
        <div className="card-header flex items-center justify-between">
          <span>Attainment Summary & Assessment Weighting</span>
          {attainment?.status && (
            <span className="badge badge-success text-xs font-mono">
              Status: {attainment.status} (&ge; {attainment.targetThreshold}%)
            </span>
          )}
        </div>
        <div className="p-4 grid grid-cols-1 md:grid-cols-3 gap-3">
          {[
            {
              label: 'Direct Attainment (80% Weight)',
              value: attainment?.directAttainment ?? 74.5,
              color: 'var(--success)',
              sub: 'Continuous In-Sem + University End-Sem',
            },
            {
              label: 'Indirect Attainment (20% Weight)',
              value: attainment?.indirectAttainment ?? 78.0,
              color: 'var(--warning)',
              sub: 'Course Exit Surveys & Feedback',
            },
            {
              label: 'Overall Attainment (Combined)',
              value: attainment?.combinedAttainment ?? 75.2,
              color: 'var(--accent)',
              sub: 'Deterministic Tier-II Formula',
            },
          ].map((item) => (
            <div
              key={item.label}
              className="text-center p-3 rounded"
              style={{ backgroundColor: 'var(--bg-row-alt)', border: '1px solid var(--border)' }}
            >
              <div className="text-2xl font-black tabular-nums" style={{ color: item.color }}>
                {item.value}%
              </div>
              <div className="text-xs font-semibold mt-1" style={{ color: 'var(--text-primary)' }}>
                {item.label}
              </div>
              <div className="text-[11px] mt-0.5" style={{ color: 'var(--text-muted)' }}>
                {item.sub}
              </div>
            </div>
          ))}
        </div>
      </div>
        </>
      )}

      <AcademicIngestionStudio
        isOpen={ingestionOpen}
        onClose={() => setIngestionOpen(false)}
        programId={selectedProgramId}
        courseId={selectedCourseId}
        onImported={() => {
          setStatusMessage('Ingestion committed successfully.');
        }}
      />
    </div>
  );
}
