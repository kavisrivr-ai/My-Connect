export const StatCard = ({ title, value, subtitle, icon: Icon, trend, accent = 'blue' }) => {
  const accentStyles = {
    blue: 'bg-blue-50 text-electric-600 border-blue-100',
    violet: 'bg-violet-50 text-violet-600 border-violet-100',
    emerald: 'bg-emerald-50 text-emerald-600 border-emerald-100',
    amber: 'bg-amber-50 text-amber-600 border-amber-100',
    rose: 'bg-rose-50 text-rose-600 border-rose-100',
    navy: 'bg-slate-100 text-navy-900 border-slate-200',
  };

  return (
    <div className="enterprise-card p-5 hover:shadow-elevated hover:border-slate-300/80">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500">{title}</p>
          <p className="mt-2 text-2xl font-bold tracking-tight text-navy-900">{value}</p>
        </div>
        {Icon && (
          <div className={`w-10 h-10 rounded-xl border flex items-center justify-center ${accentStyles[accent]}`}>
            <Icon className="w-5 h-5" />
          </div>
        )}
      </div>
      {(subtitle || trend) && (
        <div className="mt-3 flex items-center justify-between text-xs">
          <span className="text-slate-500">{subtitle}</span>
          {trend && <span className="font-semibold text-emerald-600">{trend}</span>}
        </div>
      )}
    </div>
  );
};
