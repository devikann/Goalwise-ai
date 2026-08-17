import React from 'react';
import { ShieldCheck, Clock, PauseCircle, CheckCircle, ArrowRight, AlertCircle, Sparkles, Sliders, X } from 'lucide-react';
import { NegotiationProposal, CurrencyCode } from '../types.ts';
import { formatCurrency, formatDate } from '../utils/formatters.ts';

interface GoalNegotiationViewProps {
  proposal: NegotiationProposal | null;
  currency: CurrencyCode;
  onApplyPlan: () => void;
  onPushback: (constraintText: string) => void;
  onDismiss: () => void;
}

export const GoalNegotiationView: React.FC<GoalNegotiationViewProps> = ({
  proposal,
  currency,
  onApplyPlan,
  onPushback,
  onDismiss,
}) => {
  if (!proposal || proposal.status === 'accepted' || proposal.deficit <= 0) {
    return null;
  }

  return (
    <div className="bg-white rounded-2xl border-2 border-amber-200/90 p-6 shadow-sm mb-6 relative overflow-hidden animate-in fade-in slide-in-from-top-2 duration-200">
      {/* Top Banner Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center shrink-0">
            <Sliders className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-display text-base font-bold text-slate-900">
                Goal Negotiation Plan
              </h3>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-amber-50 text-amber-700 border border-amber-200">
                Action Required
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Reconciling {formatCurrency(proposal.deficit, currency)}/mo shortfall across active goals
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={onDismiss}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
            title="Dismiss view"
          >
            <X className="w-4 h-4" />
          </button>
          <button
            id="btn-apply-negotiation"
            onClick={onApplyPlan}
            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs shadow-xs transition-all flex items-center gap-1.5 active:scale-95 cursor-pointer"
          >
            <CheckCircle className="w-4 h-4" />
            <span>Accept & Apply Plan</span>
          </button>
        </div>
      </div>

      {/* AI Recommendation Summary */}
      <div className="my-4 p-3.5 rounded-xl bg-amber-50/60 border border-amber-200/80 text-xs text-slate-800 flex items-start gap-2.5">
        <Sparkles className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
        <p className="leading-relaxed font-medium">{proposal.recommendation_summary}</p>
      </div>

      {/* 3-Column Structured Trade-Off Matrix */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 my-4">
        {/* Tier 1: Protected Goals */}
        <div className="bg-slate-50/60 border border-emerald-200 rounded-xl p-4 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold text-emerald-700 uppercase tracking-wider flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                Tier 1: Protected
              </span>
              <span className="text-[10px] px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 font-bold border border-emerald-200">
                100% On Time
              </span>
            </div>
            <p className="text-[11px] text-slate-500 mb-3">
              Essential safety net and locked commitments preserved without reduction.
            </p>

            <div className="space-y-2">
              {proposal.protected_goals.length === 0 ? (
                <p className="text-xs text-slate-400 italic p-2 bg-white rounded-lg border border-slate-200">No protected goals.</p>
              ) : (
                proposal.protected_goals.map((g) => (
                  <div key={g.goal_id} className="p-3 rounded-lg bg-white border border-emerald-200 shadow-2xs">
                    <div className="flex justify-between items-baseline mb-1">
                      <span className="text-xs font-bold text-slate-900 truncate max-w-[140px]">{g.name}</span>
                      <span className="text-xs font-bold text-emerald-700">
                        {formatCurrency(g.monthly_allocation, currency)}/mo
                      </span>
                    </div>
                    <p className="text-[10px] text-slate-600 leading-relaxed">{g.reasoning}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Tier 2: Extended Goals */}
        <div className="bg-slate-50/60 border border-amber-200 rounded-xl p-4 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold text-amber-700 uppercase tracking-wider flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-amber-600" />
                Tier 2: Extended
              </span>
              <span className="text-[10px] px-2 py-0.5 rounded-md bg-amber-50 text-amber-700 font-bold border border-amber-200">
                Shifted Timeline
              </span>
            </div>
            <p className="text-[11px] text-slate-500 mb-3">
              Monthly savings scaled down to fit budget, extending target date safely.
            </p>

            <div className="space-y-2">
              {proposal.reduced_goals.length === 0 ? (
                <p className="text-xs text-slate-400 italic p-2 bg-white rounded-lg border border-slate-200">No extended goals.</p>
              ) : (
                proposal.reduced_goals.map((g) => (
                  <div key={g.goal_id} className="p-3 rounded-lg bg-white border border-amber-200 shadow-2xs">
                    <div className="flex justify-between items-baseline mb-1">
                      <span className="text-xs font-bold text-slate-900 truncate max-w-[130px]">{g.name}</span>
                      <div className="text-right">
                        <span className="text-[10px] text-slate-400 line-through mr-1">
                          {formatCurrency(g.old_monthly_required, currency)}
                        </span>
                        <span className="text-xs font-bold text-amber-700">
                          {formatCurrency(g.new_monthly_allocation, currency)}/mo
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 text-[10px] text-slate-600 mb-1 font-medium">
                      <span>{formatDate(g.old_target_date)}</span>
                      <ArrowRight className="w-2.5 h-2.5 text-amber-600" />
                      <span className="font-bold text-slate-900">{formatDate(g.new_target_date)}</span>
                      <span className="text-amber-700 font-bold">(+{g.months_extended} mo)</span>
                    </div>
                    <p className="text-[10px] text-slate-600 leading-relaxed">{g.reasoning}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Tier 3: Paused Goals */}
        <div className="bg-slate-50/60 border border-slate-200 rounded-xl p-4 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                <PauseCircle className="w-4 h-4 text-slate-500" />
                Tier 3: Paused
              </span>
              <span className="text-[10px] px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 font-bold border border-slate-200">
                0/mo Allocation
              </span>
            </div>
            <p className="text-[11px] text-slate-500 mb-3">
              Paused to prevent financial strain; resumes after higher priorities finish.
            </p>

            <div className="space-y-2">
              {proposal.paused_goals.length === 0 ? (
                <p className="text-xs text-slate-400 italic p-2 bg-white rounded-lg border border-slate-200">No paused goals.</p>
              ) : (
                proposal.paused_goals.map((g) => (
                  <div key={g.goal_id} className="p-3 rounded-lg bg-white border border-slate-200 shadow-2xs">
                    <div className="flex justify-between items-baseline mb-1">
                      <span className="text-xs font-bold text-slate-900 truncate max-w-[140px]">{g.name}</span>
                      <span className="text-xs font-semibold text-slate-400 line-through">
                        {formatCurrency(g.old_monthly_required, currency)}/mo
                      </span>
                    </div>
                    <p className="text-[10px] text-slate-600 leading-relaxed">{g.reasoning}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Pushback Suggestions */}
      <div className="mt-4 pt-3 border-t border-slate-200 flex flex-wrap items-center gap-2">
        <span className="text-xs font-semibold text-slate-600 flex items-center gap-1">
          <AlertCircle className="w-3.5 h-3.5 text-amber-600" />
          Test Agent Pushback:
        </span>
        <button
          onClick={() => onPushback('Actually the trip is a wedding, it cannot move')}
          className="px-2.5 py-1 rounded-lg bg-slate-50 hover:bg-emerald-50 hover:text-emerald-700 hover:border-emerald-200 text-xs text-slate-700 border border-slate-200 transition-all cursor-pointer shadow-2xs"
        >
          "The trip is a wedding, it cannot move"
        </button>
        <button
          onClick={() => onPushback('Protect the laptop and pause the emergency fund instead')}
          className="px-2.5 py-1 rounded-lg bg-slate-50 hover:bg-emerald-50 hover:text-emerald-700 hover:border-emerald-200 text-xs text-slate-700 border border-slate-200 transition-all cursor-pointer shadow-2xs"
        >
          "Prioritize laptop over emergency fund"
        </button>
      </div>
    </div>
  );
};

