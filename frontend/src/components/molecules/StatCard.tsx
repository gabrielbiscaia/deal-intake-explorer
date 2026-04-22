import styles from './StatCard.module.css';

type Tone = 'default' | 'success' | 'warning' | 'danger';

type Props = {
  label: string;
  value: string | number;
  hint?: string;
  tone?: Tone;
};

const TONE_CLASS: Record<Tone, string | undefined> = {
  default: undefined,
  success: styles.toneSuccess,
  warning: styles.toneWarning,
  danger: styles.toneDanger,
};

export function StatCard({ label, value, hint, tone = 'default' }: Props) {
  const cls = [styles.card, TONE_CLASS[tone]].filter(Boolean).join(' ');
  return (
    <div className={cls}>
      <span className={styles.label}>{label}</span>
      <span className={styles.value}>{value}</span>
      {hint && <span className={styles.hint}>{hint}</span>}
    </div>
  );
}
