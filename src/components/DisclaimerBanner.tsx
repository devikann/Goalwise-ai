import React from 'react';
import { ShieldCheck, Info, Compass, CheckCircle2, Lock } from 'lucide-react';

export const DisclaimerBanner: React.FC = () => {
  return (
    <footer className="mt-14 border-t border-slate-200 bg-white text-slate-500">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Top Footer Grid */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 pb-6 border-b border-slate-200">
          {/* Brand Col */}
          <div className="space-y-2">
            <div className="flex items-center gap-2.5">
              <div className="relative w-7 h-7 rounded-lg bg-slate-900 flex items-center justify-center text-white border border-slate-800">
                <Compass className="w-4 h-4 text-emerald-400 stroke-[2.2]" />
                <div className="absolute top-0.5 right-0.5 w-1.5 h-1.5 rounded-full bg-emerald-400" />
              </div>
              <div className="flex items-center gap-1">
                <span className="font-display font-black text-base text-slate-900 tracking-tight">
                  Goal<span className="text-emerald-600">Wise</span>
                </span>
                <span className="text-[9px] font-bold uppercase px-1 py-0.2 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                  AI
                </span>
              </div>
            </div>
            <p className="text-xs text-slate-500 leading-relaxed">
              Conversational financial goal planning with multi-turn trade-off negotiation.
            </p>
            <div className="flex items-center gap-1.5 text-xs text-emerald-700 font-medium">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
              <span>Calculated from your financial data</span>
            </div>
          </div>

          {/* Engine Highlights */}
          <div className="space-y-2">
            <h4 className="text-xs font-semibold text-slate-900">
              Key Capabilities
            </h4>
            <ul className="space-y-1 text-xs text-slate-500">
              <li className="flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                <span>Deterministic Calculation Core</span>
              </li>
              <li className="flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-indigo-500" />
                <span>Multi-Turn Goal Trade-off Planning</span>
              </li>
              <li className="flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-teal-500" />
                <span>What-If Trajectory Simulation</span>
              </li>
            </ul>
          </div>

          {/* Standards & Security */}
          <div className="space-y-2">
            <h4 className="text-xs font-semibold text-slate-900">
              Privacy & Safeguards
            </h4>
            <ul className="space-y-1 text-xs text-slate-500">
              <li className="flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-slate-400" />
                <span>Zero Bank Account Access</span>
              </li>
              <li className="flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-slate-400" />
                <span>User-Confirmed Deletions</span>
              </li>
              <li className="flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-slate-400" />
                <span>Mathematical Arithmetic Validation</span>
              </li>
            </ul>
          </div>

          {/* Operational Status */}
          <div className="space-y-2">
            <h4 className="text-xs font-semibold text-slate-900">
              Platform Status
            </h4>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-600 font-medium">Financial Engine</span>
                <span className="text-emerald-700 font-semibold flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span> Active
                </span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-600 font-medium">Voice Interaction</span>
                <span className="text-emerald-700 font-semibold flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span> Ready
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Disclaimer Banner Box */}
        <div className="my-5 p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600 leading-relaxed flex items-start gap-2.5">
          <Info className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
          <div>
            <span className="font-semibold text-slate-900">Planning Notice: </span>
            GoalWise provides budgeting projections, goal planning, and trade-off simulations for personal exploration. Timelines and monthly savings targets are calculated deterministically based on user-entered parameters.
          </div>
        </div>

        {/* Copyright */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-400">
          <span>© {new Date().getFullYear()} GoalWise. All rights reserved.</span>
          <span>Designed for intelligent financial goal planning.</span>
        </div>
      </div>
    </footer>
  );
};

