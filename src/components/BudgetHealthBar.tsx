import React, { useState } from 'react';
import { ShieldCheck, AlertTriangle, TrendingUp, Wallet, CheckCircle2, Edit2, Check, ArrowUpRight, Flame, Target, Sparkles } from 'lucide-react';
import { FinancialSummary, CurrencyCode } from '../types.ts';
import { formatCurrency } from '../utils/formatters.ts';

interface BudgetHealthBarProps {
  summary: FinancialSummary;
  currency: CurrencyCode;
  onUpdateBudget: (newBudget: number) => void;
  onTriggerNegotiation: () => void;
}

export const BudgetHealthBar: React.FC<BudgetHealthBarProps> = ({
  summary,
  currency,
  onUpdateBudget,
  onTriggerNegotiation,
}) => {
  const [isEditingBudget, setIsEditingBudget] = useState(false);
  const [budgetValue, setBudgetValue] = useState(summary.monthly_budget.toString());

  // Keep internal input value in sync when summary changes from chat or props
  React.useEffect(() => {
    setBudgetValue(summary.monthly_budget.toString());
  }, [summary.monthly_budget]);

  const isOverBudget = summary.total_monthly_required > summary.monthly_budget;
  const deficit = Math.max(0, summary.total_monthly_required - summary.monthly_budget);
  const surplus = Math.max(0, summary.monthly_budget - summary.total_monthly_required);
  const overallProgress = summary.total_target > 0 ? Math.min(100, Math.round((summary.total_saved / summary.total_target) * 100)) : 0;

  const handleSaveBudget = () => {
    const val = Number(budgetValue);
    if (!isNaN(val) && val > 0) {
      onUpdateBudget(val);
      setIsEditingBudget(false);
    }
  };

  const getScoreColor = (score: number) => {
    if (score >= 80) return { text: 'text-emerald-700', bg: 'bg-emerald-50', border: 'border-emerald-200' };
    if (score >= 65) return { text: 'text-teal-700', bg: 'bg-teal-50', border: 'border-teal-200' };
    if (score >= 45) return { text: 'text-amber-700', bg: 'bg-amber-50', border: 'border-amber-200' };
    return { text: 'text-rose-700', bg: 'bg-rose-50', border: 'border-rose-200' };
  };

  const scoreTheme = getScoreColor(summary.health.score);

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
      {/* KPI Card 1: Total Saved & Overall Progress */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-2xs flex flex-col justify-between hover:border-slate-300 transition-all">
        <div>
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
              <Target className="w-4 h-4 text-emerald-600" />
              Total Saved
            </span>
            <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
              {overallProgress}% funded
            </span>
          </div>

          <div className="mb-2">
            <span className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight block">
              {formatCurrency(summary.total_saved, currency)}
            </span>
            <span className="text-xs text-slate-500 font-medium">
              Target: {formatCurrency(summary.total_target, currency)}
            </span>
          </div>
        </div>

        {/* Crisp Progress Bar */}
        <div className="mt-3 pt-3 border-t border-slate-100">
          <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden mb-1.5">
            <div
              className="bg-emerald-600 h-full rounded-full transition-all duration-500"
              style={{ width: `${overallProgress}%` }}
            />
          </div>
          <div className="flex justify-between items-center text-[11px] text-slate-500">
            <span>Progress across all goals</span>
            <span className="font-medium text-slate-700">{formatCurrency(Math.max(0, summary.total_target - summary.total_saved), currency)} left</span>
          </div>
        </div>
      </div>

      {/* KPI Card 2: Active Goals Count */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-2xs flex flex-col justify-between hover:border-slate-300 transition-all">
        <div>
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
              <TrendingUp className="w-4 h-4 text-indigo-600" />
              Active Goals
            </span>
            {summary.completed_goals_count > 0 && (
              <span className="text-xs font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200 flex items-center gap-1">
                <Flame className="w-3 h-3 text-amber-600 fill-amber-600" />
                {summary.completed_goals_count} Achieved
              </span>
            )}
          </div>

          <div className="mb-2">
            <span className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight block">
              {summary.active_goals_count}
            </span>
            <span className="text-xs text-slate-500 font-medium">
              In active monthly savings plans
            </span>
          </div>
        </div>

        <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
            Deterministic timeline
          </span>
          <span className="font-semibold text-slate-700">100% on track</span>
        </div>
      </div>

      {/* KPI Card 3: Monthly Required vs Budget Limit */}
      <div className={`bg-white p-5 rounded-2xl border transition-all shadow-2xs flex flex-col justify-between ${
        isOverBudget ? 'border-rose-200 ring-1 ring-rose-300/40' : 'border-slate-200/90 hover:border-slate-300'
      }`}>
        <div>
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
              <Wallet className="w-4 h-4 text-slate-700" />
              Monthly Demand
            </span>

            {isEditingBudget ? (
              <button
                onClick={handleSaveBudget}
                className="text-[11px] font-bold text-emerald-700 hover:text-emerald-800 flex items-center gap-1 bg-emerald-50 px-2 py-0.5 rounded-lg border border-emerald-200"
              >
                <Check className="w-3 h-3" /> Save
              </button>
            ) : (
              <button
                onClick={() => {
                  setBudgetValue(summary.monthly_budget.toString());
                  setIsEditingBudget(true);
                }}
                className="text-[11px] font-medium text-slate-500 hover:text-slate-900 flex items-center gap-1 hover:bg-slate-50 px-1.5 py-0.5 rounded-lg transition-colors cursor-pointer"
                title="Edit monthly budget capacity"
              >
                <Edit2 className="w-3 h-3" /> Edit
              </button>
            )}
          </div>

          <div className="flex items-baseline justify-between mb-2">
            <div>
              <span className={`font-display text-2xl font-extrabold tracking-tight ${isOverBudget ? 'text-rose-600' : 'text-slate-900'}`}>
                {formatCurrency(summary.total_monthly_required, currency)}
              </span>
              <span className="text-xs text-slate-500 block">Required / month</span>
            </div>

            <div className="text-right">
              {isEditingBudget ? (
                <input
                  type="number"
                  value={budgetValue}
                  onChange={(e) => setBudgetValue(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleSaveBudget()}
                  className="w-24 px-2 py-1 text-xs font-bold bg-white border border-emerald-500 text-slate-900 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 text-right"
                  autoFocus
                />
              ) : (
                <span className="font-display text-lg font-bold text-slate-700">
                  {formatCurrency(summary.monthly_budget, currency)}
                </span>
              )}
              <span className="text-xs text-slate-500 block">Monthly budget</span>
            </div>
          </div>
        </div>

        {/* Status indicator / Negotiation trigger */}
        <div className="mt-3 pt-3 border-t border-slate-100">
          {isOverBudget ? (
            <div className="flex items-center justify-between gap-1">
              <span className="text-xs font-bold text-rose-600 flex items-center gap-1 truncate">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                Deficit: {formatCurrency(deficit, currency)}/mo
              </span>
              <button
                id="btn-trigger-negotiate-bar"
                onClick={onTriggerNegotiation}
                className="text-[11px] font-bold text-white bg-rose-600 hover:bg-rose-700 px-2.5 py-1 rounded-lg transition-all active:scale-95 flex items-center gap-0.5 shrink-0 shadow-xs cursor-pointer"
              >
                <span>Negotiate</span>
                <ArrowUpRight className="w-3 h-3" />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-1.5 text-xs font-medium text-emerald-700">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span>Balanced ({formatCurrency(surplus, currency)} surplus)</span>
            </div>
          )}
        </div>
      </div>

      {/* KPI Card 4: Money Health Index */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-2xs flex flex-col justify-between hover:border-slate-300 transition-all">
        <div>
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              Money Health
            </span>
            <span className={`text-xs font-bold px-2 py-0.5 rounded-full border ${scoreTheme.bg} ${scoreTheme.text} ${scoreTheme.border}`}>
              {summary.health.label}
            </span>
          </div>

          <div className="flex items-baseline gap-2 mb-2">
            <span className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              {summary.health.score}
            </span>
            <span className="text-xs text-slate-400 font-medium">/ 100</span>
          </div>
        </div>

        <div className="mt-3 pt-3 border-t border-slate-100">
          <p className="text-xs text-slate-600 leading-snug line-clamp-1">
            {summary.health.emergency_fund_status === 'Healthy'
              ? '🛡️ Emergency cushion solid'
              : summary.health.emergency_fund_status === 'Building'
              ? '🌱 Emergency cushion growing'
              : '⚠️ Safety buffer needed'}
          </p>
        </div>
      </div>
    </div>
  );
};

