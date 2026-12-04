/**
 * AccreditIQ — Accessible Spring-Animated Tab Bar
 *
 * Uses Framer Motion `layoutId` for GPU-accelerated sliding active pill,
 * full ARIA tablist/tab semantics, ArrowLeft/ArrowRight navigation, and reduced-motion parity.
 */

import React, { useId } from 'react';
import { motion, useReducedMotion } from 'framer-motion';

export interface AnimatedTabItem<T extends string = string> {
  id: T;
  label: string;
  badge?: string | number;
}

interface AnimatedTabsProps<T extends string = string> {
  tabs: AnimatedTabItem<T>[];
  activeTab: T;
  onChange: (id: T) => void;
  ariaLabel: string;
  layoutNamespace?: string;
  className?: string;
}

export function AnimatedTabs<T extends string = string>({
  tabs,
  activeTab,
  onChange,
  ariaLabel,
  layoutNamespace,
  className = '',
}: AnimatedTabsProps<T>) {
  const autoId = useId();
  const ns = layoutNamespace || `tabs-${autoId}`;
  const shouldReduceMotion = useReducedMotion();

  const handleKeyDown = (e: React.KeyboardEvent, idx: number) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      onChange(tabs[(idx + 1) % tabs.length].id);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      onChange(tabs[(idx - 1 + tabs.length) % tabs.length].id);
    }
  };

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={`inline-flex flex-wrap gap-1 rounded-xl bg-slate-100 p-1 border border-slate-200 dark:bg-slate-800 dark:border-slate-700 ${className}`}
    >
      {tabs.map((tab, idx) => {
        const isSelected = tab.id === activeTab;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={isSelected}
            tabIndex={isSelected ? 0 : -1}
            onClick={() => onChange(tab.id)}
            onKeyDown={(e) => handleKeyDown(e, idx)}
            className={`relative rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-1 ${
              isSelected
                ? 'text-slate-900 dark:text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
            }`}
          >
            {isSelected && (
              <motion.div
                layoutId={`tab-pill-${ns}`}
                transition={
                  shouldReduceMotion
                    ? { duration: 0 }
                    : { type: 'spring', stiffness: 350, damping: 28 }
                }
                className="absolute inset-0 rounded-lg bg-white shadow-sm dark:bg-slate-900"
                style={{ zIndex: 0 }}
              />
            )}
            <span className="relative z-10 inline-flex items-center gap-1.5">
              <span>{tab.label}</span>
              {tab.badge !== undefined && (
                <span className="rounded-full bg-blue-100 px-1.5 py-0.5 text-xs font-mono font-bold text-blue-800 dark:bg-blue-900/50 dark:text-blue-200">
                  {tab.badge}
                </span>
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
}

export default AnimatedTabs;
