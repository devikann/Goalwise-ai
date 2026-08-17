import React, { useState } from 'react';
import { X, Play, BookOpen, Mic } from 'lucide-react';

interface DemoScriptModalProps {
  onClose: () => void;
  onExecutePrompt: (promptText: string) => void;
}

export const DemoScriptModal: React.FC<DemoScriptModalProps> = ({
  onClose,
  onExecutePrompt,
}) => {
  const [activeStep, setActiveStep] = useState(0);

  const steps = [
    {
      title: 'Positioning Statement',
      tag: 'Intro',
      spokenPrompt: null,
      scriptNote:
        'GoalWise is built to demonstrate multi-turn agentic financial reasoning: it doesn\'t just store numbers, it actively resolves goal trade-offs and recalibrates monthly savings plans as constraints change.',
      actionLabel: 'Proceed to Step 1',
    },
    {
      title: 'Step 1: Create Goal by Voice',
      tag: 'Create',
      spokenPrompt: 'I want to save ₹80,000 for a laptop in 8 months',
      scriptNote: 'Extracts goal name, amount, and deadline, then computes the ₹10,000/mo requirement deterministically.',
      actionLabel: 'Run Step 1',
    },
    {
      title: 'Step 2: Reason about Shortfall',
      tag: 'Reason',
      spokenPrompt: 'I can only save ₹5,000 a month, will I make it?',
      scriptNote: 'Detects a ₹5,000/mo budget shortfall and calculates that ₹80k at ₹5k/mo requires 16 months instead of 8.',
      actionLabel: 'Run Step 2',
    },
    {
      title: 'Step 3: Goal Negotiation (Trade-offs)',
      tag: 'Negotiate',
      spokenPrompt: 'I want to save for a laptop, an emergency fund, and a trip, but I only have ₹15,000 a month spare.',
      scriptNote: 'Triggers Goal Negotiation: total required ₹22,000/mo exceeds ₹15,000 budget. Protects emergency fund, scales laptop, and pauses trip.',
      actionLabel: 'Run Step 3 (Negotiate)',
    },
    {
      title: 'Step 4: Pushback in Negotiation',
      tag: 'Multi-Turn',
      spokenPrompt: 'Actually the trip is a wedding, it cannot move.',
      scriptNote: 'Agent incorporates user preference dynamically: locks wedding trip on schedule, shifts laptop out to 11 months, and re-proposes.',
      actionLabel: 'Run Step 4 (Pushback)',
    },
    {
      title: 'Step 5: Track Contribution',
      tag: 'Track',
      spokenPrompt: 'I saved ₹6,000 this month for laptop',
      scriptNote: 'Logs contribution, updates balance with progress feedback, and recalculates remaining monthly requirements.',
      actionLabel: 'Run Step 5 (Track)',
    },
    {
      title: 'Step 6: What-If Scenario Simulation',
      tag: 'What-If',
      spokenPrompt: 'What if I saved ₹2,000 more a month?',
      scriptNote: 'Visualizes the before/after trajectory chart, calculating exact months saved and the revised finish date.',
      actionLabel: 'Run Step 6 (What-If)',
    },
  ];

  const handleRun = (prompt: string | null) => {
    if (prompt) {
      onExecutePrompt(prompt);
      onClose();
    } else {
      setActiveStep((prev) => Math.min(steps.length - 1, prev + 1));
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/40 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="bg-white rounded-2xl max-w-2xl w-full p-6 shadow-xl border border-slate-200/90 relative overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-start justify-between pb-4 border-b border-slate-200">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 border border-indigo-200 flex items-center justify-center">
              <BookOpen className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-slate-900">Interactive Demo Walkthrough</h2>
              <p className="text-xs text-slate-500">
                Step-by-step scenarios demonstrating conversational planning & trade-off negotiation
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Step Progress List */}
        <div className="flex-1 overflow-y-auto py-4 space-y-3">
          {steps.map((step, idx) => (
            <div
              key={idx}
              className={`p-4 rounded-xl border transition-all ${
                activeStep === idx
                  ? 'bg-slate-50 border-emerald-300 ring-2 ring-emerald-500/20 shadow-2xs'
                  : 'bg-white border-slate-200/90 hover:border-slate-300'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-xs font-bold text-slate-900">{step.title}</span>
                    <span className="px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-slate-100 text-slate-700 border border-slate-200">
                      {step.tag}
                    </span>
                  </div>

                  {step.spokenPrompt && (
                    <div className="p-2.5 rounded-lg bg-emerald-50/70 border border-emerald-200 text-xs font-semibold text-emerald-900 my-2 flex items-center gap-2">
                      <Mic className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      <span>"{step.spokenPrompt}"</span>
                    </div>
                  )}

                  <p className="text-xs text-slate-600 leading-relaxed">{step.scriptNote}</p>
                </div>

                <div className="shrink-0 pt-1">
                  <button
                    onClick={() => {
                      setActiveStep(idx);
                      handleRun(step.spokenPrompt);
                    }}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer active:scale-95 ${
                      activeStep === idx
                        ? 'bg-emerald-600 text-white shadow-2xs hover:bg-emerald-700'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200 hover:text-slate-900 border border-slate-200'
                    }`}
                  >
                    <Play className="w-3 h-3 fill-current" />
                    <span>{step.actionLabel}</span>
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Footer */}
        <div className="pt-3 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500">
          <span>Click "Run Step" to send prompt to the AI agent</span>
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};

