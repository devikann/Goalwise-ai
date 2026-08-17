import React, { useState } from 'react';
import { X, PlusCircle, CheckCircle2 } from 'lucide-react';
import confetti from 'canvas-confetti';
import { Goal, CurrencyCode } from '../types.ts';
import { formatCurrency } from '../utils/formatters.ts';

interface ContributeModalProps {
  goal: Goal | null;
  currency: CurrencyCode;
  onClose: () => void;
  onSaveContribution: (goalId: string, amount: number, note?: string) => Promise<void>;
}

export const ContributeModal: React.FC<ContributeModalProps> = ({
  goal,
  currency,
  onClose,
  onSaveContribution,
}) => {
  if (!goal) return null;

  const [amount, setAmount] = useState<string>(goal.monthly_required > 0 ? goal.monthly_required.toString() : '5000');
  const [note, setNote] = useState<string>('Monthly savings deposit');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const numAmount = Number(amount) || 0;
  const newBalance = goal.current_amount + numAmount;
  const newProgress = Math.min(100, Math.round((newBalance / Math.max(1, goal.target_amount)) * 100));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (numAmount <= 0 || isSubmitting) return;

    setIsSubmitting(true);
    try {
      await onSaveContribution(goal.id, numAmount, note);

      // Celebrate milestones
      if (newProgress >= 100 || newProgress % 25 === 0) {
        confetti({
          particleCount: 70,
          spread: 60,
          origin: { y: 0.6 },
        });
      }
      onClose();
    } catch (err) {
      console.error(err);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/40 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-slate-200/90 relative overflow-hidden">
        {/* Header */}
        <div className="flex items-start justify-between pb-4 border-b border-slate-200">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-200 flex items-center justify-center">
              <PlusCircle className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-slate-900">Log Savings Deposit</h2>
              <p className="text-xs text-slate-500 truncate max-w-[220px]">
                Adding to: <span className="font-semibold text-slate-900">{goal.name}</span>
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

        {/* Form */}
        <form onSubmit={handleSubmit} className="py-4 space-y-4">
          {/* Current vs Projected preview */}
          <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between text-xs">
            <div>
              <span className="text-slate-500 block text-[11px] font-medium">Current Balance</span>
              <span className="font-bold text-slate-900 text-sm">{formatCurrency(goal.current_amount, currency)}</span>
            </div>
            <div className="text-right">
              <span className="text-slate-500 block text-[11px] font-medium">Projected Balance</span>
              <span className="font-bold text-emerald-700 text-sm">
                {formatCurrency(newBalance, currency)} ({newProgress}%)
              </span>
            </div>
          </div>

          {/* Amount input */}
          <div>
            <label className="text-xs font-semibold text-slate-700 block mb-1.5">
              Contribution Amount ({currency})
            </label>
            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 font-semibold text-sm">
                ₹
              </span>
              <input
                type="number"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                min="100"
                step="500"
                required
                className="w-full pl-8 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white text-base transition-all"
                placeholder="5000"
                autoFocus
              />
            </div>

            {/* Quick amount chips */}
            <div className="flex items-center gap-2 mt-2.5 flex-wrap">
              {[2000, 5000, 8000, 10000].map((val) => (
                <button
                  type="button"
                  key={val}
                  onClick={() => setAmount(val.toString())}
                  className="px-2.5 py-1 text-xs bg-slate-100 hover:bg-emerald-50 hover:text-emerald-700 hover:border-emerald-200 rounded-lg text-slate-700 font-medium transition-colors border border-slate-200 cursor-pointer"
                >
                  +₹{val.toLocaleString()}
                </button>
              ))}
            </div>
          </div>

          {/* Note Input */}
          <div>
            <label className="text-xs font-semibold text-slate-700 block mb-1">
              Deposit Note / Source
            </label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white"
              placeholder="e.g. Monthly savings deposit, salary bonus"
            />
          </div>

          {/* Submit */}
          <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={numAmount <= 0 || isSubmitting}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-semibold shadow-2xs transition-all flex items-center gap-1.5 cursor-pointer active:scale-95"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{isSubmitting ? 'Recording...' : `Log ${formatCurrency(numAmount, currency)}`}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
