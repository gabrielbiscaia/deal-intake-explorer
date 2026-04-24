import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

type Orientation = 'vertical' | 'horizontal';

type Props = {
  label: string;
  children: ReactNode;
  orientation?: Orientation;
  className?: string;
};

export function FormField({
  label,
  children,
  orientation = 'vertical',
  className,
}: Props) {
  return (
    <label
      className={cn(
        'flex min-w-0 gap-2',
        orientation === 'horizontal' ? 'flex-row items-center' : 'flex-col',
        className,
      )}
    >
      <span className="text-sm font-medium text-muted-foreground">{label}</span>
      {children}
    </label>
  );
}
