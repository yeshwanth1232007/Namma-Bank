import { ShieldCheck } from 'lucide-react';

export function NovaLogo({ showTagline = false, size = 'md' }) {
  const iconBox =
    size === 'lg'
      ? 'h-11 w-11 rounded-2xl'
      : size === 'sm'
      ? 'h-8 w-8 rounded-xl'
      : 'h-9 w-9 rounded-xl';
  const titleClass =
    size === 'lg' ? 'text-xl' : size === 'sm' ? 'text-base' : 'text-lg';

  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <div
        className={`${iconBox} flex items-center justify-center bg-gradient-to-br from-emerald-500 via-teal-500 to-cyan-500 text-white shadow-md shadow-emerald-500/20`}
      >
        <ShieldCheck className={size === 'sm' ? 'h-4 w-4' : 'h-5 w-5'} strokeWidth={2.25} />
      </div>
      <div className="leading-tight">
        <div className={`${titleClass} font-extrabold tracking-tight text-slate-900 dark:text-white`}>
          Namma <span className="text-emerald-500">Bank 🤝</span>
        </div>
        {showTagline && (
          <p className="text-[11px] font-medium tracking-wide text-slate-500 dark:text-slate-400">
            Banking, Together.
          </p>
        )}
      </div>
    </div>
  );
}
