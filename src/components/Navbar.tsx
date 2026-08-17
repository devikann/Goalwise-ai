import React, { useState } from 'react';
import {
  Compass,
  Target,
  RefreshCw,
  Volume2,
  VolumeX,
  PlayCircle,
  Plus,
  LayoutDashboard,
  Bot,
  TrendingUp,
  ShieldCheck,
  ChevronDown,
  Activity,
  Cloud,
  CloudCheck,
  User as UserIcon,
  LogOut,
  LogIn,
} from 'lucide-react';
import { CurrencyCode } from '../types.ts';
import { User } from 'firebase/auth';

export type NavTab = 'overview' | 'goals' | 'scenarios' | 'health' | 'advisor';

interface NavbarProps {
  currentTab: NavTab;
  onTabChange: (tab: NavTab) => void;
  currency: CurrencyCode;
  onCurrencyChange: (c: CurrencyCode) => void;
  isVoiceMuted: boolean;
  onToggleVoiceMute: () => void;
  onOpenDemoScript: () => void;
  onResetData: (mode: 'seed' | 'clean') => void;
  onOpenNewGoalModal: () => void;
  user: User | null;
  onLogin: () => void;
  onLogout: () => void;
  isSyncing?: boolean;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentTab,
  onTabChange,
  currency,
  onCurrencyChange,
  isVoiceMuted,
  onToggleVoiceMute,
  onOpenDemoScript,
  onResetData,
  onOpenNewGoalModal,
  user,
  onLogin,
  onLogout,
  isSyncing,
}) => {
  const [showResetMenu, setShowResetMenu] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200/80 transition-all shadow-xs">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        {/* Brand Logo & Name */}
        <div className="flex items-center gap-7">
          <button
            onClick={() => onTabChange('overview')}
            className="flex items-center gap-2.5 group text-left cursor-pointer focus:outline-none"
          >
            {/* Distinctive GoalWise Financial Mark */}
            <div className="relative w-9 h-9 rounded-xl bg-slate-900 flex items-center justify-center shadow-sm border border-slate-800 transition-all group-hover:border-emerald-500/50 group-hover:shadow-md">
              <div className="absolute inset-0 bg-gradient-to-br from-emerald-500/20 to-transparent rounded-xl pointer-events-none" />
              <Compass className="w-5 h-5 text-emerald-400 stroke-[2.2] transition-transform group-hover:rotate-12 duration-300" />
              <div className="absolute top-1 right-1 w-2 h-2 rounded-full bg-emerald-400 ring-2 ring-slate-900" />
            </div>
            <div className="flex flex-col">
              <div className="flex items-center gap-1.5 leading-none">
                <span className="font-display font-black text-lg text-slate-900 tracking-tight">
                  Goal<span className="text-emerald-600">Wise</span>
                </span>
                <span className="text-[10px] font-extrabold uppercase px-1.5 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200/90 tracking-wide">
                  AI
                </span>
              </div>
              <span className="text-[10px] text-slate-400 font-medium tracking-wide mt-0.5 hidden sm:block">
                Financial Planning Intelligence
              </span>
            </div>
          </button>

          {/* Desktop Navigation Links */}
          <nav className="hidden md:flex items-center gap-1">
            <button
              onClick={() => onTabChange('overview')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer ${
                currentTab === 'overview'
                  ? 'bg-slate-100 text-slate-900 font-bold'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
              }`}
            >
              <LayoutDashboard className="w-3.5 h-3.5" />
              <span>Dashboard</span>
            </button>

            <button
              onClick={() => onTabChange('goals')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer ${
                currentTab === 'goals'
                  ? 'bg-slate-100 text-slate-900 font-bold'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
              }`}
            >
              <Target className="w-3.5 h-3.5" />
              <span>Goals</span>
            </button>

            <button
              onClick={() => onTabChange('scenarios')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer ${
                currentTab === 'scenarios'
                  ? 'bg-slate-100 text-slate-900 font-bold'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
              }`}
            >
              <TrendingUp className="w-3.5 h-3.5" />
              <span>What-If Simulator</span>
            </button>

            <button
              onClick={() => onTabChange('health')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer ${
                currentTab === 'health'
                  ? 'bg-slate-100 text-slate-900 font-bold'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Money Health</span>
            </button>

            <button
              onClick={() => onTabChange('advisor')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer ${
                currentTab === 'advisor'
                  ? 'bg-emerald-50 text-emerald-700 font-bold border border-emerald-200/80'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
              }`}
            >
              <Bot className="w-3.5 h-3.5 text-emerald-600" />
              <span>AI Advisor</span>
            </button>
          </nav>
        </div>

        {/* Right Action Controls */}
        <div className="flex items-center gap-2 sm:gap-2.5">
          {/* Quick Demo Script Button */}
          <button
            id="btn-demo-script"
            onClick={onOpenDemoScript}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-xl text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 transition-all cursor-pointer shadow-2xs"
            title="Tech Screen 6-Step Rehearsal Script"
          >
            <PlayCircle className="w-3.5 h-3.5 text-indigo-600" />
            <span className="hidden sm:inline">Demo Script</span>
          </button>

          {/* Voice Mute Toggle */}
          <button
            id="btn-voice-mute"
            onClick={onToggleVoiceMute}
            className={`p-2 rounded-xl border text-xs font-medium transition-all cursor-pointer shadow-2xs ${
              isVoiceMuted
                ? 'bg-slate-50 text-slate-400 border-slate-200 hover:bg-slate-100 hover:text-slate-600'
                : 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
            }`}
            title={isVoiceMuted ? 'Agent voice muted (Click to enable voice output)' : 'Agent voice active (Click to mute)'}
          >
            {isVoiceMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4 text-emerald-600" />}
          </button>

          {/* Currency Switcher */}
          <div className="relative inline-block">
            <select
              id="select-currency"
              value={currency}
              onChange={(e) => onCurrencyChange(e.target.value as CurrencyCode)}
              className="px-2.5 py-1.5 text-xs font-medium bg-slate-50 border border-slate-200 text-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer hover:bg-slate-100 transition-colors shadow-2xs"
            >
              <option value="INR">₹ INR</option>
              <option value="USD">$ USD</option>
              <option value="EUR">€ EUR</option>
              <option value="GBP">£ GBP</option>
            </select>
          </div>

          {/* Reset Options Dropdown */}
          <div className="relative">
            <button
              id="btn-reset-menu"
              onClick={() => setShowResetMenu(!showResetMenu)}
              className="p-2 rounded-xl border border-slate-200 text-slate-500 hover:text-slate-800 hover:bg-slate-50 transition-colors cursor-pointer shadow-2xs"
              title="Reset Options"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
            {showResetMenu && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setShowResetMenu(false)}
                />
                <div className="absolute right-0 mt-2 w-52 bg-white rounded-2xl shadow-lg border border-slate-200 py-1.5 z-50 animate-in fade-in zoom-in-95 duration-150">
                  <button
                    onClick={() => {
                      onResetData('seed');
                      setShowResetMenu(false);
                    }}
                    className="w-full text-left px-4 py-2 text-xs text-slate-700 hover:bg-slate-50 flex items-center justify-between transition-colors cursor-pointer"
                  >
                    <span>Load Demo Goals</span>
                    <span className="text-[10px] text-slate-400 font-mono">Sample</span>
                  </button>
                  <button
                    onClick={() => {
                      onResetData('clean');
                      setShowResetMenu(false);
                    }}
                    className="w-full text-left px-4 py-2 text-xs text-rose-600 hover:bg-rose-50 flex items-center justify-between transition-colors cursor-pointer"
                  >
                    <span>Clear All Goals</span>
                    <span className="text-[10px] text-rose-400 font-mono">Clean</span>
                  </button>
                </div>
              </>
            )}
          </div>

          {/* Firebase Cloud Sync & User Account */}
          {user ? (
            <div className="relative">
              <button
                id="btn-user-profile"
                onClick={() => setShowUserMenu(!showUserMenu)}
                className="flex items-center gap-1.5 p-1 sm:px-2.5 sm:py-1 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 transition-all cursor-pointer shadow-2xs"
                title={`${user.displayName || user.email} (Cloud Sync Active)`}
              >
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName || 'User'}
                    className="w-5 h-5 rounded-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div className="w-5 h-5 rounded-full bg-emerald-600 text-white text-[10px] font-bold flex items-center justify-center">
                    {(user.displayName || user.email || 'U').charAt(0).toUpperCase()}
                  </div>
                )}
                <span className="hidden sm:inline text-xs font-semibold text-slate-700 max-w-[90px] truncate">
                  {user.displayName?.split(' ')[0] || user.email?.split('@')[0]}
                </span>
                <span className="w-2 h-2 rounded-full bg-emerald-500 ring-2 ring-white" title="Connected to Firestore" />
              </button>

              {showUserMenu && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setShowUserMenu(false)} />
                  <div className="absolute right-0 mt-2 w-56 bg-white rounded-2xl shadow-lg border border-slate-200 py-2 z-50 animate-in fade-in zoom-in-95 duration-150">
                    <div className="px-4 py-2 border-b border-slate-100">
                      <p className="text-xs font-bold text-slate-900 truncate">{user.displayName || 'User'}</p>
                      <p className="text-[11px] text-slate-500 truncate">{user.email}</p>
                      <div className="flex items-center gap-1 mt-1 text-[10px] text-emerald-700 font-semibold bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                        <CloudCheck className="w-3 h-3 text-emerald-600" />
                        <span>Cloud Firestore Sync Active</span>
                      </div>
                    </div>
                    <button
                      onClick={() => {
                        onLogout();
                        setShowUserMenu(false);
                      }}
                      className="w-full text-left px-4 py-2 text-xs text-rose-600 hover:bg-rose-50 flex items-center gap-2 transition-colors cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Sign Out</span>
                    </button>
                  </div>
                </>
              )}
            </div>
          ) : (
            <button
              id="btn-google-login"
              onClick={onLogin}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-xl text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 transition-all cursor-pointer shadow-2xs"
              title="Sign in with Google to sync goals to Firestore"
            >
              <LogIn className="w-3.5 h-3.5 text-emerald-600" />
              <span className="hidden sm:inline">Sign In</span>
            </button>
          )}

          {/* Primary CTA: New Goal Button */}
          <button
            id="btn-create-goal-header"
            onClick={onOpenNewGoalModal}
            className="flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white transition-all shadow-sm active:scale-95 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
            <span className="hidden sm:inline">New Goal</span>
          </button>
        </div>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white border-t border-slate-200/90 py-2 px-4 flex items-center justify-around shadow-lg">
        <button
          onClick={() => onTabChange('overview')}
          className={`flex flex-col items-center gap-0.5 text-[10px] font-medium transition-colors ${
            currentTab === 'overview' ? 'text-emerald-600 font-bold' : 'text-slate-500'
          }`}
        >
          <LayoutDashboard className="w-5 h-5" />
          <span>Dashboard</span>
        </button>

        <button
          onClick={() => onTabChange('goals')}
          className={`flex flex-col items-center gap-0.5 text-[10px] font-medium transition-colors ${
            currentTab === 'goals' ? 'text-emerald-600 font-bold' : 'text-slate-500'
          }`}
        >
          <Target className="w-5 h-5" />
          <span>Goals</span>
        </button>

        <button
          onClick={() => onTabChange('scenarios')}
          className={`flex flex-col items-center gap-0.5 text-[10px] font-medium transition-colors ${
            currentTab === 'scenarios' ? 'text-emerald-600 font-bold' : 'text-slate-500'
          }`}
        >
          <TrendingUp className="w-5 h-5" />
          <span>What-If</span>
        </button>

        <button
          onClick={() => onTabChange('health')}
          className={`flex flex-col items-center gap-0.5 text-[10px] font-medium transition-colors ${
            currentTab === 'health' ? 'text-emerald-600 font-bold' : 'text-slate-500'
          }`}
        >
          <ShieldCheck className="w-5 h-5" />
          <span>Health</span>
        </button>

        <button
          onClick={() => onTabChange('advisor')}
          className={`flex flex-col items-center gap-0.5 text-[10px] font-medium transition-colors ${
            currentTab === 'advisor' ? 'text-emerald-600 font-bold' : 'text-slate-500'
          }`}
        >
          <Bot className="w-5 h-5" />
          <span>AI Advisor</span>
        </button>
      </div>
    </header>
  );
};

