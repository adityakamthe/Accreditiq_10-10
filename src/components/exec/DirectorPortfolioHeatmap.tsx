import React from 'react';
import { Building2, ArrowRight } from 'lucide-react';
import { useExecPortfolio } from '@/hooks/useExecData';

interface PortfolioHeatmapProps {
  onSelectDepartment: (deptId: string) => void;
}

export default function DirectorPortfolioHeatmap({ onSelectDepartment }: PortfolioHeatmapProps) {
  const { data, isLoading, error } = useExecPortfolio();

  if (isLoading) {
    return (
      <div className="bg-white border border-slate-200 rounded-2xl p-6 h-96 flex items-center justify-center animate-pulse">
        <div className="text-slate-400 text-xs font-semibold">Loading Trust Portfolio Matrix (9 Colleges)...</div>
      </div>
    );
  }

  if (error || !data || !data.colleges) {
    return (
      <div className="bg-white border border-slate-200 rounded-2xl p-6 text-center text-xs text-slate-500">
        Unable to load portfolio comparison. Access restricted to Group Director.
      </div>
    );
  }

  const getReadinessBg = (readiness: number) => {
    if (readiness >= 75) return 'bg-emerald-100 text-emerald-900 border-emerald-300 font-bold';
    if (readiness >= 50) return 'bg-amber-100 text-amber-900 border-amber-300 font-bold';
    return 'bg-red-100 text-red-900 border-red-300 font-bold';
  };

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Building2 className="w-4 h-4 text-blue-600" />
            <span>Group Portfolio Matrix (9 Colleges × 5 Core Departments)</span>
          </h3>
          <p className="text-xs text-slate-500">
            Director Group Oversight: Compare readiness scores across colleges and click any department to inspect work.
          </p>
        </div>
      </div>

      {/* Cross-College Table Matrix */}
      <div className="overflow-x-auto border border-slate-200 rounded-xl">
        <table className="w-full text-xs text-left">
          <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200">
            <tr>
              <th className="p-3">College / Institute</th>
              <th className="p-3 text-center">Avg Readiness</th>
              <th className="p-3 text-center">Computer</th>
              <th className="p-3 text-center">Civil</th>
              <th className="p-3 text-center">E&TC</th>
              <th className="p-3 text-center">Electrical</th>
              <th className="p-3 text-center">Mechanical</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {data.colleges.map((col) => {
              const compDept = col.departments.find((d) => d.name.toLowerCase().includes('computer'));
              const civilDept = col.departments.find((d) => d.name.toLowerCase().includes('civil'));
              const etcDept = col.departments.find((d) => d.name.toLowerCase().includes('telecom') || d.code.endsWith('_ETC') || d.code.endsWith('_ENTC') || d.code === 'ETC');
              const eeDept = col.departments.find((d) => d.name.toLowerCase().includes('electrical') || d.code.endsWith('_EE') || d.code === 'EE');
              const mechDept = col.departments.find((d) => d.name.toLowerCase().includes('mechanical') || d.code.endsWith('_MECH') || d.code === 'MECH');

              return (
                <tr key={col.college_id} className="hover:bg-slate-50/80 transition-colors">
                  <td className="p-3 font-bold text-slate-900">
                    <div className="truncate max-w-xs">{col.college_name}</div>
                    <div className="text-[10px] text-slate-400 font-mono">{col.college_code}</div>
                  </td>
                  <td className="p-3 text-center font-extrabold text-blue-700">
                    {col.readiness}%
                  </td>
                  {[compDept, civilDept, etcDept, eeDept, mechDept].map((dept, idx) => (
                    <td key={idx} className="p-2 text-center">
                      {dept ? (
                        <button
                          onClick={() => onSelectDepartment(dept.id)}
                          className={`px-3 py-1.5 rounded-lg border text-[11px] hover:scale-105 transition-transform ${getReadinessBg(
                            dept.readiness
                          )}`}
                          title={`Click to view ${dept.name} (${col.college_name})`}
                        >
                          {dept.readiness}%
                        </button>
                      ) : (
                        <span className="text-slate-300 font-mono">-</span>
                      )}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
