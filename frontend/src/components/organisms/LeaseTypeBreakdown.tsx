import { memo } from 'react';
import {
  LEASE_TYPES,
  type LeaseType,
  type MarketSummary,
} from '../../types/deals';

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
    <div className="flex flex-col gap-4 rounded-lg border border-border bg-card p-6">
      <h2 className="m-0 text-base font-semibold">Lease type breakdown</h2>
      <ul className="m-0 flex list-none flex-col gap-3 p-0">
        {LEASE_TYPES.map((key) => {
          const count = breakdown[key];
          const pct = total > 0 ? (count / total) * 100 : 0;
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
                aria-label={`${LABELS[key]} share`}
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
