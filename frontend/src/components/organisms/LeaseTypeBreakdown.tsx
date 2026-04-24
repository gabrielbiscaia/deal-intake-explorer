import { memo } from 'react';
import {
  LEASE_TYPES,
  type LeaseType,
  type MarketSummary,
} from '../../types/deals';

type Props = {
  breakdown: MarketSummary['lease_type_breakdown'];
};

const LABELS: Record<LeaseType, string> = {
  NNN: 'NNN',
  GROSS: 'Gross',
  MODIFIED: 'Modified',
  UNKNOWN: 'Unknown',
};

const nf = new Intl.NumberFormat('en-US');

// Bars scale against the highest count in the breakdown (not the total deal
// count) so the dominant type fills the track and ties sit at 100% together.
// Using total would make even the max look proportional to lease coverage,
// which obscures dominance when several types split the pool.
function LeaseTypeBreakdownImpl({ breakdown }: Props) {
  const max = Math.max(...LEASE_TYPES.map((key) => breakdown[key]), 0);
  return (
    <div className="flex flex-col gap-4 rounded-lg border border-border bg-card p-6">
      <h2 className="m-0 text-base font-semibold">Lease type breakdown</h2>
      <ul className="m-0 flex list-none flex-col gap-3 p-0">
        {LEASE_TYPES.map((key) => {
          const count = breakdown[key];
          const pct = max > 0 ? (count / max) * 100 : 0;
          return (
            <li
              key={key}
              className="grid grid-cols-[100px_1fr_60px] items-center gap-3 max-[520px]:grid-cols-[80px_1fr_48px]"
            >
              <span className="text-sm font-medium text-foreground">
                {LABELS[key]}
              </span>
              <div
                role="progressbar"
                aria-valuenow={Math.round(pct)}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label={`${LABELS[key]} share of the most common lease type`}
                className="h-2.5 overflow-hidden rounded-sm border border-border bg-muted"
              >
                <div
                  style={{ width: `${pct}%` }}
                  className="h-full bg-primary transition-[width] duration-200"
                />
              </div>
              <span className="text-right text-sm tabular-nums text-muted-foreground">
                {nf.format(count)}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export const LeaseTypeBreakdown = memo(LeaseTypeBreakdownImpl);
