import { CurrencyCode, GoalCategory, GoalPriority } from '../types.ts';

export function formatCurrency(amount: number, currency: CurrencyCode = 'INR'): string {
  const rounded = Math.round(amount);
  switch (currency) {
    case 'INR':
      return `₹${rounded.toLocaleString('en-IN')}`;
    case 'USD':
      return `$${rounded.toLocaleString('en-US')}`;
    case 'EUR':
      return `€${rounded.toLocaleString('de-DE')}`;
    case 'GBP':
      return `£${rounded.toLocaleString('en-GB')}`;
    default:
      return `₹${rounded.toLocaleString('en-IN')}`;
  }
}

export function formatDate(dateStr: string): string {
  if (!dateStr) return 'N/A';
  try {
    const d = new Date(dateStr);
    return d.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  } catch {
    return dateStr;
  }
}

export function formatRelativeTimeline(targetDateStr: string): { text: string; isClose: boolean; isPast: boolean } {
  try {
    const now = new Date();
    const target = new Date(targetDateStr);
    const diffDays = Math.round((target.getTime() - now.getTime()) / (1000 * 3600 * 24));

    if (diffDays < 0) {
      return { text: `${Math.abs(diffDays)}d overdue`, isClose: true, isPast: true };
    }
    if (diffDays <= 30) {
      return { text: `${diffDays} days left`, isClose: true, isPast: false };
    }
    const months = (diffDays / 30.4375).toFixed(1);
    return { text: `${months} months`, isClose: false, isPast: false };
  } catch {
    return { text: targetDateStr, isClose: false, isPast: false };
  }
}

export function getCategoryMeta(category: GoalCategory): {
  label: string;
  iconName: string;
  badgeBg: string;
  badgeText: string;
  accentBorder: string;
} {
  switch (category) {
    case 'safety_net':
      return {
        label: 'Safety Net',
        iconName: 'ShieldCheck',
        badgeBg: 'bg-emerald-50 text-emerald-700 border-emerald-200',
        badgeText: 'text-emerald-700',
        accentBorder: 'border-l-emerald-500',
      };
    case 'electronics':
      return {
        label: 'Electronics',
        iconName: 'Laptop',
        badgeBg: 'bg-indigo-50 text-indigo-700 border-indigo-200',
        badgeText: 'text-indigo-700',
        accentBorder: 'border-l-indigo-500',
      };
    case 'travel':
      return {
        label: 'Travel',
        iconName: 'Plane',
        badgeBg: 'bg-amber-50 text-amber-800 border-amber-200',
        badgeText: 'text-amber-800',
        accentBorder: 'border-l-amber-500',
      };
    case 'vehicle':
      return {
        label: 'Vehicle',
        iconName: 'Car',
        badgeBg: 'bg-blue-50 text-blue-700 border-blue-200',
        badgeText: 'text-blue-700',
        accentBorder: 'border-l-blue-500',
      };
    case 'housing':
      return {
        label: 'Housing',
        iconName: 'Home',
        badgeBg: 'bg-teal-50 text-teal-700 border-teal-200',
        badgeText: 'text-teal-700',
        accentBorder: 'border-l-teal-500',
      };
    case 'education':
      return {
        label: 'Education',
        iconName: 'GraduationCap',
        badgeBg: 'bg-purple-50 text-purple-700 border-purple-200',
        badgeText: 'text-purple-700',
        accentBorder: 'border-l-purple-500',
      };
    case 'lifestyle':
      return {
        label: 'Lifestyle',
        iconName: 'Sparkles',
        badgeBg: 'bg-rose-50 text-rose-700 border-rose-200',
        badgeText: 'text-rose-700',
        accentBorder: 'border-l-rose-500',
      };
    default:
      return {
        label: 'General Goal',
        iconName: 'Target',
        badgeBg: 'bg-slate-50 text-slate-700 border-slate-200',
        badgeText: 'text-slate-700',
        accentBorder: 'border-l-slate-400',
      };
  }
}

export function getPriorityBadge(priority: GoalPriority): { label: string; className: string } {
  switch (priority) {
    case 'critical':
      return {
        label: 'Critical (Safety First)',
        className: 'bg-red-50 text-red-700 border-red-200',
      };
    case 'high':
      return {
        label: 'High Priority',
        className: 'bg-amber-50 text-amber-700 border-amber-200',
      };
    case 'medium':
      return {
        label: 'Medium Priority',
        className: 'bg-slate-100 text-slate-700 border-slate-200',
      };
    case 'low':
      return {
        label: 'Discretionary',
        className: 'bg-zinc-100 text-zinc-600 border-zinc-200',
      };
    default:
      return {
        label: priority,
        className: 'bg-slate-100 text-slate-700 border-slate-200',
      };
  }
}
