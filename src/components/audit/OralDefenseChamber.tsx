import React, { useState, useId } from 'react';
import { apiFetch } from '@/utils/apiClient';
import { Mic, MicOff, Volume2, VolumeX, Send } from 'lucide-react';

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
}

interface OralDefenseChamberProps {
  criterionId?: string;
  onClose?: () => void;
}

export const OralDefenseChamber: React.FC<OralDefenseChamberProps> = ({
  criterionId = 'C5',
  onClose,
}) => {
  const inputId = useId();
  const [messages, setMessages] = useState<Message[]>([
    {
      role: 'evaluator',
      content: `Welcome to the Mock Oral Defense Chamber for Criterion ${criterionId}. I will examine your documentation, faculty cadre distribution, SFR compliance, and evidence depth. Let us begin.`,
    },
  ]);
  const [currentQuestion, setCurrentQuestion] = useState<string>(
    'Explain how your department calculates the Student-Faculty Ratio (SFR) and Faculty Cadre Ratio in accordance with the NBA Tier-II 2026 guidelines.'
  );
  const [persona, setPersona] = useState<string>('Prof. R. S. Deshmukh (Senior NBA Evaluator)');
  const [inputAnswer, setInputAnswer] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lastEval, setLastEval] = useState<EvaluationResult | null>(null);
  const [voiceOutput, setVoiceOutput] = useState(false);
  const [listening, setListening] = useState(false);

  const speakText = (text: string) => {
    if (!voiceOutput || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'en-IN';
    utter.rate = 0.98;
    window.speechSynthesis.speak(utter);
  };

  const toggleVoiceInput = () => {
    if (typeof window === 'undefined') return;
    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      setErrorMsg('Browser speech recognition is unavailable; please type your defense response.');
      return;
    }
    const recognition = new SpeechRec();
    recognition.lang = 'en-IN';
    recognition.interimResults = false;
    setListening(true);
    recognition.onresult = (event: any) => {
      const transcript = event.results?.[0]?.[0]?.transcript || '';
      if (transcript) {
        setInputAnswer((prev) => (prev ? `${prev} ${transcript}` : transcript));
      }
      setListening(false);
    };
    recognition.onerror = () => setListening(false);
    recognition.onend = () => setListening(false);
    recognition.start();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputAnswer.trim() || submitting) return;

    const answer = inputAnswer.trim();
    const updatedHistory: Message[] = [
      ...messages,
      { role: 'evaluator', content: currentQuestion },
      { role: 'faculty', content: answer },
    ];

    setMessages(updatedHistory);
    setInputAnswer('');
    setSubmitting(true);
    setErrorMsg(null);

    try {
      const res = await apiFetch<{
        data: { evaluation: EvaluationResult; nextQuestion: NextQuestion };
      }>('/api/simulation/oral-session', {
        method: 'POST',
        body: JSON.stringify({
          criterionId,
          facultyRole: 'HOD',
          history: updatedHistory.map((m) => ({ role: m.role, content: m.content })),
          currentResponse: answer,
          facultyAnswer: answer,
        }),
      });

      if (res.success && res.data) {
        const { evaluation, nextQuestion } = res.data;
        setLastEval(evaluation);
        if (nextQuestion?.question) {
          setCurrentQuestion(nextQuestion.question);
          if (nextQuestion.interviewerPersona) setPersona(nextQuestion.interviewerPersona);
          speakText(`${evaluation.feedback}. Next question: ${nextQuestion.question}`);
        }
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to submit oral response');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-white dark:bg-slate-900 rounded-xl shadow-lg border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col max-h-[82vh] max-w-5xl mx-auto">
      {/* Header */}
      <div className="bg-slate-900 text-white px-6 py-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <span className="w-3 h-3 rounded-full bg-emerald-400 animate-pulse shrink-0" aria-hidden="true" />
          <div className="min-w-0">
            <h3 className="font-bold text-base tracking-wide flex items-center gap-2">
              <span>NBA Mock Oral Defense Chamber</span>
              <span className="text-xs bg-blue-600 px-2 py-0.5 rounded font-mono uppercase">
                {criterionId}
              </span>
            </h3>
            <p className="text-xs text-slate-300 truncate">Live AI Evaluator: {persona}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setVoiceOutput((v) => !v)}
            aria-label={voiceOutput ? 'Mute evaluator voice' : 'Enable evaluator voice'}
            aria-pressed={voiceOutput}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          >
            {voiceOutput ? <Volume2 className="h-3.5 w-3.5" aria-hidden="true" /> : <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />}
            <span>{voiceOutput ? 'Voice On' : 'Voice Off'}</span>
          </button>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="text-slate-300 hover:text-white px-3 py-1.5 text-xs font-semibold rounded-lg bg-slate-800 hover:bg-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              Close Chamber
            </button>
          )}
        </div>
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 flex-1 overflow-hidden min-h-0">
        {/* Conversation */}
        <div className="lg:col-span-8 flex flex-col border-r border-slate-200 dark:border-slate-800 overflow-hidden min-w-0">
          <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-slate-50 dark:bg-slate-950/60">
            {messages.map((m, idx) => (
              <div
                key={idx}
                className={`flex flex-col ${m.role === 'faculty' ? 'items-end' : 'items-start'}`}
              >
                <span className="text-xs text-slate-500 font-semibold mb-1 uppercase tracking-wider dark:text-slate-400">
                  {m.role === 'faculty' ? 'Your Response (Faculty / HOD)' : persona}
                </span>
                <div
                  className={`max-w-[85%] rounded-xl p-3 text-xs leading-relaxed ${
                    m.role === 'faculty'
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'bg-white text-slate-800 border border-slate-200 shadow-sm dark:bg-slate-900 dark:text-slate-100 dark:border-slate-700'
                  }`}
                >
                  {m.content}
                </div>
              </div>
            ))}

            {/* Active Question Card */}
            <div
              role="region"
              aria-live="polite"
              aria-label="Current evaluator question"
              className="rounded-xl border border-amber-300 bg-amber-50 p-4 shadow-sm dark:border-amber-800 dark:bg-amber-950/30"
            >
              <span className="text-xs font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300">
                Active Examination Question
              </span>
              <p className="mt-1 text-sm font-medium text-slate-900 dark:text-white">{currentQuestion}</p>
            </div>

            {errorMsg && (
              <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200">
                {errorMsg}
              </div>
            )}
          </div>

          <form onSubmit={handleSubmit} className="p-4 bg-white border-t border-slate-200 flex flex-col gap-2 dark:bg-slate-900 dark:border-slate-800">
            <label htmlFor={inputId} className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Your Defense Answer (cite Tables, Registers &amp; Numerical Evidence)
            </label>
            <div className="flex flex-col sm:flex-row gap-2">
              <textarea
                id={inputId}
                rows={2}
                value={inputAnswer}
                onChange={(e) => setInputAnswer(e.target.value)}
                placeholder="e.g. Our Student-Faculty Ratio is 15.0 across CAY, CAYm1, and CAYm2 as verified in Table 5.1 with 24 full-time faculty..."
                className="flex-1 rounded-lg border border-slate-300 p-2.5 text-xs text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
              <div className="flex sm:flex-col gap-2 shrink-0">
                <button
                  type="button"
                  onClick={toggleVoiceInput}
                  aria-label="Dictate response using microphone"
                  aria-pressed={listening}
                  className={`inline-flex items-center justify-center gap-1 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                    listening
                      ? 'bg-rose-600 text-white border-rose-700'
                      : 'bg-slate-100 text-slate-700 border-slate-300 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700'
                  }`}
                >
                  {listening ? <MicOff className="h-3.5 w-3.5" aria-hidden="true" /> : <Mic className="h-3.5 w-3.5" aria-hidden="true" />}
                  <span>{listening ? 'Listening...' : 'Speak'}</span>
                </button>
                <button
                  type="submit"
                  disabled={submitting || !inputAnswer.trim()}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 active:scale-[0.98]"
                >
                  <Send className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{submitting ? 'Scoring...' : 'Submit'}</span>
                </button>
              </div>
            </div>
          </form>
        </div>

        {/* Live Scorecard */}
        <aside className="lg:col-span-4 p-4 bg-white dark:bg-slate-900 overflow-y-auto space-y-4 min-w-0" aria-label="Live Evaluation Scorecard">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Evaluator Live Scorecard
          </h4>

          {lastEval ? (
            <div className="space-y-4">
              <div className="rounded-xl bg-slate-50 p-4 border border-slate-200 text-center dark:bg-slate-800/50 dark:border-slate-700">
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Defense Readiness Score</span>
                <p className="mt-1 text-3xl font-black font-mono tabular-nums text-blue-700 dark:text-blue-400">
                  {lastEval.overallScore}%
                </p>
              </div>

              <div className="space-y-2.5">
                {[
                  { label: 'Technical Accuracy', val: lastEval.dimensions.technicalAccuracy },
                  { label: 'Rubric Compliance', val: lastEval.dimensions.regulatoryCompliance },
                  { label: 'Evidence Grounding', val: lastEval.dimensions.evidenceDepth },
                  { label: 'Delivery Confidence', val: lastEval.dimensions.deliveryConfidence },
                ].map((dim) => (
                  <div key={dim.label} className="space-y-1">
                    <div className="flex justify-between text-xs font-medium">
                      <span className="text-slate-700 dark:text-slate-300">{dim.label}</span>
                      <span className="font-mono tabular-nums font-bold text-slate-900 dark:text-white">{dim.val}%</span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-blue-600 transition-transform duration-300 origin-left"
                        style={{ transform: `scaleX(${Math.max(0, Math.min(1, dim.val / 100))})` }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-800/50 dark:text-slate-300">
                <strong className="block mb-1 text-slate-900 dark:text-white">Evaluator Feedback:</strong>
                {lastEval.feedback}
              </div>

              {lastEval.vulnerabilities.length > 0 && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-200">
                  <strong className="block mb-1">Vulnerabilities Detected:</strong>
                  <ul className="list-disc pl-4 space-y-1">
                    {lastEval.vulnerabilities.map((v, i) => <li key={i}>{v}</li>)}
                  </ul>
                </div>
              )}
            </div>
          ) : (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Submit your first defense response to receive a live 4-dimensional NBA Peer Evaluator scorecard and adaptive follow-up drill.
            </p>
          )}
        </aside>
      </div>
    </div>
  );
};

export default OralDefenseChamber;
