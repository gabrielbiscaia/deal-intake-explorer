import styles from './OutlierBadge.module.css';

type Props = {
  title?: string;
};

export function OutlierBadge({ title }: Props) {
  return (
    <span className={styles.badge} title={title}>
      Outlier
    </span>
  );
}
