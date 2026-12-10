export function DashboardSkeleton() {
  return (
    <div className="space-y-6 animate-pulse p-6">
      <div className="h-8 w-56 rounded-xl bg-slate-200 dark:bg-[#162238]" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-32 rounded-2xl bg-slate-200 dark:bg-[#162238]" />
        ))}
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="h-72 rounded-2xl bg-slate-200 dark:bg-[#162238] lg:col-span-2" />
        <div className="h-72 rounded-2xl bg-slate-200 dark:bg-[#162238]" />
      </div>
    </div>
  );
}
