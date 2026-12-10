export const SkeletonCard = () => (
  <div className="enterprise-card p-5 animate-pulse">
    <div className="h-3 w-24 bg-slate-200 rounded mb-3" />
    <div className="h-7 w-16 bg-slate-200 rounded mb-3" />
    <div className="h-3 w-32 bg-slate-100 rounded" />
  </div>
);

export const TableSkeleton = ({ rows = 5 }) => (
  <div className="enterprise-card p-6 space-y-3 animate-pulse">
    <div className="h-4 w-48 bg-slate-200 rounded mb-4" />
    {Array.from({ length: rows }).map((_, i) => (
      <div key={i} className="h-10 bg-slate-100 rounded-lg" />
    ))}
  </div>
);

export const EmptyState = ({ icon: Icon, title, description, action }) => (
  <div className="enterprise-card p-10 text-center flex flex-col items-center justify-center">
    {Icon && (
      <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mb-3">
        <Icon className="w-6 h-6" />
      </div>
    )}
    <h4 className="text-sm font-semibold text-navy-900">{title}</h4>
    {description && <p className="mt-1 text-xs text-slate-500 max-w-sm">{description}</p>}
    {action && <div className="mt-4">{action}</div>}
  </div>
);

export const Pagination = ({ page, totalPages, onPageChange }) => {
  if (totalPages <= 1) return null;
  return (
    <div className="flex items-center justify-between px-4 py-3 border-t border-slate-100 text-xs text-slate-600">
      <span>
        Page <strong className="text-navy-900">{page}</strong> of {totalPages}
      </span>
      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          className="enterprise-btn-secondary py-1 px-2.5 text-xs"
        >
          Previous
        </button>
        <button
          type="button"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          className="enterprise-btn-secondary py-1 px-2.5 text-xs"
        >
          Next
        </button>
      </div>
    </div>
  );
};
