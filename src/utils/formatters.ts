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

const NUMBER_WORDS: Record<string, number> = {
  zero: 0,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  thirteen: 13,
  fourteen: 14,
  fifteen: 15,
  sixteen: 16,
  seventeen: 17,
  eighteen: 18,
  nineteen: 19,
  twenty: 20,
  thirty: 30,
  forty: 40,
  fifty: 50,
  sixty: 60,
  seventy: 70,
  eighty: 80,
  ninety: 90,
};

export function wordsToNumber(text: string): number | null {
  const clean = text
    .toLowerCase()
    .replace(/[,\-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const pointMatch = clean.match(/(one|two|three|four|five|six|seven|eight|nine|\d+)\s+point\s+(one|two|three|four|five|six|seven|eight|nine|\d+)\s*(lakh|lakhs|lac|lacs|crore|crores|k|thousand|million)/i);
  if (pointMatch) {
    const intPart = NUMBER_WORDS[pointMatch[1]] ?? parseFloat(pointMatch[1]);
    const fracPart = NUMBER_WORDS[pointMatch[2]] ?? parseFloat(pointMatch[2]);
    const num = intPart + (fracPart / 10);
    const unit = pointMatch[3].toLowerCase();
    if (unit.startsWith('lakh') || unit.startsWith('lac')) return Math.round(num * 100000);
    if (unit.startsWith('crore')) return Math.round(num * 10000000);
    if (unit === 'k' || unit.startsWith('thousand')) return Math.round(num * 1000);
    if (unit.startsWith('million')) return Math.round(num * 1000000);
  }

  const tokens = clean.split(' ');
  let total = 0;
  let current = 0;
  let hasValidWord = false;

  for (const token of tokens) {
    if (NUMBER_WORDS[token] !== undefined) {
      current += NUMBER_WORDS[token];
      hasValidWord = true;
    } else if (!isNaN(Number(token)) && token !== '') {
      current += Number(token);
      hasValidWord = true;
    } else if (token === 'hundred') {
      current = (current === 0 ? 1 : current) * 100;
      hasValidWord = true;
    } else if (token === 'thousand' || token === 'thousands' || token === 'k') {
      current = (current === 0 ? 1 : current) * 1000;
      total += current;
      current = 0;
      hasValidWord = true;
    } else if (token === 'lakh' || token === 'lakhs' || token === 'lac' || token === 'lacs') {
      current = (current === 0 ? 1 : current) * 100000;
      total += current;
      current = 0;
      hasValidWord = true;
    } else if (token === 'crore' || token === 'crores') {
      current = (current === 0 ? 1 : current) * 10000000;
      total += current;
      current = 0;
      hasValidWord = true;
    } else if (token === 'million' || token === 'millions') {
      current = (current === 0 ? 1 : current) * 1000000;
      total += current;
      current = 0;
      hasValidWord = true;
    }
  }

  const result = total + current;
  return hasValidWord && result > 0 ? result : null;
}

export function parseSpokenAmount(text: string): number | null {
  if (!text) return null;
  const raw = text.trim();

  const lakhMatch = raw.match(/(\d+(?:\.\d+)?)\s*(?:lakh|lakhs|lac|lacs)/i);
  if (lakhMatch) {
    return Math.round(parseFloat(lakhMatch[1]) * 100000);
  }

  const croreMatch = raw.match(/(\d+(?:\.\d+)?)\s*(?:crore|crores)/i);
  if (croreMatch) {
    return Math.round(parseFloat(croreMatch[1]) * 10000000);
  }

  const kMatch = raw.match(/(\d+(?:\.\d+)?)\s*(?:k|thousand|thousands)\b/i);
  if (kMatch) {
    return Math.round(parseFloat(kMatch[1]) * 1000);
  }

  const textWithoutDurations = raw
    .replace(/(?:in|within|for|over|after)?\s*(\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|eighteen|twenty four)\s*(?:months?|mo|m|years?|yrs?|yr|weeks?|days?)\b/gi, ' ')
    .replace(/\s+/g, ' ');

  const wordAmount = wordsToNumber(textWithoutDurations);
  if (wordAmount && wordAmount >= 100) {
    return wordAmount;
  }

  const spacedThousands = textWithoutDurations.match(/(?:₹|\$|rs\.?|inr)?\s*(\d{1,3}(?:\s\d{3})+)/i);
  if (spacedThousands) {
    const num = parseInt(spacedThousands[1].replace(/\s+/g, ''), 10);
    if (!isNaN(num) && num > 0) return num;
  }

  const currencyMatch = textWithoutDurations.match(/(?:₹|\$|rs\.?|inr)\s*([0-9]{1,3}(?:,[0-9]{2,3})*(?:\.[0-9]+)?|[0-9]+)/i);
  if (currencyMatch) {
    const num = parseFloat(currencyMatch[1].replace(/,/g, ''));
    if (!isNaN(num) && num > 0) return num;
  }

  const suffixCurrency = textWithoutDurations.match(/([0-9]{1,3}(?:,[0-9]{2,3})*(?:\.[0-9]+)?|[0-9]+)\s*(?:rupees|rs|inr|dollars|bucks|\/-)/i);
  if (suffixCurrency) {
    const num = parseFloat(suffixCurrency[1].replace(/,/g, ''));
    if (!isNaN(num) && num > 0) return num;
  }

  const numbers = textWithoutDurations.match(/\b\d{3,9}\b/g);
  if (numbers && numbers.length > 0) {
    const largest = Math.max(...numbers.map((n) => parseInt(n, 10)));
    if (largest > 0) return largest;
  }

  const anyNum = textWithoutDurations.match(/\b\d+(?:\.\d+)?\b/);
  if (anyNum) {
    const val = parseFloat(anyNum[0]);
    if (!isNaN(val) && val > 0) return val;
  }

  if (wordAmount && wordAmount > 0) {
    return wordAmount;
  }

  return null;
}

export function parseSpokenDuration(text: string): number | null {
  if (!text) return null;
  const lower = text.toLowerCase();

  const digitMonthMatch = lower.match(/(\d+)\s*(?:months?|mo\b|m\b)/i);
  if (digitMonthMatch) {
    return parseInt(digitMonthMatch[1], 10);
  }

  for (const [word, num] of Object.entries(NUMBER_WORDS)) {
    const regex = new RegExp(`\\b${word}\\s*(?:months?|mo\\b)\\b`, 'i');
    if (regex.test(lower)) {
      return num;
    }
  }

  const digitYearMatch = lower.match(/(\d+(?:\.\d+)?)\s*(?:years?|yrs?|yr\b)/i);
  if (digitYearMatch) {
    return Math.round(parseFloat(digitYearMatch[1]) * 12);
  }

  for (const [word, num] of Object.entries(NUMBER_WORDS)) {
    const regex = new RegExp(`\\b${word}\\s*(?:years?|yrs?|yr\\b)\\b`, 'i');
    if (regex.test(lower)) {
      return num * 12;
    }
  }

  return null;
}