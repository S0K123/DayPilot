export const CATEGORY_META = {
  technology: {
    label: 'Technology',
    pill: 'bg-sky-50 text-sky-700 border-sky-200',
    dot: 'bg-sky-500',
    bar: 'bg-sky-500',
    accentBorder: 'border-l-sky-500',
  },
  ai: {
    label: 'AI',
    pill: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    dot: 'bg-indigo-500',
    bar: 'bg-indigo-500',
    accentBorder: 'border-l-indigo-500',
  },
  programming: {
    label: 'Programming',
    pill: 'bg-cyan-50 text-cyan-700 border-cyan-200',
    dot: 'bg-cyan-500',
    bar: 'bg-cyan-500',
    accentBorder: 'border-l-cyan-500',
  },
  fitness: {
    label: 'Fitness',
    pill: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    dot: 'bg-emerald-500',
    bar: 'bg-emerald-500',
    accentBorder: 'border-l-emerald-500',
  },
  reading: {
    label: 'Reading',
    pill: 'bg-teal-50 text-teal-700 border-teal-200',
    dot: 'bg-teal-500',
    bar: 'bg-teal-500',
    accentBorder: 'border-l-teal-500',
  },
  creativity: {
    label: 'Creativity',
    pill: 'bg-rose-50 text-rose-700 border-rose-200',
    dot: 'bg-rose-500',
    bar: 'bg-rose-500',
    accentBorder: 'border-l-rose-500',
  },
  music: {
    label: 'Music',
    pill: 'bg-fuchsia-50 text-fuchsia-700 border-fuchsia-200',
    dot: 'bg-fuchsia-500',
    bar: 'bg-fuchsia-500',
    accentBorder: 'border-l-fuchsia-500',
  },
  entertainment: {
    label: 'Entertainment',
    pill: 'bg-amber-50 text-amber-700 border-amber-200',
    dot: 'bg-amber-500',
    bar: 'bg-amber-500',
    accentBorder: 'border-l-amber-500',
  },
  learning: {
    label: 'Learning',
    pill: 'bg-violet-50 text-violet-700 border-violet-200',
    dot: 'bg-violet-500',
    bar: 'bg-violet-500',
    accentBorder: 'border-l-violet-500',
  },
  personal_development: {
    label: 'Personal Dev',
    pill: 'bg-orange-50 text-orange-700 border-orange-200',
    dot: 'bg-orange-500',
    bar: 'bg-orange-500',
    accentBorder: 'border-l-orange-500',
  },
  academic: {
    label: 'Academic',
    pill: 'bg-blue-50 text-blue-700 border-blue-200',
    dot: 'bg-blue-500',
    bar: 'bg-blue-500',
    accentBorder: 'border-l-blue-500',
  },
  personal: {
    label: 'Personal',
    pill: 'bg-slate-100 text-slate-700 border-slate-200',
    dot: 'bg-slate-500',
    bar: 'bg-slate-500',
    accentBorder: 'border-l-slate-400',
  },
};

export const DISCOVER_CATEGORIES = [
  'technology',
  'ai',
  'programming',
  'fitness',
  'reading',
  'creativity',
  'music',
  'entertainment',
  'learning',
  'personal_development',
];

export const ALL_TASK_CATEGORIES = [
  'academic',
  ...DISCOVER_CATEGORIES,
  'personal',
];

export const PRIORITY_META = {
  high: {
    label: 'High',
    pill: 'bg-rose-50 text-rose-700 border-rose-200',
  },
  medium: {
    label: 'Medium',
    pill: 'bg-amber-50 text-amber-700 border-amber-200',
  },
  low: {
    label: 'Low',
    pill: 'bg-slate-100 text-slate-600 border-slate-200',
  },
};

export function getTodayStr() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function formatTime12(hhmm) {
  if (!hhmm || !hhmm.includes(':')) return '';
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const period = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${mStr} ${period}`;
}

export function formatDuration(mins) {
  if (!mins) return '30m';
  if (mins < 60) return `${mins}m`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}
