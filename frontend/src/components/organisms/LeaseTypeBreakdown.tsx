import { memo, type CSSProperties } from 'react';
import { LEASE_TYPES, type LeaseType, type MarketSummary } from '../../types/deals';
import styles from './LeaseTypeBreakdown.module.css';

type Props = {
  breakdown: MarketSummary['lease_type_breakdown'];
  total: number;
};

const LABELS: Record<LeaseType, string> = {
  NNN: 'NNN',
  GROSS: 'Gross',
  MODIFIED: 'Modified',
  UNKNOWN: 'Unknown',
};

const nf = new Intl.NumberFormat('en-US');

function LeaseTypeBreakdownImpl({ breakdown, total }: Props) {
  return (
    <div className={styles.wrap}>
      <h2 className={styles.heading}>Lease type breakdown</h2>
      <ul className={styles.list}>
        {LEASE_TYPES.map((key) => {
          const count = breakdown[key];
          const pct = total > 0 ? (count / total) * 100 : 0;
          const fillStyle = { '--pct': `${pct}%` } as CSSProperties;
          return (
            <li key={key} className={styles.row}>
              <span className={styles.rowLabel}>{LABELS[key]}</span>
              <div
                className={styles.bar}
                role="progressbar"
                aria-valuenow={Math.round(pct)}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label={`${LABELS[key]} share`}
              >
                <div className={styles.barFill} style={fillStyle} />
              </div>
              <span className={styles.rowCount}>{nf.format(count)}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export const LeaseTypeBreakdown = memo(LeaseTypeBreakdownImpl);
