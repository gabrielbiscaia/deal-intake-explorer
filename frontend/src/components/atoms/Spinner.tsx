import { Loader2 } from 'lucide-react';

type Props = {
  label?: string;
  size?: 'sm' | 'md';
};

export function Spinner({ label = 'Loading…', size = 'md' }: Props) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="inline-flex items-center gap-2 text-sm text-muted-foreground"
    >
      <Loader2
        aria-hidden="true"
        className={`${size === 'sm' ? 'size-3' : 'size-4'} animate-spin`}
      />
      <span className="leading-none">{label}</span>
    </div>
  );
}
