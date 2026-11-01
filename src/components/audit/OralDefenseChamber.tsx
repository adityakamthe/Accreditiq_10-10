import React, { useState } from 'react';
import { API_BASE } from '@/config/api';

interface DimensionScores {
  technicalAccuracy: number;
  regulatoryCompliance: number;
  deliveryConfidence: number;
  evidenceDepth: number;
}

interface EvaluationResult {
  overallScore: number;
  dimensions: DimensionScores;
  strengths: string[];
  vulnerabilities: string[];
  feedback: string;
}

interface NextQuestion {
  question: string;
  interviewerPersona: string;
  targetArea: string;
  difficulty: string;
}

interface Message {
  role: 'evaluator' | 'faculty';
  content: string;
  evaluation?: EvaluationResult;
}

interface OralDefenseChamberProps {
  criterionId?: string;
  onClose?: () => void;
}

export const OralDefenseChamber: React.FC<OralDefenseChamberProps> = ({
  criterionId = 'C5',
  onClose
}) => {
  const [messages, setMessages] = useState<Message[]>([
    {
      role: 'evaluator',
      content: `Welcome to the Mock Oral Defense Chamber for Criterion ${criterionId}. I will examine your documentation, faculty cadre distribution, SFR compliance, and evidence depth. Let us begin.`
    }
  ]);
  const [currentQuestion, setCurrentQuestion] = useState<string>(
    `Explain how your department calculates the Student-Faculty Ratio (SFR) and Faculty Cadre Ratio in accordance with the NBA Tier-II 2026 guidelines.`
  );
  const [persona, setPersona] = useState<string>('Prof. R. S. Deshmukh (Senior NBA Evaluator)');
  const [inputAnswer, setInputAnswer] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [lastEval, setLastEval] = useState<EvaluationResult | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputAnswer.trim() || submitting) return;

    const answer = inputAnswer.trim();
    const updatedHistory: Message[] = [
      ...messages,
      { role: 'evaluator', content: currentQuestion },
      { role: 'faculty', content: answer }
    ];

    setMessages(updatedHistory);
    setInputAnswer('');
    setSubmitting(true);

    try {
      const token = localStorage.getItem('token') || localStorage.getItem('accessToken');
      const res = await fetch(`${API_BASE}/api/simulation/oral-session`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          criterionId,
          facultyRole: 'HOD',
          history: updatedHistory.map((m) => ({ role: m.role, content: m.content })),
          currentResponse: answer
        })
      });

      const data = await res.json();
      if (data.success && data.data) {
        const evaluation: EvaluationResult = data.data.evaluation;
        const nextQ: NextQuestion = data.data.nextQuestion;

        setLastEval(evaluation);
        if (nextQ?.question) {
          setCurrentQuestion(nextQ.question);
          if (nextQ.interviewerPersona) setPersona(nextQ.interviewerPersona);
        }
      }
    } catch (err) {
      console.error('Failed to submit oral response:', err);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-white rounded-xl shadow-lg border border-slate-200 overflow-hidden flex flex-col h-[750px] max-w-5xl mx-auto">
      {/* Header */}
      <div className="bg-slate-900 text-white px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="w-3 h-3 rounded-full bg-emerald-400 animate-pulse"></span>
          <div>
            <h3 className="font-bold text-base tracking-wide flex items-center gap-2">
              NBA Mock Oral Defense Chamber
              <span className="text-xs bg-blue-600 px-2 py-0.5 rounded font-mono uppercase">
                {criterionId}
              </span>
            </h3>
            <p className="text-xs text-slate-300">Live AI Evaluator: {persona}</p>
          </div>
        </div>
        {onClose && (
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white px-2 py-1 text-sm rounded bg-slate-800 transition-colors"
          >
            ✕ Close Chamber
          </button>
        )}
      </div>

      {/* Main Grid: Left Chat / Right Live Scorecard */}
      <div className="grid grid-cols-1 md:grid-cols-3 flex-1 overflow-hidden">
        {/* Left 2 Cols: Question & Response Stream */}
        <div className="md:col-span-2 flex flex-col border-r border-slate-200 overflow-hidden">
          {/* Scrollable Conversation */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-slate-50">
            {messages.map((m, idx) => (
              <div
                key={idx}
                className={`flex flex-col ${m.role === 'faculty' ? 'items-end' : 'items-start'}`}
              >
                <div className="text-[10px] text-slate-500 font-semibold mb-1 uppercase tracking-wider">
                  {m.role === 'faculty' ? 'Your Response (Faculty / HOD)' : persona}
                </div>
                <div
                  className={`max-w-[85%] rounded-lg p-3 text-xs leading-relaxed ${
                    m.role === 'faculty'
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'bg-white text-slate-800 border border-slate-200 shadow-xs'
                  }`}
                >
                  {m.content}
                </div>
              </div>
            ))}

            {/* Current Evaluator Question Banner */}
            <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-lg shadow-xs">
              <div className="text-[11px] font-bold text-amber-800 uppercase tracking-wider mb-1 flex items-center gap-1.5">
                <span>🎯 Active Peer Team Question</span>
              </div>
              <p className="text-xs font-medium text-slate-900 leading-normal">
                {currentQuestion}
              </p>
            </div>
          </div>

          {/* Response Input */}
          <form onSubmit={handleSubmit} className="p-3 bg-white border-t border-slate-200">
            <div className="flex gap-2">
              <textarea
                value={inputAnswer}
                onChange={(e) => setInputAnswer(e.target.value)}
                placeholder="State your answer with reference to NBA criteria, Cadre calculation, and evidence files..."
                rows={3}
                disabled={submitting}
                className="flex-1 p-2.5 text-xs text-slate-900 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none disabled:bg-slate-100"
              />
              <button
                type="submit"
                disabled={submitting || !inputAnswer.trim()}
                className="px-4 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg transition-colors disabled:opacity-50 flex items-center justify-center min-w-[100px]"
              >
                {submitting ? 'Analyzing...' : 'Defend Answer'}
              </button>
            </div>
          </form>
        </div>

        {/* Right 1 Col: Real-time Multi-Dimensional Scorecard */}
        <div className="p-4 bg-white overflow-y-auto space-y-4">
          <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider border-b border-slate-200 pb-2">
            Defense Scorecard & Weak-Spot Radar
          </h4>

          {lastEval ? (
            <div className="space-y-4">
              {/* Overall Score */}
              <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 text-center">
                <div className="text-[10px] uppercase font-bold text-slate-500">
                  Overall Response Rating
                </div>
                <div className="text-3xl font-extrabold text-blue-600 mt-1">
                  {lastEval.overallScore.toFixed(1)} <span className="text-xs text-slate-400">/ 10</span>
                </div>
              </div>

              {/* 4 Dimension Bars */}
              <div className="space-y-2.5">
                {[
                  { label: 'Technical Accuracy', val: lastEval.dimensions.technicalAccuracy },
                  { label: 'Regulatory Compliance', val: lastEval.dimensions.regulatoryCompliance },
                  { label: 'Delivery Confidence', val: lastEval.dimensions.deliveryConfidence },
                  { label: 'Evidence Depth', val: lastEval.dimensions.evidenceDepth }
                ].map((dim) => (
                  <div key={dim.label} className="text-xs">
                    <div className="flex justify-between font-semibold text-slate-700 mb-1">
                      <span>{dim.label}</span>
                      <span className="font-mono text-slate-900">{dim.val}/10</span>
                    </div>
                    <div className="w-full bg-slate-200 h-2 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${
                          dim.val >= 7.5 ? 'bg-emerald-500' : dim.val >= 5 ? 'bg-amber-500' : 'bg-rose-500'
                        }`}
                        style={{ width: `${Math.min(100, (dim.val / 10) * 100)}%` }}
                      ></div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Strengths */}
              {lastEval.strengths && lastEval.strengths.length > 0 && (
                <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded-lg text-xs">
                  <div className="font-bold text-emerald-800 mb-1">✓ Commendations:</div>
                  <ul className="list-disc list-inside space-y-0.5 text-emerald-900 text-[11px]">
                    {lastEval.strengths.map((str, i) => (
                      <li key={i}>{str}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Vulnerabilities */}
              {lastEval.vulnerabilities && lastEval.vulnerabilities.length > 0 && (
                <div className="p-2.5 bg-rose-50 border border-rose-200 rounded-lg text-xs">
                  <div className="font-bold text-rose-800 mb-1">⚠ Evaluator Concern / Weakness:</div>
                  <ul className="list-disc list-inside space-y-0.5 text-rose-900 text-[11px]">
                    {lastEval.vulnerabilities.map((v, i) => (
                      <li key={i}>{v}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Evaluator Notes */}
              <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-[11px] text-slate-600 italic">
                "{lastEval.feedback}"
              </div>
            </div>
          ) : (
            <div className="text-center py-12 text-slate-400 text-xs">
              Provide your oral defense response on the left to activate instant AI scoring across 4 evaluation dimensions.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default OralDefenseChamber;

