/**
 * AccreditIQ — Universal Global Command Palette (Cmd+K / Ctrl+K)
 * 
 * Accessible keyboard-driven quick-jump palette for:
 * - Direct navigation to Criteria C1–C10
 * - Quick access to all modules, audit simulators, and AI tools
 * - Universal search across accreditation workspaces
 */

import React, { useState, useEffect, useRef } from 'react';
import { useDispatch } from 'react-redux';
import { setActivePanel } from '@/store/uiSlice';
import type { PanelId } from '@/store/uiSlice';

interface PaletteItem {
  id: string;
  category: 'Criteria' | 'Modules' | 'Actions';
  title: string;
  subtitle?: string;
  shortcut?: string;
  action: () => void;
}

export default function CommandPalette() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const dispatch = useDispatch();

  const nav = (panel: PanelId) => {
    dispatch(setActivePanel(panel));
    setOpen(false);
  };

  const ITEMS: PaletteItem[] = [
    // Criteria C1–C10
    { id: 'c1', category: 'Criteria', title: 'C1: Vision, Mission and PEOs', subtitle: 'Criterion Workspace · 60 marks', action: () => nav('C1') },
    { id: 'c2', category: 'Criteria', title: 'C2: Curriculum & Teaching-Learning', subtitle: 'Criterion Workspace · 120 marks', action: () => nav('C2') },
    { id: 'c3', category: 'Criteria', title: 'C3: Course Outcomes & Program Outcomes', subtitle: 'Criterion Workspace · 120 marks', action: () => nav('C3') },
    { id: 'c4', category: 'Criteria', title: "C4: Students' Performance", subtitle: 'Criterion Workspace · 150 marks', action: () => nav('C4') },
    { id: 'c5', category: 'Criteria', title: 'C5: Faculty Information & Contributions', subtitle: 'Criterion Workspace · 200 marks', action: () => nav('C5') },
    { id: 'c6', category: 'Criteria', title: 'C6: Facilities & Technical Support', subtitle: 'Criterion Workspace · 80 marks', action: () => nav('C6') },
    { id: 'c7', category: 'Criteria', title: 'C7: Continuous Improvement', subtitle: 'Criterion Workspace · 50 marks', action: () => nav('C7') },
    { id: 'c8', category: 'Criteria', title: 'C8: First Year Academics', subtitle: 'Criterion Workspace · 50 marks', action: () => nav('C8') },
    { id: 'c9', category: 'Criteria', title: 'C9: Student Support Systems', subtitle: 'Criterion Workspace · 50 marks', action: () => nav('C9') },
    { id: 'c10', category: 'Criteria', title: 'C10: Governance, Institutional Support & Finance', subtitle: 'Criterion Workspace · 120 marks', action: () => nav('C10') },

    // Modules
    { id: 'mod-overview', category: 'Modules', title: 'Dashboard Overview', subtitle: 'Accreditation readiness ring & KPIs', action: () => nav('overview') },
    { id: 'mod-vault', category: 'Modules', title: 'Document Vault', subtitle: 'Evidence storage & tamper verification', action: () => nav('evidence') },
    { id: 'mod-copo', category: 'Modules', title: 'CO-PO Mapping Studio', subtitle: 'Correlation matrices & DAB locks', action: () => nav('co-po') },
    { id: 'mod-bloom', category: 'Modules', title: 'Bloom Exam Audit', subtitle: 'Exam question cognitive balance', action: () => nav('bloom') },
    { id: 'mod-audit', category: 'Modules', title: 'Audit Simulator', subtitle: 'Simulated visiting team questions', action: () => nav('audit') },
    { id: 'mod-events', category: 'Modules', title: 'Event Evidence Gate (EVD-07)', subtitle: 'Department event 3-point proof gate', action: () => nav('events') },
    { id: 'mod-cqi', category: 'Modules', title: 'CQI & Action Taken Reports', subtitle: 'Criterion 7 closed-loop ATR ledger & deficiency parser', action: () => nav('cqi') },
    { id: 'mod-surveys', category: 'Modules', title: 'Stakeholder Surveys & Portals', subtitle: 'Public survey links & Student/Alumni/Employer portals', action: () => nav('surveys') },
    { id: 'mod-ecosystem', category: 'Modules', title: 'Ecosystem Governance & Benchmarks', subtitle: 'NAAC/NIRF/ABET packs, Policy Watcher & DP Benchmarking', action: () => nav('ecosystem') },
    { id: 'mod-sar', category: 'Modules', title: 'SAR Progress & Generator', subtitle: 'GAPC V4.0 report compilation', action: () => nav('sar-generator') },
    { id: 'mod-admin', category: 'Modules', title: 'Tenant Settings & Role Admin', subtitle: 'User management & approval workflows', action: () => nav('admin') },
    { id: 'mod-parta', category: 'Modules', title: 'Part A — Institutional Information', subtitle: 'Basic college and program details', action: () => nav('part-a') },
    { id: 'mod-partd', category: 'Modules', title: 'Part D — Declaration', subtitle: 'Statutory compliance sign-off', action: () => nav('part-d') },

    // Quick Actions
    { id: 'act-upload', category: 'Actions', title: 'Upload Evidence Document', subtitle: 'Add proof file to Document Vault', action: () => nav('evidence') },
    { id: 'act-ai', category: 'Actions', title: 'Run AI Readiness Check', subtitle: 'Trigger AI Assistant for gap analysis', action: () => nav('insights') },
    { id: 'act-export', category: 'Actions', title: 'Export SAR Documentation', subtitle: 'Generate PDF or DOCX report bundle', action: () => nav('export') },
  ];

  // Keyboard shortcut listener
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen((prev) => !prev);
      } else if (e.key === 'Escape' && open) {
        e.preventDefault();
        setOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open]);

  // Focus input when opened
  useEffect(() => {
    if (open) {
      setQuery('');
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [open]);

  // Filter items
  const filtered = ITEMS.filter((item) => {
    const q = query.toLowerCase();
    return (
      item.title.toLowerCase().includes(q) ||
      (item.subtitle && item.subtitle.toLowerCase().includes(q)) ||
      item.category.toLowerCase().includes(q)
    );
  });

  // Handle arrow key navigation
  const handleKeyNav = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev + 1) % (filtered.length || 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev - 1 + (filtered.length || 1)) % (filtered.length || 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (filtered[selectedIndex]) {
        filtered[selectedIndex].action();
      }
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-20 px-4">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs transition-opacity animate-in fade-in"
        onClick={() => setOpen(false)}
      />

      {/* Modal Dialog */}
      <div className="relative w-full max-w-xl rounded-xl border border-slate-200 bg-white shadow-2xl overflow-hidden z-10 flex flex-col animate-in zoom-in-95 duration-100">
        {/* Search Input */}
        <div className="flex items-center gap-3 px-4 py-3 border-b border-slate-100 bg-slate-50/50">
          <svg className="w-4 h-4 text-slate-400 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            onKeyDown={handleKeyNav}
            placeholder="Type a command or search criteria (e.g., C5, SFR, Vault)..."
            className="w-full text-sm bg-transparent text-slate-900 placeholder-slate-400 focus:outline-none font-medium"
          />
          <kbd className="hidden sm:inline-block text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-200 text-slate-600 border border-slate-300">
            ESC
          </kbd>
        </div>

        {/* Results List */}
        <div className="max-h-80 overflow-y-auto p-2 divide-y divide-slate-50">
          {filtered.length > 0 ? (
            filtered.map((item, idx) => {
              const isSelected = idx === selectedIndex;
              return (
                <div
                  key={item.id}
                  onClick={() => item.action()}
                  onMouseEnter={() => setSelectedIndex(idx)}
                  className={`flex items-center justify-between px-3 py-2 rounded-lg cursor-pointer transition-colors text-xs ${
                    isSelected ? 'bg-blue-50 text-blue-900 font-semibold' : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center gap-2.5 truncate">
                    <span
                      className={`text-[10px] font-bold px-1.5 py-0.5 rounded uppercase tracking-wider ${
                        item.category === 'Criteria'
                          ? 'bg-blue-100 text-blue-800'
                          : item.category === 'Actions'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {item.category}
                    </span>
                    <div className="truncate">
                      <div className="truncate">{item.title}</div>
                      {item.subtitle && <div className="text-[11px] text-slate-400 font-normal truncate">{item.subtitle}</div>}
                    </div>
                  </div>
                  {isSelected && (
                    <span className="text-[11px] text-blue-600 font-medium flex items-center gap-1 flex-shrink-0">
                      Jump ↵
                    </span>
                  )}
                </div>
              );
            })
          ) : (
            <div className="p-8 text-center text-xs text-slate-400">
              No matching criteria, modules, or actions found for "{query}".
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-4 py-2 border-t border-slate-100 bg-slate-50 text-[11px] text-slate-500 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span>↑↓ Navigate</span>
            <span>↵ Select</span>
            <span>ESC Close</span>
          </div>
          <span className="font-semibold text-slate-600">AccreditIQ Universal</span>
        </div>
      </div>
    </div>
  );
}
