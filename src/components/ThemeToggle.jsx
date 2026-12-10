import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../contexts/ThemeContext';

export function ThemeToggle({ compact = false }) {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === 'dark';

  return (
    <button
      type="button"
      onClick={toggleTheme}
      data-testid="theme-toggle"
      aria-label={`Switch to ${isDark ? 'light' : 'dark'} mode`}
      className={`inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white/90 text-slate-700 hover:border-emerald-500/50 hover:text-emerald-600 dark:border-[#243656] dark:bg-[#162238] dark:text-slate-200 dark:hover:border-emerald-500/50 dark:hover:text-emerald-400 transition-all duration-200 ${
        compact ? 'h-9 w-9 p-0' : 'px-3 py-2 text-xs font-medium w-full'
      }`}
    >
      {isDark ? (
        <>
          <Sun className="h-4 w-4 text-amber-400" />
          {!compact && <span>Light Mode</span>}
        </>
      ) : (
        <>
          <Moon className="h-4 w-4 text-slate-700" />
          {!compact && <span>Dark Mode</span>}
        </>
      )}
    </button>
  );
}
