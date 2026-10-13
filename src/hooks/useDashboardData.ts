import { useQuery } from '@tanstack/react-query';
import type { Criterion, ReadinessScore, Task, AuditEntry, AIInsight, DashboardKPIs, AISummary, Gap } from '@/types';

const API_BASE = 'http://localhost:3001';

async function fetchFromApi<T>(endpoint: string, fallback: T): Promise<T> {
  try {
    const res = await fetch(`${API_BASE}${endpoint}`, {
      headers: {
        'Authorization': `Bearer ${localStorage.getItem('accreditiq_token') || ''}`,
      },
    });
    if (!res.ok) return fallback;
    const json = await res.json();
    return json.success && json.data !== undefined ? json.data : fallback;
  } catch {
    return fallback;
  }
}

// Live C1–C9 Criteria from Neon aiq_core
export const useCriteria = () =>
  useQuery<Criterion[]>({
    queryKey: ['criteria'],
    queryFn: async () => {
      const summary = await fetchFromApi<any>('/dashboard/summary', null);
      if (summary && summary.criteria && summary.criteria.length > 0) {
        return summary.criteria.map((c: any) => ({
          id: c.criterion_id,
          title: c.title,
          maxMarks: parseInt(c.max_marks),
          scoredMarks: parseFloat(c.scored_marks || 0),
          completionPct: parseFloat(c.completion_pct || 0),
          aiReadinessScore: Math.round(parseFloat(c.completion_pct || 0)),
          status: c.status === 'not_started' ? 'Not Started' : c.status === 'in_progress' ? 'In Progress' : 'Complete',
          evidenceCount: parseInt(c.evidence_count || 0),
          requiredEvidence: 5,
          gapCount: 0,
          riskLevel: parseFloat(c.completion_pct || 0) < 50 ? 'High' : 'Low',
        }));
      }
      return [];
    },
    staleTime: 30_000,
  });

// Live Readiness Score from Neon aiq_core
export const useReadinessScore = () =>
  useQuery<ReadinessScore>({
    queryKey: ['readiness'],
    queryFn: async () => {
      const summary = await fetchFromApi<any>('/dashboard/summary', null);
      if (summary && summary.totalMarks !== undefined) {
        return {
          overall: summary.overall || 0,
          estimatedMarks: summary.estimatedMarks || 0,
          totalMarks: summary.totalMarks || 1000,
          byCategory: {},
        };
      }
      return {
        overall: 0,
        estimatedMarks: 0,
        totalMarks: 1000,
        byCategory: {},
      };
    },
    staleTime: 30_000,
  });

// Live Tasks from Neon aiq_core
export const useTasks = () =>
  useQuery<Task[]>({
    queryKey: ['tasks'],
    queryFn: async () => {
      const tasks = await fetchFromApi<any[]>('/dashboard/tasks', []);
      if (tasks && tasks.length > 0) {
        return tasks.map((t: any) => ({
          id: t.id,
          title: t.title,
          assignee: t.assignee_name || 'Unassigned',
          dueDate: t.due_date ? new Date(t.due_date).toLocaleDateString() : 'Pending',
          priority: t.priority,
          status: t.status,
          criterionId: t.criterion_id || 'C1',
        }));
      }
      return [];
    },
    staleTime: 30_000,
  });

// Live Activity Log from Neon aiq_ops
export const useActivityFeed = () =>
  useQuery<AuditEntry[]>({
    queryKey: ['activity'],
    queryFn: async () => {
      const acts = await fetchFromApi<any[]>('/dashboard/activity', []);
      if (acts && acts.length > 0) {
        return acts.map((a: any) => ({
          id: a.id,
          timestamp: new Date(a.created_at).toLocaleString(),
          actor: a.actor_name || 'System',
          actorRole: a.actor_role || 'Admin',
          actionType: a.action_type || 'SYSTEM_ACTION',
          entityId: a.entity_id || '',
          entityType: a.entity_type || 'SAR',
          description: a.description || a.action || 'Activity recorded',
        }));
      }
      return [];
    },
    staleTime: 30_000,
  });

export const useGaps = () =>
  useQuery<Gap[]>({
    queryKey: ['gaps'],
    queryFn: () => fetchFromApi<Gap[]>('/dashboard/gaps', []),
    staleTime: 60_000,
  });

export const useAIInsights = () =>
  useQuery<AIInsight[]>({
    queryKey: ['aiInsights'],
    queryFn: async () => {
      const res = await fetchFromApi<any>('/dashboard/ai-readiness', null);
      if (res && Array.isArray(res.insights)) return res.insights;
      if (Array.isArray(res)) return res;
      return [];
    },
    staleTime: 60_000,
  });

export const useKPIs = () =>
  useQuery<DashboardKPIs>({
    queryKey: ['kpis'],
    queryFn: async () => {
      const summary = await fetchFromApi<any>('/dashboard/summary', null);
      const gaps = await fetchFromApi<any[]>('/dashboard/gaps', []);
      const tasks = await fetchFromApi<any[]>('/dashboard/tasks', []);
      return {
        totalCriteria: summary?.criteria?.length || 9,
        evidenceGaps: gaps?.length || 0,
        overdueTasks: (tasks || []).filter((t: any) => t.status === 'Overdue').length,
        daysToDeadline: 0,
        totalDocuments: (summary?.criteria || []).reduce((acc: number, c: any) => acc + (parseInt(c.evidence_count) || 0), 0),
        aiReadinessAvg: summary?.overall || 0,
      };
    },
    staleTime: 30_000,
  });

export const useAISummary = () =>
  useQuery<AISummary>({
    queryKey: ['aiSummary'],
    queryFn: () => fetchFromApi<AISummary>('/dashboard/ai-readiness', {
      score: 0,
      riskLevel: 'Low',
      strongestCriterion: 'None',
      weakestCriterion: 'None',
      gaps: [],
      suggestions: [],
    }),
    staleTime: 60_000,
  });
