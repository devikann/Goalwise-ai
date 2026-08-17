import React, { useState, useMemo } from 'react';
import { X, TrendingUp, Sparkles, Sliders } from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { Goal, CurrencyCode } from '../types.ts';
import { formatCurrency, formatDate } from '../utils/formatters.ts';

interface WhatIfSimulatorModalProps {
  goal: Goal | null;
  currency: CurrencyCode;
  onClose: () => void;
}

export const WhatIfSimulatorModal: React.FC<WhatIfSimulatorModalProps> = ({
  goal,
  currency,
  onClose,
}) => {
  if (!goal) return null;

  const [monthlyDelta, setMonthlyDelta] = useState<number>(2000);

  // Deterministic calculation
  const remainingAmount = Math.max(0, goal.target_amount - goal.current_amount);
  const monthsRemaining = Math.max(0.5, goal.months_remaining || 1);
  const currentMonthly = goal.monthly_required || Math.ceil(remainingAmount / monthsRemaining);
  const newMonthly = Math.max(500, currentMonthly + monthlyDelta);

  const newMonthsRequired = Math.max(0.5, Math.ceil(remainingAmount / newMonthly));
  const monthsSaved = Math.round((monthsRemaining - newMonthsRequired) * 10) / 10;

  // Calculate Dates
  const today = new Date();
  const getProjectedDate = (months: number) => {
    const d = new Date(today);
    d.setDate(d.getDate() + Math.round(months * 30.4375));
    return d.toISOString().split('T')[0];
  };

  const currentCompletionDate = goal.target_date || getProjectedDate(monthsRemaining);
  const newCompletionDate = getProjectedDate(newMonthsRequired);

  // Chart Data Generation
  const chartData = useMemo(() => {
    const data: Array<{ month: string; baseline: number; simulated: number; target: number }> = [];
    const maxMonths = Math.min(24, Math.max(Math.ceil(monthsRemaining), Math.ceil(newMonthsRequired), 6));

    for (let i = 0; i <= maxMonths; i++) {
      const d = new Date(today);
      d.setDate(d.getDate() + Math.round(i * 30.4375));
      const monthLabel = d.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });

      const baseVal = Math.min(goal.target_amount, Math.round(goal.current_amount + currentMonthly * i));
      const simVal = Math.min(goal.target_amount, Math.round(goal.current_amount + newMonthly * i));

      data.push({
        month: monthLabel,
        baseline: baseVal,
        simulated: simVal,
        target: goal.target_amount,
      });
    }
    return data;
  }, [goal, currentMonthly, newMonthly, monthsRemaining, newMonthsRequired]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/40 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="bg-white rounded-2xl max-w-2xl w-full p-6 shadow-xl border border-slate-200/90 relative overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-start justify-between pb-4 border-b border-slate-200">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 border border-indigo-200 flex items-center justify-center">
              <TrendingUp className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-slate-900">What-If Savings Simulator</h2>
              <p className="text-xs text-slate-500">
                Simulating trajectory for: <span className="font-semibold text-slate-900">{goal.name}</span>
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

        {/* Content */}
        <div className="flex-1 overflow-y-auto py-4 space-y-4">
          {/* Summary Banner */}
          <div className={`p-4 rounded-xl border ${
            monthsSaved >= 0
              ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
              : 'bg-amber-50/70 border-amber-200 text-amber-900'
          }`}>
            <div className="flex items-center gap-2 mb-1">
              <Sparkles className={`w-4 h-4 ${monthsSaved >= 0 ? 'text-emerald-600' : 'text-amber-600'}`} />
              <span className="font-bold text-sm">
                {monthsSaved > 0
                  ? `Finishes ~${monthsSaved} months early!`
                  : monthsSaved === 0
                  ? 'Completes right on schedule'
                  : `Extended by ~${Math.abs(monthsSaved)} months`}
              </span>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Saving <span className="font-semibold text-slate-900">{monthlyDelta >= 0 ? `+${formatCurrency(monthlyDelta, currency)}` : formatCurrency(monthlyDelta, currency)}/mo</span> adjusts your monthly contribution to <span className="font-bold text-emerald-700">{formatCurrency(newMonthly, currency)}/mo</span>, moving completion from <span className="font-medium text-slate-400 line-through">{formatDate(currentCompletionDate)}</span> to <span className="font-bold text-slate-900">{formatDate(newCompletionDate)}</span>.
            </p>
          </div>

          {/* Interactive Delta Slider */}
          <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                <Sliders className="w-3.5 h-3.5 text-indigo-600" />
                Monthly Savings Adjustment
              </label>
              <span className={`text-sm font-bold ${monthlyDelta >= 0 ? 'text-emerald-700' : 'text-amber-700'}`}>
                {monthlyDelta >= 0 ? `+${formatCurrency(monthlyDelta, currency)}/mo` : `${formatCurrency(monthlyDelta, currency)}/mo`}
              </span>
            </div>

            <input
              type="range"
              min={-Math.min(currentMonthly - 500, 5000)}
              max={15000}
              step={500}
              value={monthlyDelta}
              onChange={(e) => setMonthlyDelta(Number(e.target.value))}
              className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-emerald-600"
            />

            {/* Quick preset chips */}
            <div className="flex items-center gap-2 mt-3 pt-2.5 border-t border-slate-200/80 flex-wrap">
              <span className="text-[11px] font-medium text-slate-500">Presets:</span>
              {[-1000, 1000, 2000, 3000, 5000].map((preset) => (
                <button
                  key={preset}
                  onClick={() => setMonthlyDelta(preset)}
                  className={`px-2.5 py-1 text-xs rounded-lg font-medium transition-all border cursor-pointer ${
                    monthlyDelta === preset
                      ? 'bg-emerald-600 text-white border-emerald-600 shadow-2xs'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  {preset > 0 ? `+₹${preset.toLocaleString()}` : `-₹${Math.abs(preset).toLocaleString()}`}
                </button>
              ))}
            </div>
          </div>

          {/* Recharts Trajectory Visualization */}
          <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
            <h4 className="text-xs font-semibold text-slate-700 mb-3">
              Savings Trajectory vs Target Goal
            </h4>
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorSimulated" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#059669" stopOpacity={0.25} />
                      <stop offset="95%" stopColor="#059669" stopOpacity={0.0} />
                    </linearGradient>
                    <linearGradient id="colorBaseline" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#6366f1" stopOpacity={0.15} />
                      <stop offset="95%" stopColor="#6366f1" stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#64748b' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748b' }} tickFormatter={(val) => `₹${(val / 1000).toFixed(0)}k`} />
                  <Tooltip
                    formatter={(val: any) => formatCurrency(Number(val), currency)}
                    labelStyle={{ fontWeight: 'bold', color: '#0f172a' }}
                    contentStyle={{ borderRadius: '12px', backgroundColor: '#ffffff', border: '1px solid #e2e8f0', color: '#0f172a', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                  />
                  <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '8px' }} />
                  <Area
                    type="monotone"
                    dataKey="simulated"
                    name="Simulated Path"
                    stroke="#059669"
                    strokeWidth={2.5}
                    fillOpacity={1}
                    fill="url(#colorSimulated)"
                  />
                  <Area
                    type="monotone"
                    dataKey="baseline"
                    name="Baseline Path"
                    stroke="#6366f1"
                    strokeWidth={2}
                    strokeDasharray="4 4"
                    fillOpacity={1}
                    fill="url(#colorBaseline)"
                  />
                  <Line
                    type="monotone"
                    dataKey="target"
                    name="Target Goal"
                    stroke="#d97706"
                    strokeWidth={2}
                    dot={false}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="pt-3 border-t border-slate-200 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition-colors cursor-pointer"
          >
            Close Simulator
          </button>
        </div>
      </div>
    </div>
  );
};

