// Empty baseline fixtures (Production invariant: zero demo accounts, plaintext passwords, or hardcoded fake names)
import type {
  Criterion, Gap, Task, AIInsight, AuditEntry,
  ReadinessScore, DashboardKPIs, User, AISummary,
} from '@/types';

export const MOCK_USERS: User[] = [];

export const MOCK_CRITERIA: Criterion[] = [];

export const MOCK_READINESS_SCORE: ReadinessScore = {
  overall: 0,
  estimatedMarks: 0,
  totalMarks: 1000,
  byCategory: {},
};

export const MOCK_KPIS: DashboardKPIs = {
  totalCriteria: 0,
  evidenceGaps: 0,
  overdueTasks: 0,
  daysToDeadline: 0,
  totalDocuments: 0,
  aiReadinessAvg: 0,
};

export const MOCK_GAPS: Gap[] = [];

export const MOCK_TASKS: Task[] = [];

export const MOCK_AI_INSIGHTS: AIInsight[] = [];

export const MOCK_AI_SUMMARY: AISummary = {
  score: 0,
  riskLevel: 'Low',
  strongestCriterion: '—',
  weakestCriterion: '—',
  gaps: [],
  suggestions: [],
};

export const MOCK_ACTIVITY_FEED: AuditEntry[] = [];
