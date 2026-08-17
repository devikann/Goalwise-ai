import React, { useState } from 'react';
import {
  ShieldCheck,
  Laptop,
  Plane,
  Car,
  Home,
  GraduationCap,
  Sparkles,
  Target,
  PlusCircle,
  TrendingUp,
  Clock,
  Trash2,
  Edit2,
  CheckCircle2,
  Pause,
  ArrowUpRight,
  Flame,
} from 'lucide-react';
import { Goal, CurrencyCode } from '../types.ts';
import { formatCurrency, formatDate, formatRelativeTimeline, getCategoryMeta, getPriorityBadge } from '../utils/formatters.ts';

interface GoalCardProps {
  goal: Goal;
  currency: CurrencyCode;
  isNegotiating?: boolean;
  onContribute: (goal: Goal) => void;
  onSimulate: (goal: Goal) => void;
  onEdit: (goal: Goal) => void;
  onDelete: (goalId: string, name: string) => void;
}

export const GoalCard: React.FC<GoalCardProps> = ({
  goal,
  currency,
  isNegotiating = false,
  onContribute,
  onSimulate,
  onEdit,
  onDelete,
}) => {
  const [showConfirmDelete, setShowConfirmDelete] = useState(false);

  const categoryMeta = getCategoryMeta(goal.category);
  const priorityBadge = getPriorityBadge(goal.priority);
  const relativeTimeline = formatRelativeTimeline(goal.target_date);

  const percentage = Math.min(100, Math.round((goal.current_amount / Math.max(1, goal.target_amount)) * 100));
  const isCompleted = goal.status === 'completed' || goal.current_amount >= goal.target_amount;
  const isPaused = goal.status === 'paused';

  const getCategoryIcon = () => {
    switch (goal.category) {
      case 'safety_net':
        return <ShieldCheck className="w-4 h-4 text-emerald-600" />;
      case 'electronics':
        return <Laptop className="w-4 h-4 text-indigo-600" />;
      case 'travel':
        return <Plane className="w-4 h-4 text-amber-600" />;
      case 'vehicle':
        return <Car className="w-4 h-4 text-blue-600" />;
      case 'housing':
        return <Home className="w-4 h-4 text-teal-600" />;
      case 'education':
        return <GraduationCap className="w-4 h-4 text-purple-600" />;
      case 'lifestyle':
        return <Sparkles className="w-4 h-4 text-rose-600" />;
      default:
        return <Target className="w-4 h-4 text-slate-600" />;
    }
  };

  return (
    <div
      id={`goal-card-${goal.id}`}
      className={`group bg-white rounded-2xl border transition-all duration-200 relative overflow-hidden flex flex-col justify-between hover:border-slate-300 hover:shadow-md ${
        isNegotiating
          ? 'border-indigo-400 ring-2 ring-indigo-200 shadow-md'
          : isCompleted
          ? 'border-emerald-200 bg-emerald-50/20 shadow-xs'
          : isPaused
          ? 'border-slate-200 opacity-80 shadow-2xs'
          : 'border-slate-200/90 shadow-2xs'
      }`}
    >
      {/* Top Accent Strip */}
      <div
        className={`h-1.5 w-full ${
          isCompleted
            ? 'bg-emerald-500'
            : isPaused
            ? 'bg-slate-300'
            : goal.priority === 'critical'
            ? 'bg-rose-500'
            : goal.category === 'safety_net'
            ? 'bg-emerald-500'
            : goal.category === 'electronics'
            ? 'bg-indigo-500'
            : goal.category === 'travel'
            ? 'bg-amber-500'
            : 'bg-teal-500'
        }`}
      />

      <div className="p-5 flex-1 flex flex-col justify-between">
        {/* Header Badges */}
        <div>
          <div className="flex items-start justify-between gap-2 mb-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-slate-50 text-slate-700 border border-slate-200/80">
                {getCategoryIcon()}
                {categoryMeta.label}
              </span>
              <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider border ${
                goal.priority === 'critical'
                  ? 'bg-rose-50 text-rose-700 border-rose-200'
                  : goal.priority === 'high'
                  ? 'bg-amber-50 text-amber-700 border-amber-200'
                  : 'bg-slate-50 text-slate-600 border-slate-200'
              }`}>
                {priorityBadge.label}
              </span>
            </div>

            {/* Status Badges */}
            {isCompleted ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-bold">
                <CheckCircle2 className="w-3.5 h-3.5" /> Achieved
              </span>
            ) : isPaused ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200 text-xs font-medium">
                <Pause className="w-3.5 h-3.5" /> Paused
              </span>
            ) : isNegotiating ? (
              <span className="px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 text-xs font-bold animate-pulse">
                In Plan
              </span>
            ) : null}
          </div>

          {/* Goal Title */}
          <h3 className="font-display font-bold text-lg text-slate-900 line-clamp-1 mb-1 tracking-tight" title={goal.name}>
            {goal.name}
          </h3>

          {/* Optional notes */}
          {goal.notes && (
            <p className="text-xs text-slate-500 line-clamp-1 mb-3">{goal.notes}</p>
          )}

          {/* Saved vs Target Amounts */}
          <div className="flex items-baseline justify-between mt-3 mb-2">
            <div>
              <span className="text-[10px] text-slate-500 font-semibold uppercase tracking-wider block">Saved</span>
              <span className="font-display text-2xl font-extrabold text-slate-900 tracking-tight">
                {formatCurrency(goal.current_amount, currency)}
              </span>
            </div>
            <div className="text-right">
              <span className="text-[10px] text-slate-500 font-semibold uppercase tracking-wider block">Target</span>
              <span className="text-sm font-bold text-slate-700">
                {formatCurrency(goal.target_amount, currency)}
              </span>
            </div>
          </div>

          {/* Progress Bar */}
          <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden mb-2">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                isCompleted
                  ? 'bg-emerald-500'
                  : isPaused
                  ? 'bg-slate-400'
                  : percentage > 75
                  ? 'bg-emerald-600'
                  : percentage > 40
                  ? 'bg-teal-600'
                  : 'bg-indigo-600'
              }`}
              style={{ width: `${percentage}%` }}
            />
          </div>
          <div className="flex justify-between items-center text-xs text-slate-500 mb-4">
            <span className="font-bold text-emerald-700">{percentage}% funded</span>
            <span>{formatCurrency(Math.max(0, goal.target_amount - goal.current_amount), currency)} remaining</span>
          </div>

          {/* Key Metrics Block (Monthly Required & Deadline) */}
          <div className="grid grid-cols-2 gap-2 p-3 bg-slate-50 rounded-xl border border-slate-200/80 mb-4">
            <div>
              <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider block">
                Monthly Target
              </span>
              <span className={`text-xs sm:text-sm font-bold ${isPaused ? 'text-slate-400' : 'text-slate-900'}`}>
                {isCompleted ? 'Achieved' : isPaused ? 'Paused' : `${formatCurrency(goal.monthly_required, currency)}/mo`}
              </span>
            </div>

            <div>
              <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-1">
                <Clock className="w-3 h-3 text-slate-400" /> Deadline
              </span>
              <span className={`text-xs sm:text-sm font-bold ${relativeTimeline.isPast ? 'text-rose-600' : 'text-slate-800'}`}>
                {formatDate(goal.target_date)}
              </span>
              <span className="text-[10px] text-slate-500 block">{relativeTimeline.text}</span>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            {/* Quick Log Contribution */}
            <button
              onClick={() => onContribute(goal)}
              disabled={isCompleted}
              className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs transition-all flex items-center gap-1.5 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer active:scale-95 shadow-2xs"
              title="Log Savings Contribution"
            >
              <PlusCircle className="w-3.5 h-3.5" />
              <span>Save</span>
            </button>

            {/* What-If Simulator */}
            <button
              onClick={() => onSimulate(goal)}
              className="px-3 py-1.5 rounded-xl bg-slate-50 hover:bg-slate-100 text-slate-700 font-semibold text-xs border border-slate-200 transition-all flex items-center gap-1.5 cursor-pointer active:scale-95 shadow-2xs"
              title="What-If Scenario Simulation"
            >
              <TrendingUp className="w-3.5 h-3.5 text-indigo-600" />
              <span>What-If</span>
            </button>
          </div>

          {/* Edit / Delete */}
          <div className="flex items-center gap-1">
            <button
              onClick={() => onEdit(goal)}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
              title="Edit Goal"
            >
              <Edit2 className="w-3.5 h-3.5" />
            </button>

            {showConfirmDelete ? (
              <div className="flex items-center gap-1 bg-rose-50 border border-rose-200 rounded-lg p-1">
                <button
                  onClick={() => onDelete(goal.id, goal.name)}
                  className="text-[10px] font-bold text-white px-2 py-0.5 bg-rose-600 hover:bg-rose-700 rounded-md cursor-pointer transition-colors"
                >
                  Confirm
                </button>
                <button
                  onClick={() => setShowConfirmDelete(false)}
                  className="text-[10px] text-slate-500 hover:text-slate-800 px-1 cursor-pointer"
                >
                  ✕
                </button>
              </div>
            ) : (
              <button
                onClick={() => setShowConfirmDelete(true)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                title="Delete Goal"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

