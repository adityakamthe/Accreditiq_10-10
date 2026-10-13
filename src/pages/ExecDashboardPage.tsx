import React, { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useSelector, useDispatch } from 'react-redux';
import { selectCurrentUser, selectUserRole } from '@/store/authSlice';
import { openQuickMessage } from '@/store/connectSlice';
import {
  useExecOverview,
  useExecProgressVsPlan,
  useExecChanges,
  useExecChangesSummary,
  useExecMarks,
  useExecMarksAtRisk,
  useExecRiskMatrix,
  useExecPeople,
  useExecActivityHeatmap,
  useExecWorkload,
  useExecEvidenceHealth,
  useExecApprovalsPipeline,
  useExecDecisionQueue,
  useExecDecisionAction,
  useExecCalendar,
  useExecOutcomes,
  useExecAuditReadiness,
  useExecDepartmentProfile,
  useExecInsights,
} from '@/hooks/useExecData';

// Component Imports
import ExecHeader from '@/components/exec/ExecHeader';
import DailyPulseCard from '@/components/exec/DailyPulseCard';
import ReadinessHero from '@/components/exec/ReadinessHero';
import KpiStrip from '@/components/exec/KpiStrip';
import CalculationDrawer from '@/components/exec/CalculationDrawer';
import ProgressVsPlan from '@/components/exec/ProgressVsPlan';
import WhatChangedWidget from '@/components/exec/WhatChangedWidget';
import MarksBulletChart from '@/components/exec/MarksBulletChart';
import MarksAtRiskWaterfall from '@/components/exec/MarksAtRiskWaterfall';
import RiskHeatmapMatrix from '@/components/exec/RiskHeatmapMatrix';
import FacultyWorkTable from '@/components/exec/FacultyWorkTable';
import ActivityHeatmapCalendar from '@/components/exec/ActivityHeatmapCalendar';
import WorkloadBalance from '@/components/exec/WorkloadBalance';
import EvidenceHealthWidget from '@/components/exec/EvidenceHealthWidget';
import ApprovalPipelineWidget from '@/components/exec/ApprovalPipelineWidget';
import Next30DaysTimeline from '@/components/exec/Next30DaysTimeline';
import OutcomesSnapshot from '@/components/exec/OutcomesSnapshot';
import AuditReadinessChips from '@/components/exec/AuditReadinessChips';
import DepartmentFactSheet from '@/components/exec/DepartmentFactSheet';
import SmartInsightsPanel from '@/components/exec/SmartInsightsPanel';
import ExplainMetricModal from '@/components/exec/ExplainMetricModal';
import KnowledgeHubModal from '@/components/exec/KnowledgeHubModal';
import ExecutiveBriefingModal from '@/components/exec/ExecutiveBriefingModal';
import DirectorPortfolioHeatmap from '@/components/exec/DirectorPortfolioHeatmap';
import CommunicationHealthWidget from '@/components/exec/CommunicationHealthWidget';

export default function ExecDashboardPage() {
  const { nodeId: paramNodeId } = useParams<{ nodeId?: string }>();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const currentUser = useSelector(selectCurrentUser);
  const rawRole = useSelector(selectUserRole) || 'director';
  const role = rawRole.toLowerCase();

  // State
  const [selectedNodeId, setSelectedNodeId] = useState<string | undefined>(paramNodeId);
  const [timeRange, setTimeRange] = useState<'7d' | '30d' | 'cycle'>('30d');
  const [changeTypeFilter, setChangeTypeFilter] = useState('');
  const [compareMode, setCompareMode] = useState(false);

  // Modals & Drawers
  const [calcDrawerOpen, setCalcDrawerOpen] = useState(false);
  const [briefingOpen, setBriefingOpen] = useState(false);
  const [knowledgeHubOpen, setKnowledgeHubOpen] = useState(false);
  const [explainMetric, setExplainMetric] = useState<{ title: string; value: string | number; impact: string } | null>(null);

  // Queries
  const { data: overview, isLoading: overviewLoading } = useExecOverview(selectedNodeId);
  const { data: progressData, isLoading: progressLoading } = useExecProgressVsPlan(selectedNodeId);
  const { data: changesData, isLoading: changesLoading } = useExecChanges(selectedNodeId, { type: changeTypeFilter || undefined });
  const { data: summaryData } = useExecChangesSummary(selectedNodeId, timeRange === '7d' ? 7 : 30);
  const { data: marksData, isLoading: marksLoading } = useExecMarks(selectedNodeId);
  const { data: waterData, isLoading: waterLoading } = useExecMarksAtRisk(selectedNodeId);
  const { data: matrixData, isLoading: matrixLoading } = useExecRiskMatrix(selectedNodeId);
  const { data: peopleData, isLoading: peopleLoading } = useExecPeople(selectedNodeId);
  const { data: heatmapData, isLoading: heatmapLoading } = useExecActivityHeatmap(selectedNodeId, 12);
  const { data: workloadData, isLoading: workloadLoading } = useExecWorkload(selectedNodeId);
  const { data: evidenceData, isLoading: evidenceLoading } = useExecEvidenceHealth(selectedNodeId);
  const { data: pipelineData, isLoading: pipelineLoading } = useExecApprovalsPipeline(selectedNodeId);
  const { data: queueData } = useExecDecisionQueue(selectedNodeId);
  const { data: calendarData, isLoading: calendarLoading } = useExecCalendar(selectedNodeId, 30);
  const { data: outcomesData, isLoading: outcomesLoading } = useExecOutcomes(selectedNodeId);
  const { data: auditData, isLoading: auditLoading } = useExecAuditReadiness(selectedNodeId);
  const { data: profileData, isLoading: profileLoading } = useExecDepartmentProfile(selectedNodeId);
  const { data: insightsData, isLoading: insightsLoading } = useExecInsights(selectedNodeId);

  // Mutation
  const decisionMutation = useExecDecisionAction();

  const handleDecision = (responseId: string, action: 'APPROVED' | 'RETURNED', comments: string) => {
    decisionMutation.mutate({ responseId, action, comments });
  };

  const handleNodeSelect = (nodeId: string) => {
    setSelectedNodeId(nodeId);
    navigate(`/exec/${nodeId}`);
  };

  const handleScrollToChanges = () => {
    const el = document.getElementById('section-changes');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  const isPrincipal = role === 'principal';
  const isDirector = role === 'director' || role === 'platform_admin';

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans pb-16">
      {/* 1. Header & Breadcrumbs */}
      <ExecHeader
        breadcrumbs={overview?.node?.breadcrumbs || [{ id: 'root', name: 'Executive Overview', type: 'group', code: 'ROOT' }]}
        currentRole={currentUser?.role || 'Director'}
        activeCycle={overview?.header?.cycle_academic_year || '2024-25'}
        timeRange={timeRange}
        onTimeRangeChange={setTimeRange}
        onNodeSelect={handleNodeSelect}
        daysToDeadline={overview?.header?.days_to_deadline || 90}
        eventsSinceLastVisit={overview?.header?.events_since_last_visit || 0}
        lastSeenAt={overview?.header?.last_seen_at || new Date().toISOString()}
        onOpenBriefing={() => setBriefingOpen(true)}
        onScrollToChanges={handleScrollToChanges}
        compareMode={compareMode}
        onToggleCompare={() => setCompareMode(!compareMode)}
      />

      {/* Main Dashboard Canvas */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 space-y-6 w-full">
        {/* Daily Pulse Card */}
        <DailyPulseCard
          readinessDelta={overview?.hero?.vs_last_week ? Math.round((overview.hero.vs_last_week / 7) * 10) / 10 : 0.4}
          win="Criterion 1 Vision & Mission Stakeholder Survey validated"
          risk="Faculty Cadre Ratio in Criterion 5 needs 2 Assoc. Profs"
          decision={isPrincipal ? "Part D Principal sign-off waiting for review" : "Target readiness review scheduled for Monday"}
          onDecisionClick={() => {
            if (isPrincipal) {
              const el = document.getElementById('section-approvals');
              if (el) el.scrollIntoView({ behavior: 'smooth' });
            }
          }}
        />

        {/* Director Portfolio Comparison View (when toggled) */}
        {isDirector && compareMode && (
          <DirectorPortfolioHeatmap
            onSelectDepartment={(deptId) => {
              setCompareMode(false);
              handleNodeSelect(deptId);
            }}
          />
        )}

        {/* HERO: Readiness Ring + Estimated Score Range */}
        {overview && (
          <ReadinessHero
            hero={overview.hero}
            nodeName={overview.node.name}
            onOpenCalculationDrawer={() => setCalcDrawerOpen(true)}
          />
        )}

        {/* KPI Strip (7 Sparkline Tiles) */}
        {overview && (
          <KpiStrip
            kpis={overview.kpis}
            onTileClick={(key) => {
              if (key === 'readiness') setCalcDrawerOpen(true);
              else if (key === 'overdue_tasks') {
                const el = document.getElementById('section-people');
                if (el) el.scrollIntoView({ behavior: 'smooth' });
              }
            }}
          />
        )}

        {/* Row: Progress vs Plan & What Changed */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6" id="section-changes">
          <ProgressVsPlan data={progressData} isLoading={progressLoading} />
          <WhatChangedWidget
            feedItems={changesData?.items}
            summaryData={summaryData?.summary}
            isLoading={changesLoading}
            selectedType={changeTypeFilter}
            onSelectType={setChangeTypeFilter}
          />
        </div>

        {/* Row: Marks by Criterion & Marks at Risk */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <MarksBulletChart
            criteria={marksData?.criteria}
            totals={marksData?.totals}
            isLoading={marksLoading}
            onCriterionClick={() => setKnowledgeHubOpen(true)}
          />
          <MarksAtRiskWaterfall
            currentMarks={waterData?.current_marks}
            maxMarks={waterData?.max_marks}
            gaps={waterData?.gaps}
            isLoading={waterLoading}
          />
        </div>

        {/* Risk Heatmap Matrix */}
        <RiskHeatmapMatrix matrix={matrixData?.criteria} isLoading={matrixLoading} />

        {/* Section: People and Work (Faculty Table, Activity Heatmap, Workload Balance) */}
        <div className="space-y-6" id="section-people">
          <FacultyWorkTable
            faculty={peopleData?.faculty}
            isLoading={peopleLoading}
            onSendMessage={(f, mode) => {
              dispatch(
                openQuickMessage({
                  recipientId: f.user_id,
                  context: {
                    type: 'faculty',
                    id: f.user_id,
                    title: `${f.name} · ${f.assigned_criteria?.join(', ') || 'Faculty'} (${mode})`,
                  },
                })
              );
            }}
          />
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <ActivityHeatmapCalendar days={heatmapData?.days} isLoading={heatmapLoading} />
            <WorkloadBalance workload={workloadData?.workload} isLoading={workloadLoading} />
          </div>
        </div>

        {/* Section: Communication Health & Directive Velocity */}
        <CommunicationHealthWidget />

        {/* Section: Evidence Health, Approvals & Next 30 Days */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6" id="section-approvals">
          <EvidenceHealthWidget
            criteria={evidenceData?.criteria}
            expiringDocuments={evidenceData?.expiring_documents}
            isLoading={evidenceLoading}
          />
          <ApprovalPipelineWidget
            pipeline={pipelineData?.pipeline}
            decisionQueue={queueData?.decision_queue}
            isPrincipal={isPrincipal}
            onDecision={handleDecision}
            isLoading={pipelineLoading}
          />
          <Next30DaysTimeline items={calendarData?.items} isLoading={calendarLoading} />
        </div>

        {/* Section: Outcomes Snapshot & Audit Readiness Chips */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <OutcomesSnapshot
            outcomes={outcomesData?.outcomes}
            actionsTaken={outcomesData?.actions_taken}
            threshold={outcomesData?.target_threshold || 70}
            isLoading={outcomesLoading}
          />
          <AuditReadinessChips
            chips={auditData?.chips}
            latestRunAt={auditData?.latest_run_at}
            isLoading={auditLoading}
          />
        </div>

        {/* Section: Smart Insights & Department Profile */}
        <div className="space-y-6">
          <SmartInsightsPanel
            insights={insightsData?.insights}
            isLoading={insightsLoading}
            onActionClick={(link) => {
              if (link.includes('knowledge')) setKnowledgeHubOpen(true);
              else handleScrollToChanges();
            }}
          />
          <DepartmentFactSheet
            profile={profileData}
            isLoading={profileLoading}
            onExplainMetric={(title, value, impact) => {
              setExplainMetric({ title, value, impact });
            }}
          />
        </div>

        {/* Quick Knowledge & Briefing Trigger Bar */}
        <div className="p-4 bg-slate-900 text-white rounded-2xl flex items-center justify-between flex-wrap gap-4 shadow-sm">
          <div>
            <h4 className="text-sm font-bold">NBA Knowledge Hub & Leadership Assistant</h4>
            <p className="text-xs text-slate-400">Review plain-language criterion expectations, calculators, and glossary terms.</p>
          </div>
          <div className="flex items-center gap-2.5">
            <button
              onClick={() => setKnowledgeHubOpen(true)}
              className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-xl text-xs font-bold border border-slate-700 transition-colors"
            >
              Open Knowledge Hub
            </button>
            <button
              onClick={() => setBriefingOpen(true)}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition-colors"
            >
              Generate Weekly Briefing
            </button>
          </div>
        </div>
      </main>

      {/* Modals & Drawers */}
      <CalculationDrawer
        isOpen={calcDrawerOpen}
        onClose={() => setCalcDrawerOpen(false)}
        data={overview || null}
      />

      <ExplainMetricModal
        isOpen={!!explainMetric}
        onClose={() => setExplainMetric(null)}
        metric={explainMetric}
      />

      <KnowledgeHubModal
        isOpen={knowledgeHubOpen}
        onClose={() => setKnowledgeHubOpen(false)}
      />

      <ExecutiveBriefingModal
        isOpen={briefingOpen}
        onClose={() => setBriefingOpen(false)}
        data={overview || null}
      />
    </div>
  );
}
