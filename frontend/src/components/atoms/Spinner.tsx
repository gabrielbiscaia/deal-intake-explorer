import styles from './Spinner.module.css';

type Props = {
  label?: string;
  size?: 'sm' | 'md';
};

export function Spinner({ label = 'Loading…', size = 'md' }: Props) {
  return (
    <div className={styles.wrap} role="status" aria-live="polite">
      <span className={`${styles.dot} ${styles[size]}`} aria-hidden="true" />
      <span className={styles.label}>{label}</span>
    </div>
  );
}
