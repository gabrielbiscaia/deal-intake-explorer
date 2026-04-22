import type { ReactNode } from 'react';
import styles from './FormField.module.css';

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
  const cls = [
    styles.field,
    orientation === 'horizontal' ? styles.horizontal : null,
    className,
  ]
    .filter(Boolean)
    .join(' ');
  return (
    <label className={cls}>
      <span className={styles.label}>{label}</span>
      {children}
    </label>
  );
}
