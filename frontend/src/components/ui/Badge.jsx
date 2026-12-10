const variants = {
  New: 'bg-blue-50 text-blue-700 border-blue-200',
  Contacted: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  Interested: 'bg-violet-50 text-violet-700 border-violet-200',
  Qualified: 'bg-amber-50 text-amber-700 border-amber-200',
  Converted: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  'Not Interested': 'bg-slate-100 text-slate-600 border-slate-200',
  Lost: 'bg-rose-50 text-rose-700 border-rose-200',
  High: 'bg-rose-50 text-rose-700 border-rose-200',
  Medium: 'bg-amber-50 text-amber-700 border-amber-200',
  Low: 'bg-slate-100 text-slate-600 border-slate-200',
  Positive: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Neutral: 'bg-slate-100 text-slate-700 border-slate-200',
  Negative: 'bg-rose-50 text-rose-700 border-rose-200',
  active: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  inactive: 'bg-slate-100 text-slate-600 border-slate-200',
  available: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  on_call: 'bg-blue-50 text-blue-700 border-blue-200',
  busy: 'bg-amber-50 text-amber-700 border-amber-200',
  offline: 'bg-slate-100 text-slate-500 border-slate-200',
  completed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  connected: 'bg-blue-50 text-blue-700 border-blue-200',
  ringing: 'bg-violet-50 text-violet-700 border-violet-200',
  missed: 'bg-rose-50 text-rose-700 border-rose-200',
  failed: 'bg-rose-50 text-rose-700 border-rose-200',
  pending: 'bg-blue-50 text-blue-700 border-blue-200',
  overdue: 'bg-rose-50 text-rose-700 border-rose-200',
  rescheduled: 'bg-amber-50 text-amber-700 border-amber-200',
  demo: 'bg-violet-50 text-violet-700 border-violet-200',
};

export const Badge = ({ label, variant, className = '' }) => {
  const style = variants[variant || label] || 'bg-slate-100 text-slate-700 border-slate-200';
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${style} ${className}`}
    >
      {label}
    </span>
  );
};
