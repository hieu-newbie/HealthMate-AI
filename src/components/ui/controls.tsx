import { cn } from '@/lib/utils';

export function Switch({
  checked,
  onCheckedChange,
  disabled = false,
  ariaLabel
}: {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  disabled?: boolean;
  ariaLabel?: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      disabled={disabled}
      onClick={() => onCheckedChange(!checked)}
      className={cn(
        'relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/60 disabled:opacity-50 cursor-pointer',
        checked ? 'bg-emerald-600' : 'bg-slate-300 dark:bg-slate-700'
      )}
    >
      <span
        className={cn(
          'inline-block h-4.5 w-4.5 transform rounded-full bg-white shadow-sm transition-transform',
          checked ? 'translate-x-5.5' : 'translate-x-1'
        )}
      />
    </button>
  );
}

export function ProgressBar({
  value,
  colorClass = 'from-emerald-500 to-teal-500',
  className
}: {
  value: number;
  colorClass?: string;
  className?: string;
}) {
  const safe = Math.min(100, Math.max(0, value));
  return (
    <div
      className={cn(
        'h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800',
        className
      )}
    >
      <div
        className={cn(
          'h-full rounded-full bg-gradient-to-r transition-all duration-500 ease-out',
          colorClass
        )}
        style={{ width: `${safe}%` }}
      />
    </div>
  );
}
