import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { API_BASE } from '@/config/api';

function getAuthHeader(): Record<string, string> {
  const token = localStorage.getItem('accreditiq_token') || localStorage.getItem('token') || '';
  return token ? { Authorization: `Bearer ${token}` } : {};
}

async function fetchExecApi<T>(endpoint: string): Promise<T> {
  const res = await fetch(`${API_BASE}/api/exec${endpoint}`, {
    headers: {
      ...getAuthHeader(),
      'Content-Type': 'application/json',
    },
  });

  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error || `HTTP ${res.status}: Failed to fetch ${endpoint}`);
  }

  const json = await res.json();
  return json;
}

// ── Types ───────────────────────────────────────────────────────

export interface NodeBreadcrumb {
  id: string;
  name: string;
  type: 'group' | 'college' | 'department' | 'program';
  code: string;
}

export interface ExecOverviewData {
  success: boolean;
  node: {
    id: string;
    name: string;
    type: 'group' | 'college' | 'department' | 'program';
    code: string;
    breadcrumbs: NodeBreadcrumb[];
  };
  header: {
    last_seen_at: string;
    events_since_last_visit: number;
    days_to_deadline: number;
    cycle_academic_year: string;
  };
  hero: {
    readiness: number;
    vs_last_week: number;
    est_marks_low: number;
    est_marks_high: number;
    max_marks: number;
    disclaimer: string;
    top_drivers: Array<{
      criterion_id: string;
      title: string;
      max_marks: number;
      completion_pct: number;
      gap_marks: number;
    }>;
  };
  kpis: {
    readiness: { value: number; unit: string; sparkline: number[] };
    evidence_completeness: { value: number; unit: string; sparkline: number[] };
    criteria_approved: { value: number; unit: string; sparkline: number[] };
    overdue_tasks: { value: number; unit: string; sparkline: number[] };
    events_closed_proof: { value: number; unit: string; sparkline: number[] };
    faculty_active_week: { value: number; unit: string; sparkline: number[] };
    days_to_deadline: { value: number; unit: string; sparkline: number[] };
  };
}

export interface ProgressVsPlanData {
  success: boolean;
  node_id: string;
  series: Array<{
    date: string;
    actual: number;
    planned: number;
    status: 'ahead' | 'behind';
    delta: number;
  }>;
  current_readiness: number;
  target_readiness: number;
  projected_finish_date: string;
  is_on_track: boolean;
}

export interface ChangeFeedItem {
  id: string;
  tenant_id: string;
  node_id: string;
  actor_id: string;
  entity_type: 'evidence' | 'narrative' | 'approval' | 'return' | 'task' | 'event';
  entity_id: string;
  criterion_id?: string;
  action: string;
  summary: string;
  delta: any;
  at: string;
  actor_name: string;
  actor_email: string;
  actor_role: string;
  node_name: string;
  node_code: string;
}

export interface ChangesSummaryItem {
  date: string;
  evidence: number;
  narrative: number;
  approval: number;
  return: number;
  task: number;
  event: number;
  total: number;
}

export interface MarksBulletCriterion {
  criterion_id: string;
  title: string;
  max_marks: number;
  achieved: number;
  estimated: number;
  target: number;
  completion_pct: number;
  status: string;
}

export interface MarksAtRiskGap {
  id: string;
  criterion_id: string;
  name: string;
  marks_impact: number;
  owner: string;
  fix: string;
  priority: 'High' | 'Medium' | 'Low';
}

export interface RiskMatrixItem {
  criterion_id: string;
  title: string;
  risks: {
    missing_evidence: number;
    overdue_tasks: number;
    low_attainment: number;
    expiring_docs: number;
    unapproved: number;
  };
  total_risk_score: number;
}

export interface FacultyWorkItem {
  user_id: string;
  name: string;
  email: string;
  role: string;
  assigned_criteria: string[];
  completion_pct: number;
  evidence_added: number;
  open_tasks: number;
  overdue_tasks: number;
  last_activity: string;
  status_chip: 'on_track' | 'at_risk' | 'blocked';
  activity_sparkline: number[];
  capacity_max: number;
  workload_current: number;
}

// ── Query Hooks ─────────────────────────────────────────────────

export function useExecOverview(nodeId?: string, cycleId?: string) {
  return useQuery<ExecOverviewData>({
    queryKey: ['exec', 'overview', nodeId, cycleId],
    queryFn: () => {
      const q = new URLSearchParams();
      if (nodeId) q.append('nodeId', nodeId);
      if (cycleId) q.append('cycleId', cycleId);
      return fetchExecApi<ExecOverviewData>(`/overview?${q.toString()}`);
    },
    staleTime: 30_000,
  });
}

export function useExecProgressVsPlan(nodeId?: string, cycleId?: string) {
  return useQuery<ProgressVsPlanData>({
    queryKey: ['exec', 'progress-vs-plan', nodeId, cycleId],
    queryFn: () => {
      const q = new URLSearchParams();
      if (nodeId) q.append('nodeId', nodeId);
      if (cycleId) q.append('cycleId', cycleId);
      return fetchExecApi<ProgressVsPlanData>(`/progress-vs-plan?${q.toString()}`);
    },
    staleTime: 30_000,
  });
}

export function useExecChanges(nodeId?: string, filters?: { since?: string; type?: string; personId?: string; criterionId?: string }) {
  return useQuery<{ success: boolean; count: number; items: ChangeFeedItem[] }>({
    queryKey: ['exec', 'changes', nodeId, filters],
    queryFn: () => {
      const q = new URLSearchParams();
      if (nodeId) q.append('nodeId', nodeId);
      if (filters?.since) q.append('since', filters.since);
      if (filters?.type) q.append('type', filters.type);
      if (filters?.personId) q.append('personId', filters.personId);
      if (filters?.criterionId) q.append('criterionId', filters.criterionId);
      return fetchExecApi(`/changes?${q.toString()}`);
    },
    staleTime: 20_000,
  });
}

export function useExecChangesSummary(nodeId?: string, days = 30) {
  return useQuery<{ success: boolean; days: number; summary: ChangesSummaryItem[] }>({
    queryKey: ['exec', 'changes-summary', nodeId, days],
    queryFn: () => {
      const q = new URLSearchParams();
      if (nodeId) q.append('nodeId', nodeId);
      q.append('days', days.toString());
      return fetchExecApi(`/changes/summary?${q.toString()}`);
    },
    staleTime: 30_000,
  });
}

export function useExecMarks(nodeId?: string, cycleId?: string) {
  return useQuery<{
    success: boolean;
    criteria: MarksBulletCriterion[];
    totals: { achieved: number; estimated: number; target: number; max: number };
  }>({
    queryKey: ['exec', 'marks', nodeId, cycleId],
    queryFn: () => {
      const q = new URLSearchParams();
      if (nodeId) q.append('nodeId', nodeId);
      if (cycleId) q.append('cycleId', cycleId);
      return fetchExecApi(`/marks?${q.toString()}`);
    },
    staleTime: 30_000,
  });
}

export function useExecMarksAtRisk(nodeId?: string, cycleId?: string) {
  return useQuery<{
    success: boolean;
    current_marks: number;
    max_marks: number;
    gaps: MarksAtRiskGap[];
    unmapped_gap: number;
  }>({
    queryKey: ['exec', 'marks-at-risk', nodeId, cycleId],
    queryFn: () => {
      const q = new URLSearchParams();
      if (nodeId) q.append('nodeId', nodeId);
      if (cycleId) q.append('cycleId', cycleId);
      return fetchExecApi(`/marks-at-risk?${q.toString()}`);
    },
    staleTime: 30_000,
  });
}

export function useExecRiskMatrix(nodeId?: string) {
  return useQuery<{
    success: boolean;
    risk_categories: string[];
    criteria: RiskMatrixItem[];
  }>({
    queryKey: ['exec', 'risk-matrix', nodeId],
    queryFn: () => {
      const q = new URLSearchParams();
      if (nodeId) q.append('nodeId', nodeId);
      return fetchExecApi(`/risk-matrix?${q.toString()}`);
    },
    staleTime: 30_000,
  });
}

export function useExecPeople(nodeId?: string) {
  return useQuery<{ success: boolean; faculty: FacultyWorkItem[] }>({
    queryKey: ['exec', 'people', nodeId],
    queryFn: () => {
      const q = new URLSearchParams();
      if (nodeId) q.append('nodeId', nodeId);
      return fetchExecApi(`/people?${q.toString()}`);
    },
    staleTime: 30_000,
  });
}

export function useExecActivityHeatmap(nodeId?: string, weeks = 12) {
  return useQuery<{
    success: boolean;
    weeks: number;
    days: Array<{ date: string; count: number; intensity: number }>;
  }>({
    queryKey: ['exec', 'activity-heatmap', nodeId, weeks],
    queryFn: () => {
      const q = new URLSearchParams();
      if (nodeId) q.append('nodeId', nodeId);
      q.append('weeks', weeks.toString());
      return fetchExecApi(`/activity-heatmap?${q.toString()}`);
    },
    staleTime: 60_000,
  });
}

export function useExecWorkload(nodeId?: string) {
  return useQuery<{
    success: boolean;
    workload: Array<{
      user_id: string;
      name: string;
      open_tasks: number;
      assigned_criteria_count: number;
      total_load: number;
      capacity: number;
      utilization_pct: number;
      is_overloaded: boolean;
    }>;
  }>({
    queryKey: ['exec', 'workload', nodeId],
    queryFn: () => {
      const q = new URLSearchParams();
      if (nodeId) q.append('nodeId', nodeId);
      return fetchExecApi(`/workload?${q.toString()}`);
    },
    staleTime: 30_000,
  });
}

export function useExecEvidenceHealth(nodeId?: string) {
  return useQuery<{
    success: boolean;
    criteria: Array<{
      criterion_id: string;
      title: string;
      verified: number;
      pending: number;
      missing: number;
      expiring_90_days: number;
      total_required: number;
    }>;
    expiring_documents: Array<{
      id: string;
      criterion_id: string;
      file_name: string;
      expiry_date: string;
      days_left: number;
      owner: string;
    }>;
  }>({
    queryKey: ['exec', 'evidence-health', nodeId],
    queryFn: () => {
      const q = new URLSearchParams();
      if (nodeId) q.append('nodeId', nodeId);
      return fetchExecApi(`/evidence-health?${q.toString()}`);
    },
    staleTime: 30_000,
  });
}

export function useExecApprovalsPipeline(nodeId?: string) {
  return useQuery<{
    success: boolean;
    pipeline: Array<{ tier: string; count: number; avg_aging_days: number }>;
    stuck_over_5_days: number;
  }>({
    queryKey: ['exec', 'approvals-pipeline', nodeId],
    queryFn: () => {
      const q = new URLSearchParams();
      if (nodeId) q.append('nodeId', nodeId);
      return fetchExecApi(`/approvals/pipeline?${q.toString()}`);
    },
    staleTime: 30_000,
  });
}

export function useExecDecisionQueue(nodeId?: string) {
  return useQuery<{
    success: boolean;
    decision_queue: Array<{
      response_id: string;
      criterion_id: string;
      criterion_title: string;
      department_name: string;
      department_code: string;
      completion_pct: number;
      status: string;
      waiting_since: string;
      action_required: string;
    }>;
  }>({
    queryKey: ['exec', 'approvals-queue', nodeId],
    queryFn: () => {
      const q = new URLSearchParams();
      if (nodeId) q.append('nodeId', nodeId);
      return fetchExecApi(`/approvals/queue?${q.toString()}`);
    },
    staleTime: 20_000,
  });
}

export function useExecCalendar(nodeId?: string, days = 30) {
  return useQuery<{
    success: boolean;
    items: Array<{
      id: string;
      date: string;
      type: 'task_deadline' | 'review_event' | 'document_expiry';
      title: string;
      criterion_id: string;
      owner: string;
      proof_status: string;
    }>;
  }>({
    queryKey: ['exec', 'calendar', nodeId, days],
    queryFn: () => {
      const q = new URLSearchParams();
      if (nodeId) q.append('nodeId', nodeId);
      q.append('days', days.toString());
      return fetchExecApi(`/calendar?${q.toString()}`);
    },
    staleTime: 30_000,
  });
}

export function useExecOutcomes(nodeId?: string) {
  return useQuery<{
    success: boolean;
    target_threshold: number;
    outcomes: Array<{ code: string; title: string; target: number; achieved: number; status: string }>;
    actions_taken: Array<{ id: string; title: string; status: string; measured_improvement: string }>;
  }>({
    queryKey: ['exec', 'outcomes', nodeId],
    queryFn: () => {
      const q = new URLSearchParams();
      if (nodeId) q.append('nodeId', nodeId);
      return fetchExecApi(`/outcomes?${q.toString()}`);
    },
    staleTime: 30_000,
  });
}

export function useExecAuditReadiness(nodeId?: string) {
  return useQuery<{
    success: boolean;
    chips: Array<{ criterion_id: string; rating: 'Y' | 'C' | 'W' | 'D'; label: string; marks_pct: number }>;
    latest_run_at: string;
  }>({
    queryKey: ['exec', 'audit-readiness', nodeId],
    queryFn: () => {
      const q = new URLSearchParams();
      if (nodeId) q.append('nodeId', nodeId);
      return fetchExecApi(`/audit-readiness?${q.toString()}`);
    },
    staleTime: 60_000,
  });
}

export function useExecDepartmentProfile(nodeId?: string) {
  return useQuery<{
    success: boolean;
    sanctioned_intake: number;
    enrolment_ratio: number;
    faculty_count: number;
    cadre_mix: { professors: number; associate_professors: number; assistant_professors: number; ratio: string };
    phd_share_pct: number;
    student_faculty_ratio: number;
    success_rate_pct: number;
    placement_index_pct: number;
  }>({
    queryKey: ['exec', 'department-profile', nodeId],
    queryFn: () => {
      const q = new URLSearchParams();
      if (nodeId) q.append('nodeId', nodeId);
      return fetchExecApi(`/department-profile?${q.toString()}`);
    },
    staleTime: 60_000,
  });
}

export function useExecInsights(nodeId?: string) {
  return useQuery<{
    success: boolean;
    insights: Array<{
      id: string;
      title: string;
      severity: 'critical' | 'warning' | 'info';
      finding: string;
      numbers: Record<string, any>;
      owner: string;
      suggested_next_step: string;
      link: string;
    }>;
  }>({
    queryKey: ['exec', 'insights', nodeId],
    queryFn: () => {
      const q = new URLSearchParams();
      if (nodeId) q.append('nodeId', nodeId);
      return fetchExecApi(`/insights?${q.toString()}`);
    },
    staleTime: 30_000,
  });
}

export function useExecPortfolio() {
  return useQuery<{
    success: boolean;
    group_id: string;
    colleges: Array<{
      college_id: string;
      college_name: string;
      college_code: string;
      readiness: number;
      departments: Array<{
        id: string;
        name: string;
        code: string;
        readiness: number;
        est_low: number;
        est_high: number;
        per_criterion: Record<string, any>;
      }>;
    }>;
  }>({
    queryKey: ['exec', 'portfolio'],
    queryFn: () => fetchExecApi('/portfolio'),
    staleTime: 30_000,
  });
}

// ── Mutations ───────────────────────────────────────────────────

export function useExecDecisionAction() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ responseId, action, comments }: { responseId: string; action: 'APPROVED' | 'RETURNED'; comments: string }) => {
      const res = await fetch(`${API_BASE}/api/exec/approvals/${responseId}/decision`, {
        method: 'POST',
        headers: {
          ...getAuthHeader(),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ action, comments }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Failed to submit decision');
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['exec'] });
    },
  });
}

export function useMarkSeen() {
  return useMutation({
    mutationFn: async (scope: any) => {
      const res = await fetch(`${API_BASE}/api/exec/view-state/seen`, {
        method: 'POST',
        headers: {
          ...getAuthHeader(),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ scope }),
      });
      return res.json();
    },
  });
}
