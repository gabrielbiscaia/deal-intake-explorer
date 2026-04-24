import { cn } from '@/lib/utils';

type Tone = 'default' | 'success' | 'warning' | 'danger';

type Props = {
  label: string;
  value: string | number;
  hint?: string;
  tone?: Tone;
};

const TONE_STYLES: Record<Tone, string> = {
  default: 'bg-card border-border text-card-foreground',
  success:
    'bg-emerald-50 border-emerald-200 text-emerald-900 dark:bg-emerald-950/40 dark:border-emerald-800/50 dark:text-emerald-100',
  warning:
    'bg-amber-50 border-amber-200 text-amber-900 dark:bg-amber-950/40 dark:border-amber-800/50 dark:text-amber-100',
  danger:
    'bg-red-50 border-red-200 text-red-900 dark:bg-red-950/40 dark:border-red-800/50 dark:text-red-100',
};

export function StatCard({ label, value, hint, tone = 'default' }: Props) {
  const isDefault = tone === 'default';
  return (
    <div
      className={cn(
        'flex min-h-[110px] flex-col justify-center gap-2 rounded-lg border px-5 py-4',
        TONE_STYLES[tone],
      )}
    >
      <span
        className={cn(
          'text-xs font-medium uppercase tracking-wider',
          isDefault ? 'text-muted-foreground' : 'opacity-80',
        )}
      >
        {label}
      </span>
      <span
        className={cn(
          'text-3xl font-semibold leading-tight tabular-nums tracking-tight',
          isDefault && 'text-foreground',
        )}
      >
        {value}
      </span>
      {hint && (
        <span
          className={cn(
            'text-sm',
            isDefault ? 'text-muted-foreground' : 'opacity-80',
          )}
        >
          {hint}
        </span>
      )}
    </div>
  );
}
